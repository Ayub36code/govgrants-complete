// src/withdrawals/withdrawals.service.ts
import {
  Injectable, NotFoundException, BadRequestException,
  ForbiddenException, Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ConfigService } from '@nestjs/config';
import { AuditAction } from '@prisma/client';
import { PaginationDto, paginate } from '../common/dto/pagination.dto';
import { CreateWithdrawalDto } from './dto/create-withdrawal.dto';
import * as crypto from 'crypto';

@Injectable()
export class WithdrawalsService {
  private readonly logger = new Logger(WithdrawalsService.name);

  constructor(
    private prisma: PrismaService,
    private auditService: AuditService,
    private eventEmitter: EventEmitter2,
    private config: ConfigService,
  ) {}

  async create(dto: CreateWithdrawalDto, initiatorId: string) {
    // Load wallet and group
    const wallet = await this.prisma.wallet.findUnique({
      where: { id: dto.walletId },
      include: {
        group: {
          include: {
            members: { include: { user: { select: { id: true, email: true, firstName: true, lastName: true } } } },
          },
        },
      },
    });
    if (!wallet) throw new NotFoundException('Wallet not found');

    const group = wallet.group;
    if (!group) throw new BadRequestException('Wallet has no associated group');

    // Only group leader can initiate
    if (group.leaderId !== initiatorId) {
      throw new ForbiddenException('Only the group leader can initiate a withdrawal');
    }

    // Group must be verified (ACTIVE)
    if (group.status !== 'ACTIVE') {
      throw new BadRequestException('Group must be verified and active to make withdrawals');
    }

    // Check balance
    const available = Number(wallet.balance) - Number(wallet.frozenBalance);
    if (dto.amount > available) {
      throw new BadRequestException(`Insufficient wallet balance. Available: ${available}`);
    }

    // Check fraud risk
    if (group.fraudRiskLevel === 'CRITICAL') {
      throw new BadRequestException('Withdrawal blocked due to critical fraud risk. Contact administrator.');
    }

    // Check pending reports (stub: in production, query report compliance)
    const members = group.members;
    if (members.length === 0) {
      throw new BadRequestException('Group has no members');
    }

    const approvalHours = this.config.get<number>('WITHDRAWAL_APPROVAL_HOURS', 72);
    const approvalDeadline = new Date(Date.now() + approvalHours * 60 * 60 * 1000);

    // Create withdrawal and approval tokens for ALL members
    const withdrawal = await this.prisma.$transaction(async (tx) => {
      const wr = await tx.withdrawalRequest.create({
        data: {
          walletId: dto.walletId,
          milestoneId: dto.milestoneId,
          initiatedBy: initiatorId,
          amount: dto.amount,
          purpose: dto.purpose,
          budgetBreakdown: dto.budgetBreakdown,
          totalMembers: members.length,
          pendingCount: members.length,
          approvalDeadline,
          status: 'PENDING_APPROVAL',
        },
      });

      // Freeze the amount in wallet
      await tx.wallet.update({
        where: { id: dto.walletId },
        data: { frozenBalance: { increment: dto.amount } },
      });

      // Generate unique encrypted token for each member
      const approvals = await Promise.all(
        members.map(async (m) => {
          const rawToken = crypto.randomBytes(32).toString('hex');
          const tokenHash = crypto
            .createHmac('sha256', this.config.get('ENCRYPTION_KEY', 'secret'))
            .update(rawToken)
            .digest('hex');

          const approval = await tx.approval.create({
            data: {
              withdrawalId: wr.id,
              memberId: m.userId,
              tokenHash,
              tokenExpiresAt: approvalDeadline,
              status: 'PENDING',
            },
          });

          // Emit event for notification with raw token (once only)
          this.eventEmitter.emit('withdrawal.approval.token', {
            withdrawal: wr,
            member: m.user,
            rawToken,
            approvalId: approval.id,
          });

          return approval;
        }),
      );

      return wr;
    });

    await this.auditService.log({
      userId: initiatorId,
      action: AuditAction.CREATE,
      entityType: 'WithdrawalRequest',
      entityId: withdrawal.id,
      newValues: { amount: dto.amount, purpose: dto.purpose, walletId: dto.walletId },
    });

    this.eventEmitter.emit('withdrawal.created', { withdrawal, groupId: group.id });

    return {
      withdrawal,
      message: `Withdrawal request created. All ${members.length} members must approve within ${approvalHours} hours.`,
    };
  }

