// src/fraud/fraud.service.spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { FraudService } from './fraud.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { EventEmitter2 } from '@nestjs/event-emitter';

const mockPrisma = {
  user: { findUnique: jest.fn(), update: jest.fn() },
  group: { findUnique: jest.fn(), update: jest.fn() },
  withdrawalRequest: { findUnique: jest.fn(), count: jest.fn(), findMany: jest.fn() },
  deviceFingerprint: { findFirst: jest.fn(), upsert: jest.fn() },
  blacklist: { findFirst: jest.fn(), upsert: jest.fn() },
  fraudFlag: { create: jest.fn(), findMany: jest.fn(), update: jest.fn(), count: jest.fn() },
  project: { findMany: jest.fn() },
  approval: { count: jest.fn() },
};

const mockAudit = { log: jest.fn() };
const mockEmitter = { emit: jest.fn() };

describe('FraudService', () => {
  let service: FraudService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FraudService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AuditService, useValue: mockAudit },
        { provide: EventEmitter2, useValue: mockEmitter },
      ],
    }).compile();

    service = module.get<FraudService>(FraudService);
    jest.clearAllMocks();
  });

  describe('checkUser', () => {
    it('should return LOW risk for clean user', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'u-1', nationalId: 'NID001', failedLoginCount: 0, fraudRiskLevel: 'LOW',
        groupMembership: null,
      });
      mockPrisma.user.count = jest.fn().mockResolvedValue(0);
      mockPrisma.blacklist.findFirst.mockResolvedValue(null);

      const result = await service.checkUser('u-1');
      expect(result.riskLevel).toBe('LOW');
      expect(result.isSuspicious).toBe(false);
    });

    it('should flag HIGH risk for duplicate national ID', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'u-1', nationalId: 'DUPE-ID', failedLoginCount: 1, fraudRiskLevel: 'LOW',
        groupMembership: null,
      });
      // Simulate 2 other users with same national ID
      mockPrisma.user.count = jest.fn().mockResolvedValue(2);
      mockPrisma.blacklist.findFirst.mockResolvedValue(null);
      mockPrisma.user.update.mockResolvedValue({});

      const result = await service.checkUser('u-1');
      expect(result.findings.length).toBeGreaterThan(0);
      expect(result.findings[0]).toContain('Duplicate national ID');
      expect(result.riskScore).toBeGreaterThanOrEqual(50);
    });

    it('should return immediately for non-existent user', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);
      const result = await service.checkUser('nonexistent');
      expect(result.isSuspicious).toBe(false);
      expect(result.riskScore).toBe(0);
    });
  });

  describe('checkGroup', () => {
    it('should flag high-risk members', async () => {
      mockPrisma.group.findUnique.mockResolvedValue({
        id: 'g-1', name: 'Risky Group',
        members: [
          { userId: 'u-1', user: { fraudRiskLevel: 'HIGH' } },
          { userId: 'u-2', user: { fraudRiskLevel: 'LOW' } },
        ],
        wallets: [],
      });
      mockPrisma.group.findFirst = jest.fn().mockResolvedValue(null);
      mockPrisma.withdrawalRequest.count.mockResolvedValue(2);
      mockPrisma.project.findMany.mockResolvedValue([]);
      mockPrisma.group.update.mockResolvedValue({});

      const result = await service.checkGroup('g-1');
      expect(result.findings.some((f) => f.includes('high-risk member'))).toBe(true);
    });
  });

  describe('raiseFraudFlag', () => {
    it('should create fraud flag and emit event', async () => {
      mockPrisma.fraudFlag.create.mockResolvedValue({ id: 'ff-1' });
      await service.raiseFraudFlag('g-1', 'GROUP', 'HIGH', 'Suspicious activity');
      expect(mockPrisma.fraudFlag.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ riskLevel: 'HIGH', flagType: 'AUTOMATED_SCAN' }),
        }),
      );
      expect(mockEmitter.emit).toHaveBeenCalledWith('fraud.flag.raised', expect.any(Object));
    });
  });
});
