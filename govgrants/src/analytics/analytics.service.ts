// src/analytics/analytics.service.ts
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Cron, CronExpression } from '@nestjs/schedule';

@Injectable()
export class AnalyticsService {
  private readonly logger = new Logger(AnalyticsService.name);

  constructor(private prisma: PrismaService) {}

  // ===================== SYSTEM DASHBOARD =====================

  async getSystemDashboard() {
    const [
      totalUsers,
      totalGroups,
      totalGrants,
      totalApplications,
      totalProjects,
      totalDisbursed,
      activeWithdrawals,
      fraudFlags,
    ] = await Promise.all([
      this.prisma.user.count({ where: { deletedAt: null } }),
      this.prisma.group.count({ where: { deletedAt: null } }),
      this.prisma.grant.count({ where: { deletedAt: null } }),
      this.prisma.application.count(),
      this.prisma.project.count(),
      this.prisma.wallet.aggregate({ _sum: { totalReceived: true, totalWithdrawn: true } }),
      this.prisma.withdrawalRequest.count({
        where: { status: { in: ['PENDING_APPROVAL', 'PARTIALLY_APPROVED'] } },
      }),
      this.prisma.fraudFlag.count({ where: { isActive: true } }),
    ]);

    const applicationsByStatus = await this.prisma.application.groupBy({
      by: ['status'],
      _count: true,
    });

    const projectsByStatus = await this.prisma.project.groupBy({
      by: ['status'],
      _count: true,
    });

    const groupsByCategory = await this.prisma.group.groupBy({
      by: ['categoryId'],
      _count: true,
      where: { deletedAt: null },
    });

    return {
      overview: {
        totalUsers,
        totalGroups,
        totalGrants,
        totalApplications,
        totalProjects,
        totalDisbursed: totalDisbursed._sum.totalReceived,
        totalWithdrawn: totalDisbursed._sum.totalWithdrawn,
        activeWithdrawals,
        activeFraudFlags: fraudFlags,
      },
      applicationsByStatus,
      projectsByStatus,
      groupsByCategory,
    };
  }

  // ===================== DISTRICT DASHBOARD =====================

  async getDistrictDashboard(districtId: string) {
    const [groups, grants, projects, financials] = await Promise.all([
      this.prisma.group.findMany({
        where: { districtId, deletedAt: null },
        select: {
          id: true,
          name: true,
          status: true,
          accountabilityScore: true,
          fraudRiskLevel: true,
          _count: { select: { members: true } },
        },
      }),
      this.prisma.grant.count({ where: { districtId } }),
      this.prisma.project.findMany({
        where: {
          application: { group: { districtId } },
        },
        select: {
          id: true,
          title: true,
          status: true,
          completionPct: true,
          totalBudget: true,
          spentAmount: true,
        },
      }),
      this.prisma.wallet.aggregate({
        where: { group: { districtId } },
        _sum: { totalReceived: true, totalWithdrawn: true, balance: true },
      }),
    ]);

    return {
      districtId,
      groups: {
        total: groups.length,
        active: groups.filter((g) => g.status === 'ACTIVE').length,
        highRisk: groups.filter((g) => ['HIGH', 'CRITICAL'].includes(g.fraudRiskLevel)).length,
        list: groups,
      },
      totalGrants: grants,
      projects: {
        total: projects.length,
        completed: projects.filter((p) => p.status === 'COMPLETED').length,
        inProgress: projects.filter((p) => p.status === 'IN_PROGRESS').length,
        avgCompletion: projects.length
          ? projects.reduce((s, p) => s + p.completionPct, 0) / projects.length
          : 0,
        list: projects,
      },
      financials: financials._sum,
    };
  }

  // ===================== GROUP RANKING =====================

