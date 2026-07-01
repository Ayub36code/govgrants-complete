// src/fraud/fraud.service.ts
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AuditAction, FraudRiskLevel } from '@prisma/client';
import { Cron, CronExpression } from '@nestjs/schedule';

interface FraudCheckResult {
  isSuspicious: boolean;
  riskLevel: FraudRiskLevel;
  riskScore: number;
  findings: string[];
}

@Injectable()
export class FraudService {
  private readonly logger = new Logger(FraudService.name);

  constructor(
    private prisma: PrismaService,
    private auditService: AuditService,
    private eventEmitter: EventEmitter2,
  ) {}

  // ===================== USER FRAUD CHECK =====================

  async checkUser(userId: string, context?: { ipAddress?: string; deviceFingerprint?: string }): Promise<FraudCheckResult> {
    const findings: string[] = [];
    let riskScore = 0;

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { groupMembership: true },
    });
    if (!user) return { isSuspicious: false, riskLevel: 'LOW', riskScore: 0, findings: [] };

    // Duplicate national ID check
    if (user.nationalId) {
      const duplicates = await this.prisma.user.count({
        where: { nationalId: user.nationalId, id: { not: userId }, deletedAt: null },
      });
      if (duplicates > 0) {
        findings.push(`Duplicate national ID detected (${duplicates} other user(s))`);
        riskScore += 50;
      }
    }

    // Multiple device check
    if (context?.deviceFingerprint) {
      const otherUserOnDevice = await this.prisma.deviceFingerprint.findFirst({
        where: { fingerprint: context.deviceFingerprint, userId: { not: userId } },
      });
      if (otherUserOnDevice) {
        findings.push('Device fingerprint shared with another user');
        riskScore += 30;
      }

      // Upsert device fingerprint
      await this.prisma.deviceFingerprint.upsert({
        where: { userId_fingerprint: { userId, fingerprint: context.deviceFingerprint } },
        create: { userId, fingerprint: context.deviceFingerprint, ipAddress: context.ipAddress },
        update: { lastSeenAt: new Date(), ipAddress: context.ipAddress },
      });
    }

    // IP address shared with blacklisted user
    if (context?.ipAddress) {
      const suspiciousIp = await this.prisma.blacklist.findFirst({
        where: { entityType: 'IP', entityId: context.ipAddress, isActive: true },
      });
      if (suspiciousIp) {
        findings.push(`IP address is blacklisted: ${context.ipAddress}`);
        riskScore += 40;
      }
    }

    // High failed login count
    if (user.failedLoginCount > 3) {
      findings.push(`High failed login attempts: ${user.failedLoginCount}`);
      riskScore += user.failedLoginCount * 5;
    }

    const riskLevel = this.scoreToLevel(Math.min(riskScore, 100));

    if (riskScore > 30) {
      await this.prisma.user.update({
        where: { id: userId },
        data: { fraudRiskScore: Math.min(riskScore, 100), fraudRiskLevel: riskLevel },
      });
    }

    return { isSuspicious: riskScore > 30, riskLevel, riskScore: Math.min(riskScore, 100), findings };
  }

  // ===================== GROUP FRAUD CHECK =====================

  async checkGroup(groupId: string): Promise<FraudCheckResult> {
    const findings: string[] = [];
    let riskScore = 0;

    const group = await this.prisma.group.findUnique({
      where: { id: groupId },
      include: {
        members: { include: { user: true } },
        wallets: { include: { transactions: true } },
      },
    });
    if (!group) return { isSuspicious: false, riskLevel: 'LOW', riskScore: 0, findings: [] };

    // Duplicate name across categories (different categories, same name — possible split)
    const duplicateNameInOtherCategory = await this.prisma.group.findFirst({
      where: { name: group.name, categoryId: { not: group.categoryId }, deletedAt: null },
    });
    if (duplicateNameInOtherCategory) {
      findings.push(`Group name exists in another category: ${duplicateNameInOtherCategory.categoryId}`);
      riskScore += 20;
    }

    // Members with high individual fraud risk
    const highRiskMembers = group.members.filter((m) =>
      ['HIGH', 'CRITICAL'].includes(m.user.fraudRiskLevel),
    );
    if (highRiskMembers.length > 0) {
      findings.push(`${highRiskMembers.length} high-risk member(s) in group`);
      riskScore += highRiskMembers.length * 15;
    }

    // Suspicious withdrawal patterns: too frequent
    const recentWithdrawals = await this.prisma.withdrawalRequest.count({
      where: {
        wallet: { groupId },
        createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
      },
    });
    if (recentWithdrawals > 5) {
      findings.push(`Unusually high withdrawal frequency: ${recentWithdrawals} in 7 days`);
      riskScore += 30;
    }

    // Blocked withdrawals
    const blockedWithdrawals = await this.prisma.withdrawalRequest.count({
      where: { wallet: { groupId }, status: 'BLOCKED' },
    });
    if (blockedWithdrawals > 0) {
      findings.push(`${blockedWithdrawals} blocked withdrawal(s)`);
      riskScore += blockedWithdrawals * 20;
    }

    // No evidence uploads despite active project
    const activeProjects = await this.prisma.project.findMany({
      where: { application: { groupId }, status: 'IN_PROGRESS' },
      include: { _count: { select: { evidence: true } } },
    });
    const projectsWithoutEvidence = activeProjects.filter((p) => p._count.evidence === 0);
    if (projectsWithoutEvidence.length > 0) {
      findings.push(`${projectsWithoutEvidence.length} active project(s) with no evidence uploaded`);
      riskScore += projectsWithoutEvidence.length * 10;
    }

    const riskLevel = this.scoreToLevel(Math.min(riskScore, 100));

    if (riskScore > 20) {
      await this.prisma.group.update({
        where: { id: groupId },
        data: { fraudRiskScore: Math.min(riskScore, 100), fraudRiskLevel: riskLevel },
      });

      if (riskScore > 50) {
        await this.raiseFraudFlag(groupId, 'GROUP', riskLevel, findings.join('; '));
      }
    }

    return { isSuspicious: riskScore > 20, riskLevel, riskScore: Math.min(riskScore, 100), findings };
  }

  // ===================== WITHDRAWAL FRAUD CHECK =====================

  async checkWithdrawal(withdrawalId: string): Promise<FraudCheckResult> {
    const findings: string[] = [];
    let riskScore = 0;

    const withdrawal = await this.prisma.withdrawalRequest.findUnique({
      where: { id: withdrawalId },
      include: {
        wallet: { include: { group: true } },
        initiator: true,
      },
    });
    if (!withdrawal) return { isSuspicious: false, riskLevel: 'LOW', riskScore: 0, findings: [] };

    // Amount equals or exceeds full wallet balance
    const walletBalance = Number(withdrawal.wallet.balance);
    const withdrawalAmount = Number(withdrawal.amount);
    if (withdrawalAmount >= walletBalance * 0.95) {
      findings.push('Withdrawal amount is ≥95% of wallet balance');
      riskScore += 25;
    }

    // Check group risk level
    const group = withdrawal.wallet.group;
    if (group?.fraudRiskLevel === 'HIGH') riskScore += 20;
    if (group?.fraudRiskLevel === 'CRITICAL') riskScore += 50;

    // Rapid successive withdrawals
    const recentSameGroupWithdrawals = await this.prisma.withdrawalRequest.count({
      where: {
        walletId: withdrawal.walletId,
        createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
        id: { not: withdrawalId },
      },
    });
    if (recentSameGroupWithdrawals > 2) {
      findings.push(`${recentSameGroupWithdrawals} other withdrawals in last 24h`);
      riskScore += 20;
    }

    const riskLevel = this.scoreToLevel(Math.min(riskScore, 100));

    await this.prisma.withdrawalRequest.update({
      where: { id: withdrawalId },
      data: { fraudRiskScore: Math.min(riskScore, 100) },
    });

    return { isSuspicious: riskScore > 30, riskLevel, riskScore: Math.min(riskScore, 100), findings };
  }

  // ===================== FLAGGING & BLACKLISTING =====================

  async raiseFraudFlag(
    entityId: string,
    entityType: 'GROUP' | 'USER',
    riskLevel: FraudRiskLevel,
    description: string,
  ) {
    await this.prisma.fraudFlag.create({
      data: {
        groupId: entityType === 'GROUP' ? entityId : undefined,
        userId: entityType === 'USER' ? entityId : undefined,
        riskLevel,
        flagType: 'AUTOMATED_SCAN',
        description,
      },
    });

    this.eventEmitter.emit('fraud.flag.raised', { entityId, entityType, riskLevel, description });
    this.logger.warn(`Fraud flag raised for ${entityType} ${entityId}: ${description}`);
  }

  async resolveFraudFlag(flagId: string, resolvedBy: string, resolution: string) {
    return this.prisma.fraudFlag.update({
      where: { id: flagId },
      data: { resolvedAt: new Date(), resolvedBy, resolution, isActive: false },
    });
  }

  async getFraudFlags(filters?: { groupId?: string; userId?: string; isActive?: boolean }) {
    return this.prisma.fraudFlag.findMany({
      where: filters,
      include: { group: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async blacklistIP(ipAddress: string, reason: string, addedBy: string) {
    return this.prisma.blacklist.upsert({
      where: { entityType_entityId: { entityType: 'IP', entityId: ipAddress } },
      create: { entityType: 'IP', entityId: ipAddress, reason, addedBy },
      update: { reason, addedBy, isActive: true, removedAt: null },
    });
  }

  // ===================== SCHEDULED SCANS =====================

  @Cron(CronExpression.EVERY_HOUR)
  async runHourlyFraudScans() {
    this.logger.log('Running hourly fraud scan on active groups...');

    const highValueWithdrawals = await this.prisma.withdrawalRequest.findMany({
      where: {
        status: 'PENDING_APPROVAL',
        createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) },
      },
    });

    for (const wr of highValueWithdrawals) {
      await this.checkWithdrawal(wr.id);
    }

    this.logger.log(`Scanned ${highValueWithdrawals.length} pending withdrawals`);
  }

  private scoreToLevel(score: number): FraudRiskLevel {
    if (score >= 80) return 'CRITICAL';
    if (score >= 60) return 'HIGH';
    if (score >= 30) return 'MEDIUM';
    return 'LOW';
  }
}
