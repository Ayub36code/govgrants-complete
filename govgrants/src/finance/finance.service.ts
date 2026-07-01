// src/finance/finance.service.ts
import {
  Injectable, NotFoundException, BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuditAction, TransactionType } from '@prisma/client';
import { PaginationDto, paginate } from '../common/dto/pagination.dto';

@Injectable()
export class FinanceService {
  constructor(
    private prisma: PrismaService,
    private auditService: AuditService,
  ) {}

  // ======================== WALLET ========================

  async getWallet(id: string) {
    const wallet = await this.prisma.wallet.findUnique({
      where: { id },
      include: {
        group: { select: { id: true, name: true } },
        project: { select: { id: true, title: true } },
        _count: { select: { transactions: true } },
      },
    });
    if (!wallet) throw new NotFoundException('Wallet not found');
    return wallet;
  }

  async getGroupWallets(groupId: string) {
    return this.prisma.wallet.findMany({
      where: { groupId },
      include: {
        project: { select: { id: true, title: true } },
        _count: { select: { transactions: true, withdrawals: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  // ======================== DISBURSEMENT ========================

  async disburse(
    walletId: string,
    amount: number,
    description: string,
    disbursedBy: string,
    prnRef?: string,
  ) {
    const wallet = await this.getWallet(walletId);

    const prn = await this.prisma.pRNRecord.create({
      data: {
        prn: prnRef || `PRN-DISB-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
        walletId,
        amount,
        purpose: description,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        isUsed: true,
        usedAt: new Date(),
      },
    });

    const balanceBefore = Number(wallet.balance);
    const balanceAfter = balanceBefore + amount;

    const [updatedWallet, transaction] = await this.prisma.$transaction([
      this.prisma.wallet.update({
        where: { id: walletId },
        data: {
          balance: { increment: amount },
          totalReceived: { increment: amount },
        },
      }),
      this.prisma.transaction.create({
        data: {
          walletId,
          type: 'GRANT_DISBURSEMENT',
          status: 'COMPLETED',
          amount,
          balanceBefore,
          balanceAfter,
          prnId: prn.id,
          reference: prn.prn,
          description,
          processedBy: disbursedBy,
          processedAt: new Date(),
        },
      }),
    ]);

    await this.auditService.log({
      userId: disbursedBy,
      action: AuditAction.DISBURSE,
      entityType: 'Wallet',
      entityId: walletId,
      newValues: { amount, balanceBefore, balanceAfter, prn: prn.prn },
    });

    return { wallet: updatedWallet, transaction, prn };
  }

  // ======================== TRANSACTIONS ========================

  async getTransactions(
    walletId: string,
    query: PaginationDto & { type?: TransactionType },
  ) {
    await this.getWallet(walletId);

    const where: any = { walletId };
    if (query.type) where.type = query.type;

    const [data, total] = await Promise.all([
      this.prisma.transaction.findMany({
        where,
        include: { prn: true },
        orderBy: { createdAt: 'desc' },
        skip: query.skip,
        take: query.limit,
      }),
      this.prisma.transaction.count({ where }),
    ]);

    return paginate(data, total, query);
  }

  async getLedger(groupId: string, query: PaginationDto) {
    const wallets = await this.prisma.wallet.findMany({
      where: { groupId },
      select: { id: true },
    });
    const walletIds = wallets.map((w) => w.id);

    const [data, total] = await Promise.all([
      this.prisma.transaction.findMany({
        where: { walletId: { in: walletIds } },
        include: { wallet: { select: { id: true } }, prn: true },
        orderBy: { createdAt: 'desc' },
        skip: query.skip,
        take: query.limit,
      }),
      this.prisma.transaction.count({ where: { walletId: { in: walletIds } } }),
    ]);

    const summary = await this.prisma.wallet.aggregate({
      where: { groupId },
      _sum: { balance: true, totalReceived: true, totalWithdrawn: true },
    });

    return { ...paginate(data, total, query), summary: summary._sum };
  }

  // ======================== PRN ========================

  async generatePRN(walletId: string, amount: number, purpose: string) {
    const wallet = await this.getWallet(walletId);
    const prn = await this.prisma.pRNRecord.create({
      data: {
        prn: `PRN-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
        walletId,
        amount,
        purpose,
        expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
      },
    });
    return prn;
  }

  async getPRN(prn: string) {
    const record = await this.prisma.pRNRecord.findUnique({ where: { prn } });
    if (!record) throw new NotFoundException('PRN not found');
    return record;
  }

  // ======================== REPORTS ========================

  async getBudgetVsActual(groupId: string) {
    const applications = await this.prisma.application.findMany({
      where: { groupId, status: 'APPROVED' },
      include: {
        project: {
          include: { milestones: true },
        },
      },
    });

    return applications.map((app) => ({
      application: { id: app.id, title: app.proposalTitle },
      requestedAmount: app.requestedAmount,
      project: app.project
        ? {
            totalBudget: app.project.totalBudget,
            spentAmount: app.project.spentAmount,
            completionPct: app.project.completionPct,
            milestones: app.project.milestones.map((m) => ({
              title: m.title,
              budgetAllocation: m.budgetAllocation,
              spentAmount: m.spentAmount,
              status: m.status,
            })),
          }
        : null,
    }));
  }

  async getFinancialSummary() {
    const [totalDisbursed, totalWithdrawn, activeWallets, transactionCount] = await Promise.all([
      this.prisma.wallet.aggregate({ _sum: { totalReceived: true } }),
      this.prisma.wallet.aggregate({ _sum: { totalWithdrawn: true } }),
      this.prisma.wallet.count({ where: { isActive: true } }),
      this.prisma.transaction.count(),
    ]);

    const byType = await this.prisma.transaction.groupBy({
      by: ['type'],
      _count: true,
      _sum: { amount: true },
    });

    return {
      totalDisbursed: totalDisbursed._sum.totalReceived,
      totalWithdrawn: totalWithdrawn._sum.totalWithdrawn,
      activeWallets,
      transactionCount,
      breakdownByType: byType,
    };
  }
}