  async approveByToken(token: string, memberId: string, ipAddress?: string) {
    const tokenHash = crypto
      .createHmac('sha256', this.config.get('ENCRYPTION_KEY', 'secret'))
      .update(token)
      .digest('hex');

    const approval = await this.prisma.approval.findUnique({
      where: { tokenHash },
      include: {
        withdrawal: { include: { wallet: { include: { group: true } } } },
        member: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    if (!approval) throw new NotFoundException('Invalid approval token');
    if (approval.memberId !== memberId) throw new ForbiddenException('Token does not belong to you');
    if (approval.isUsed) throw new BadRequestException('Token has already been used');
    if (approval.tokenExpiresAt < new Date()) throw new BadRequestException('Token has expired');
    if (approval.status !== 'PENDING') {
      throw new BadRequestException(`Token already ${approval.status.toLowerCase()}`);
    }

    const withdrawal = approval.withdrawal;
    if (withdrawal.status === 'CANCELLED' || withdrawal.status === 'REJECTED') {
      throw new BadRequestException('Withdrawal request is no longer active');
    }

    // Mark this token as used and approved
    await this.prisma.approval.update({
      where: { id: approval.id },
      data: { status: 'APPROVED', approvedAt: new Date(), isUsed: true, ipAddress },
    });

    // Update withdrawal counters
    const updatedWithdrawal = await this.prisma.withdrawalRequest.update({
      where: { id: withdrawal.id },
      data: {
        approvedCount: { increment: 1 },
        pendingCount: { decrement: 1 },
      },
    });

    await this.auditService.log({
      userId: memberId,
      action: AuditAction.APPROVE,
      entityType: 'Approval',
      entityId: approval.id,
      newValues: { withdrawalId: withdrawal.id },
      ipAddress,
    });

    // Check if all members have approved
    if (updatedWithdrawal.approvedCount >= updatedWithdrawal.totalMembers) {
      await this.finalizeWithdrawal(withdrawal.id);
    } else {
      this.eventEmitter.emit('withdrawal.approval.progress', {
        withdrawal: updatedWithdrawal,
        approvedBy: approval.member,
      });
    }

    return {
      message: 'Approval recorded',
      approvedCount: updatedWithdrawal.approvedCount,
      totalMembers: updatedWithdrawal.totalMembers,
      allApproved: updatedWithdrawal.approvedCount >= updatedWithdrawal.totalMembers,
    };
  }

  async rejectByToken(token: string, memberId: string, reason: string, ipAddress?: string) {
    const tokenHash = crypto
      .createHmac('sha256', this.config.get('ENCRYPTION_KEY', 'secret'))
      .update(token)
      .digest('hex');

    const approval = await this.prisma.approval.findUnique({
      where: { tokenHash },
    });

    if (!approval) throw new NotFoundException('Invalid token');
    if (approval.memberId !== memberId) throw new ForbiddenException('Token does not belong to you');
    if (approval.isUsed) throw new BadRequestException('Token has already been used');
    if (approval.tokenExpiresAt < new Date()) throw new BadRequestException('Token expired');

    // Mark rejected
    await this.prisma.approval.update({
      where: { id: approval.id },
      data: {
        status: 'REJECTED',
        rejectedAt: new Date(),
        rejectionReason: reason,
        isUsed: true,
        ipAddress,
      },
    });

    // Block the withdrawal immediately on any rejection
    const withdrawal = await this.prisma.withdrawalRequest.update({
      where: { id: approval.withdrawalId },
      data: {
        status: 'REJECTED',
        rejectedCount: { increment: 1 },
        rejectionReason: `Rejected by member ${memberId}: ${reason}`,
        rejectedAt: new Date(),
      },
    });

    // Unfreeze the amount
    await this.prisma.wallet.update({
      where: { id: withdrawal.walletId },
      data: { frozenBalance: { decrement: withdrawal.amount } },
    });

    await this.auditService.log({
      userId: memberId,
      action: AuditAction.REJECT,
      entityType: 'Approval',
      entityId: approval.id,
      newValues: { reason, withdrawalId: approval.withdrawalId },
      ipAddress,
    });

    this.eventEmitter.emit('withdrawal.rejected', { withdrawal, rejectedBy: memberId, reason });

    return { message: 'Withdrawal request rejected. Amount unfrozen.' };
  }

  private async finalizeWithdrawal(withdrawalId: string) {
    const withdrawal = await this.prisma.withdrawalRequest.findUnique({
      where: { id: withdrawalId },
      include: { wallet: true },
    });
    if (!withdrawal) return;

    // Run final checks before disbursing
    const blockers = await this.checkWithdrawalBlockers(withdrawal);
    if (blockers.length > 0) {
      await this.prisma.withdrawalRequest.update({
        where: { id: withdrawalId },
        data: { status: 'BLOCKED', blockReason: blockers.join('; ') },
      });
      this.eventEmitter.emit('withdrawal.blocked', { withdrawalId, reasons: blockers });
      return;
    }

    // All good — mark fully approved and disburse
    await this.prisma.$transaction(async (tx) => {
      const balanceBefore = Number(withdrawal.wallet.balance);
      const balanceAfter = balanceBefore - Number(withdrawal.amount);

      await tx.withdrawalRequest.update({
        where: { id: withdrawalId },
        data: { status: 'COMPLETED', allApproved: true, processedAt: new Date() },
      });

      await tx.wallet.update({
        where: { id: withdrawal.walletId },
        data: {
          balance: { decrement: withdrawal.amount },
          frozenBalance: { decrement: withdrawal.amount },
          totalWithdrawn: { increment: withdrawal.amount },
        },
      });

      // Generate PRN reference
      const prn = await tx.pRNRecord.create({
        data: {
          prn: `PRN-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
          walletId: withdrawal.walletId,
          amount: withdrawal.amount,
          purpose: withdrawal.purpose,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          usedAt: new Date(),
          isUsed: true,
        },
      });

      await tx.transaction.create({
        data: {
          walletId: withdrawal.walletId,
          type: 'WITHDRAWAL',
          status: 'COMPLETED',
          amount: withdrawal.amount,
          balanceBefore,
          balanceAfter,
          prnId: prn.id,
          reference: prn.prn,
          description: withdrawal.purpose,
        },
      });
    });

    await this.auditService.log({
      userId: 'SYSTEM',
      action: AuditAction.WITHDRAW,
      entityType: 'WithdrawalRequest',
      entityId: withdrawalId,
      newValues: { status: 'COMPLETED', amount: withdrawal.amount.toString() },
    });

    this.eventEmitter.emit('withdrawal.completed', { withdrawalId });
    this.logger.log(`Withdrawal ${withdrawalId} finalized successfully`);
  }

  private async checkWithdrawalBlockers(withdrawal: any): Promise<string[]> {
    const blockers: string[] = [];
    const group = await this.prisma.group.findFirst({
      where: { wallets: { some: { id: withdrawal.walletId } } },
    });

    if (!group) { blockers.push('Group not found'); return blockers; }
    if (group.isBlacklisted) blockers.push('Group is blacklisted');
    if (group.fraudRiskLevel === 'CRITICAL') blockers.push('Critical fraud risk detected');

    // Check all approvals are done
    const pendingApprovals = await this.prisma.approval.count({
      where: { withdrawalId: withdrawal.id, status: 'PENDING' },
    });
    if (pendingApprovals > 0) blockers.push(`${pendingApprovals} member approvals still pending`);

    return blockers;
  }

  async findAll(query: PaginationDto & { walletId?: string; groupId?: string; status?: string }) {
    const where: any = {};
    if (query.status) where.status = query.status;
    if (query.walletId) where.walletId = query.walletId;
    if (query.groupId) {
      where.wallet = { groupId: query.groupId };
    }

    const [data, total] = await Promise.all([
      this.prisma.withdrawalRequest.findMany({
        where,
        include: {
          wallet: { select: { id: true, groupId: true, balance: true } },
          initiator: { select: { id: true, firstName: true, lastName: true } },
          milestone: { select: { id: true, title: true } },
          _count: { select: { approvals: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: query.skip,
        take: query.limit,
      }),
      this.prisma.withdrawalRequest.count({ where }),
    ]);

    return paginate(data, total, query);
  }

  async findOne(id: string) {
    const wr = await this.prisma.withdrawalRequest.findUnique({
      where: { id },
      include: {
        wallet: { include: { group: true } },
        initiator: { select: { id: true, firstName: true, lastName: true, email: true } },
        milestone: true,
        approvals: {
          include: {
            member: { select: { id: true, firstName: true, lastName: true } },
          },
          select: {
            id: true,
            memberId: true,
            status: true,
            approvedAt: true,
            rejectedAt: true,
            rejectionReason: true,
            tokenExpiresAt: true,
            member: true,
          },
        },
        documents: true,
      },
    });
    if (!wr) throw new NotFoundException('Withdrawal request not found');
    return wr;
  }

  async getMyPendingApprovals(memberId: string) {
    return this.prisma.approval.findMany({
      where: { memberId, status: 'PENDING', tokenExpiresAt: { gt: new Date() } },
      include: {
        withdrawal: {
          include: {
            wallet: { include: { group: { select: { id: true, name: true } } } },
            initiator: { select: { id: true, firstName: true, lastName: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