  async getGroupRankings(filters?: { categoryId?: string; districtId?: string; limit?: number }) {
    const where: any = { status: 'ACTIVE', deletedAt: null };
    if (filters?.categoryId) where.categoryId = filters.categoryId;
    if (filters?.districtId) where.districtId = filters.districtId;

    const groups = await this.prisma.group.findMany({
      where,
      select: {
        id: true,
        name: true,
        accountabilityScore: true,
        transparencyScore: true,
        participationScore: true,
        completionRate: true,
        grantEfficiencyScore: true,
        fraudRiskScore: true,
        fraudRiskLevel: true,
        category: { select: { id: true, name: true } },
        district: { select: { id: true, name: true } },
        _count: { select: { members: true, applications: true } },
      },
      orderBy: { accountabilityScore: 'desc' },
      take: filters?.limit || 50,
    });

    // Compute composite rank score
    return groups
      .map((g, index) => ({
        rank: index + 1,
        ...g,
        compositeScore: (
          (g.accountabilityScore * 0.3) +
          (g.transparencyScore * 0.2) +
          (g.participationScore * 0.2) +
          (g.completionRate * 0.2) +
          (g.grantEfficiencyScore * 0.1)
        ).toFixed(2),
      }))
      .sort((a, b) => Number(b.compositeScore) - Number(a.compositeScore))
      .map((g, i) => ({ ...g, rank: i + 1 }));
  }

  // ===================== GRANT UTILIZATION =====================

  async getGrantUtilizationReport(grantId?: string) {
    const where: any = {};
    if (grantId) where.id = grantId;

    const grants = await this.prisma.grant.findMany({
      where: { ...where, deletedAt: null },
      include: {
        applications: {
          where: { status: 'APPROVED' },
          include: {
            project: {
              include: { milestones: true, wallets: true },
            },
          },
        },
        _count: { select: { applications: true } },
      },
    });

    return grants.map((grant) => {
      const approvedApps = grant.applications;
      const totalApproved = approvedApps.reduce(
        (s, a) => s + Number(a.requestedAmount), 0,
      );

      return {
        grantId: grant.id,
        title: grant.title,
        totalBudget: grant.totalBudget,
        allocatedBudget: grant.allocatedBudget,
        disbursedAmount: grant.disbursedAmount,
        utilizationRate: grant.totalBudget
          ? ((Number(grant.allocatedBudget) / Number(grant.totalBudget)) * 100).toFixed(1)
          : '0',
        totalApplications: grant._count.applications,
        approvedApplications: approvedApps.length,
        approvalRate: grant._count.applications
          ? ((approvedApps.length / grant._count.applications) * 100).toFixed(1)
          : '0',
        projects: approvedApps.map((app) => ({
          applicationId: app.id,
          projectId: app.project?.id,
          completionPct: app.project?.completionPct ?? 0,
          status: app.project?.status ?? 'NOT_STARTED',
          milestones: app.project?.milestones.length ?? 0,
          completedMilestones:
            app.project?.milestones.filter((m) => m.status === 'COMPLETED').length ?? 0,
        })),
      };
    });
  }

  // ===================== FRAUD REPORT =====================

