// src/finance/finance.service.spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { FinanceService } from './finance.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { NotFoundException } from '@nestjs/common';

const mockWallet = {
  id: 'w-1', groupId: 'g-1', balance: 5000000, frozenBalance: 0,
  totalReceived: 5000000, totalWithdrawn: 0, isActive: true,
  group: { id: 'g-1', name: 'Test Group' },
  project: null, _count: { transactions: 10 },
};

const mockPrisma = {
  wallet: {
    findUnique: jest.fn(),
    findMany: jest.fn(),
    aggregate: jest.fn(),
    update: jest.fn(),
  },
  transaction: {
    findMany: jest.fn(),
    create: jest.fn(),
    count: jest.fn(),
    groupBy: jest.fn(),
    aggregate: jest.fn(),
  },
  pRNRecord: { create: jest.fn() },
  application: { findMany: jest.fn() },
  $transaction: jest.fn(),
};

const mockAudit = { log: jest.fn() };

describe('FinanceService', () => {
  let service: FinanceService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinanceService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AuditService, useValue: mockAudit },
      ],
    }).compile();

    service = module.get<FinanceService>(FinanceService);
    jest.clearAllMocks();
  });

  describe('getWallet', () => {
    it('should throw NotFoundException for non-existent wallet', async () => {
      mockPrisma.wallet.findUnique.mockResolvedValue(null);
      await expect(service.getWallet('bad-id')).rejects.toThrow(NotFoundException);
    });

    it('should return wallet details', async () => {
      mockPrisma.wallet.findUnique.mockResolvedValue(mockWallet);
      const result = await service.getWallet('w-1');
      expect(result.id).toBe('w-1');
      expect(result.balance).toBe(5000000);
    });
  });

  describe('disburse', () => {
    it('should disburse funds and create transaction', async () => {
      mockPrisma.wallet.findUnique.mockResolvedValue(mockWallet);
      const newPRN = { id: 'prn-1', prn: 'PRN-12345-ABCDE' };
      mockPrisma.pRNRecord.create.mockResolvedValue(newPRN);

      const updatedWallet = { ...mockWallet, balance: 10000000, totalReceived: 10000000 };
      const newTx = { id: 'tx-1', type: 'GRANT_DISBURSEMENT', amount: 5000000 };
      mockPrisma.$transaction.mockResolvedValue([updatedWallet, newTx]);

      const result = await service.disburse('w-1', 5000000, 'Grant disbursement', 'admin-1');
      expect(result).toHaveProperty('wallet');
      expect(result).toHaveProperty('transaction');
      expect(result).toHaveProperty('prn');
    });
  });

  describe('generatePRN', () => {
    it('should generate a PRN record', async () => {
      mockPrisma.wallet.findUnique.mockResolvedValue(mockWallet);
      const prn = { id: 'prn-1', prn: 'PRN-123', amount: 1000, purpose: 'Test' };
      mockPrisma.pRNRecord.create.mockResolvedValue(prn);

      const result = await service.generatePRN('w-1', 1000, 'Test');
      expect(result.prn).toMatch(/^PRN-/);
    });
  });

  describe('getFinancialSummary', () => {
    it('should return aggregated financial summary', async () => {
      mockPrisma.wallet.aggregate
        .mockResolvedValueOnce({ _sum: { totalReceived: 50000000 } })
        .mockResolvedValueOnce({ _sum: { totalWithdrawn: 20000000 } });
      mockPrisma.wallet.count.mockResolvedValue(15);
      mockPrisma.transaction.count.mockResolvedValue(200);
      mockPrisma.transaction.groupBy.mockResolvedValue([
        { type: 'GRANT_DISBURSEMENT', _count: 50, _sum: { amount: 50000000 } },
        { type: 'WITHDRAWAL', _count: 30, _sum: { amount: 20000000 } },
      ]);

      const result = await service.getFinancialSummary();
      expect(result).toHaveProperty('totalDisbursed');
      expect(result).toHaveProperty('totalWithdrawn');
      expect(result).toHaveProperty('breakdownByType');
    });
  });
});
