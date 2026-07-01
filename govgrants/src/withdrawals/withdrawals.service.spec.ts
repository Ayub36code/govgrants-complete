// src/withdrawals/withdrawals.service.spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { WithdrawalsService } from './withdrawals.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ConfigService } from '@nestjs/config';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';

const mockGroup = {
  id: 'g-1', name: 'Test Group', status: 'ACTIVE',
  leaderId: 'leader-1', fraudRiskLevel: 'LOW',
  members: [
    { userId: 'leader-1', user: { id: 'leader-1', email: 'l@t.com', firstName: 'L', lastName: 'L' } },
    { userId: 'member-1', user: { id: 'member-1', email: 'm@t.com', firstName: 'M', lastName: 'M' } },
  ],
};

const mockWallet = {
  id: 'w-1', groupId: 'g-1',
  balance: 10000000, frozenBalance: 0,
  group: mockGroup,
};

const mockPrisma = {
  wallet: { findUnique: jest.fn(), update: jest.fn() },
  withdrawalRequest: {
    findUnique: jest.fn(), findMany: jest.fn(), create: jest.fn(),
    update: jest.fn(), count: jest.fn(),
  },
  approval: {
    findUnique: jest.fn(), findFirst: jest.fn(), findMany: jest.fn(),
    create: jest.fn(), update: jest.fn(),
  },
  group: { findFirst: jest.fn() },
  transaction: { create: jest.fn() },
  pRNRecord: { create: jest.fn() },
  userRole: { findMany: jest.fn() },
  $transaction: jest.fn(),
};

const mockAudit = { log: jest.fn() };
const mockEmitter = { emit: jest.fn() };
const mockConfig = {
  get: jest.fn((key: string) => {
    if (key === 'WITHDRAWAL_APPROVAL_HOURS') return 72;
    if (key === 'ENCRYPTION_KEY') return 'test-key-32-chars-exactly-here!!';
    return null;
  }),
};

describe('WithdrawalsService', () => {
  let service: WithdrawalsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WithdrawalsService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AuditService, useValue: mockAudit },
        { provide: EventEmitter2, useValue: mockEmitter },
        { provide: ConfigService, useValue: mockConfig },
      ],
    }).compile();

    service = module.get<WithdrawalsService>(WithdrawalsService);
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should throw NotFoundException if wallet not found', async () => {
      mockPrisma.wallet.findUnique.mockResolvedValue(null);
      await expect(
        service.create({ walletId: 'bad-id', amount: 100, purpose: 'test', budgetBreakdown: {} }, 'leader-1'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException if not group leader', async () => {
      mockPrisma.wallet.findUnique.mockResolvedValue(mockWallet);
      await expect(
        service.create({ walletId: 'w-1', amount: 100, purpose: 'test', budgetBreakdown: {} }, 'not-leader'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException if insufficient balance', async () => {
      mockPrisma.wallet.findUnique.mockResolvedValue(mockWallet);
      await expect(
        service.create({ walletId: 'w-1', amount: 99999999, purpose: 'test', budgetBreakdown: {} }, 'leader-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should create withdrawal and generate tokens for all members', async () => {
      mockPrisma.wallet.findUnique.mockResolvedValue(mockWallet);
      const mockWR = { id: 'wr-1', amount: 5000000, purpose: 'test', totalMembers: 2 };
      mockPrisma.$transaction.mockImplementation(async (fn: any) => {
        return fn({
          withdrawalRequest: { create: jest.fn().mockResolvedValue(mockWR) },
          wallet: { update: jest.fn().mockResolvedValue({}) },
          approval: { create: jest.fn().mockResolvedValue({ id: 'appr-1' }) },
        });
      });

      const result = await service.create(
        { walletId: 'w-1', amount: 5000000, purpose: 'Buy equipment', budgetBreakdown: { equipment: 5000000 } },
        'leader-1',
      );
      expect(result).toHaveProperty('message');
    });
  });

  describe('approveByToken', () => {
    it('should throw NotFoundException for invalid token', async () => {
      mockPrisma.approval.findUnique.mockResolvedValue(null);
      await expect(service.approveByToken('invalid-token', 'member-1')).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException if token belongs to another member', async () => {
      mockPrisma.approval.findUnique.mockResolvedValue({
        id: 'appr-1', memberId: 'other-member', isUsed: false,
        tokenExpiresAt: new Date(Date.now() + 3600000), status: 'PENDING',
        withdrawal: { status: 'PENDING_APPROVAL', wallet: { group: mockGroup } },
        member: { id: 'other-member', firstName: 'Other' },
      });
      await expect(service.approveByToken('some-token', 'member-1')).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException for expired token', async () => {
      mockPrisma.approval.findUnique.mockResolvedValue({
        id: 'appr-1', memberId: 'member-1', isUsed: false,
        tokenExpiresAt: new Date(Date.now() - 1000), status: 'PENDING',
        withdrawal: { status: 'PENDING_APPROVAL', wallet: { group: mockGroup } },
        member: { id: 'member-1', firstName: 'M' },
      });
      await expect(service.approveByToken('some-token', 'member-1')).rejects.toThrow(BadRequestException);
    });
  });
});