  async getFraudReport() {
    const [activeFlags, highRiskGroups, highRiskUsers, recentBlacklists] = await Promise.all([
      this.prisma.fraudFlag.findMany({
        where: { isActive: true },
        include: { group: { select: { id: true, name: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.group.findMany({
        where: { fraudRiskLevel: { in: ['HIGH', 'CRITICAL'] }, deletedAt: null },
        select: { id: true, name: true, fraudRiskScore: true, fraudRiskLevel: true },
      }),
      this.prisma.user.findMany({
        where: { fraudRiskLevel: { in: ['HIGH', 'CRITICAL'] }, deletedAt: null },
        select: { id: true, firstName: true, lastName: true, email: true, fraudRiskScore: true, fraudRiskLevel: true },
      }),
      this.prisma.blacklist.findMany({
        where: { isActive: true },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
    ]);

    return { activeFlags, highRiskGroups, highRiskUsers, recentBlacklists };
  }

  // ===================== ECONOMIC IMPACT =====================

  async getEconomicImpact() {
    const [
      totalBeneficiaries,
      totalDisbursed,
      completedProjects,
      categorySummary,
    ] = await Promise.all([
      this.prisma.application.aggregate({
        where: { status: 'APPROVED' },
        _sum: { targetBeneficiaries: true },
      }),
      this.prisma.wallet.aggregate({ _sum: { totalWithdrawn: true } }),
      this.prisma.project.count({ where: { status: 'COMPLETED' } }),
      this.prisma.category.findMany({
        where: { isActive: true, deletedAt: null },
        include: {
          groups: {
            include: {
              wallets: { select: { totalReceived: true, totalWithdrawn: true } },
              applications: {
                where: { status: 'APPROVED' },
                select: { targetBeneficiaries: true },
              },
            },
          },
        },
      }),
    ]);

    const impactByCategory = categorySummary.map((cat) => {
      const totalFunds = cat.groups.reduce(
        (s, g) => s + g.wallets.reduce((ws, w) => ws + Number(w.totalReceived), 0),
        0,
      );
      const beneficiaries = cat.groups.reduce(
        (s, g) => s + g.applications.reduce((as, a) => as + (a.targetBeneficiaries || 0), 0),
        0,
      );
      return {
        category: { id: cat.id, name: cat.name },
        totalGroups: cat.groups.length,
        totalFundsReceived: totalFunds,
        totalBeneficiaries: beneficiaries,
        avgFundPerBeneficiary: beneficiaries > 0 ? (totalFunds / beneficiaries).toFixed(0) : '0',
      };
    });

    return {
      summary: {
        totalBeneficiaries: totalBeneficiaries._sum.targetBeneficiaries,
        totalFundsUtilized: totalDisbursed._sum.totalWithdrawn,
        completedProjects,
      },
      impactByCategory,
    };
  }

  // ===================== SCHEDULED SCORE RECALCULATION =====================

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async recalculateAllGroupScores() {
    this.logger.log('Running nightly group score recalculation...');

    const groups = await this.prisma.group.findMany({
      where: { status: 'ACTIVE', deletedAt: null },
      include: {
        members: true,
        applications: { include: { project: { include: { milestones: true } } } },
        wallets: { include: { transactions: true } },
      },
    });

    for (const group of groups) {
      try {
        await this.recalculateGroupScore(group);
      } catch (err) {
        this.logger.error(`Score calc failed for group ${group.id}: ${err.message}`);
      }
    }

    this.logger.log(`Recalculated scores for ${groups.length} groups`);
  }

  private async recalculateGroupScore(group: any) {
    const approvedApps = group.applications.filter((a: any) => a.status === 'APPROVED');
    const projects = approvedApps.map((a: any) => a.project).filter(Boolean);

    // Completion rate
    const completionRate = projects.length
      ? projects.reduce((s: number, p: any) => s + p.completionPct, 0) / projects.length
      : 0;

    // Participation score: members who have approved at least one withdrawal
    const totalMembers = group.members.length;
    let participationScore = 50; // default
    if (totalMembers > 0) {
      const activeApprovers = await this.prisma.approval.groupBy({
        by: ['memberId'],
        where: {
          memberId: { in: group.members.map((m: any) => m.userId) },
          status: 'APPROVED',
        },
      });
      participationScore = (activeApprovers.length / totalMembers) * 100;
    }

    // Financial accountability: completed withdrawals vs total
    const totalWithdrawals = await this.prisma.withdrawalRequest.count({
      where: { wallet: { groupId: group.id } },
    });
    const completedWithdrawals = await this.prisma.withdrawalRequest.count({
      where: { wallet: { groupId: group.id }, status: 'COMPLETED' },
    });
    const accountabilityScore = totalWithdrawals
      ? (completedWithdrawals / totalWithdrawals) * 100
      : 100;

    // Fraud risk score
    const fraudFlags = await this.prisma.fraudFlag.count({
      where: { groupId: group.id, isActive: true },
    });
    const fraudRiskScore = Math.min(fraudFlags * 20, 100);
    const fraudRiskLevel =
      fraudRiskScore >= 80 ? 'CRITICAL'
      : fraudRiskScore >= 60 ? 'HIGH'
      : fraudRiskScore >= 30 ? 'MEDIUM'
      : 'LOW';

    await this.prisma.group.update({
      where: { id: group.id },
      data: {
        completionRate,
        participationScore,
        accountabilityScore,
        transparencyScore: Math.min(accountabilityScore + participationScore / 2, 100),
        fraudRiskScore,
        fraudRiskLevel,
      },
    });
  }
}
