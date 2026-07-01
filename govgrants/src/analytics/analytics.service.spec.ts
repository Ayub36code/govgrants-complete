// src/analytics/analytics.service.spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { AnalyticsService } from './analytics.service';
import { PrismaService } from '../prisma/prisma.service';
import { getScheduleToken } from '@nestjs/schedule';

const mockPrisma = {
  user: { count: jest.fn() },
  group: {
    count: jest.fn(), findMany: jest.fn(), aggregate: jest.fn(), update: jest.fn(),
    groupBy: jest.fn(),
  },
  grant: { count: jest.fn(), findMany: jest.fn() },
  application: { count: jest.fn(), groupBy: jest.fn(), aggregate: jest.fn() },
  project: { count: jest.fn(), findMany: jest.fn(), groupBy: jest.fn() },
  wallet: { aggregate: jest.fn(), count: jest.fn(), findMany: jest.fn() },
  withdrawalRequest: { count: jest.fn() },
  fraudFlag: { count: jest.fn(), isActive: true },
  approval: { groupBy: jest.fn() },
  category: { findMany: jest.fn() },
  blacklist: { findMany: jest.fn() },
  milestone: { findMany: jest.fn() },
};

describe('AnalyticsService', () => {
  let service: AnalyticsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AnalyticsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<AnalyticsService>(AnalyticsService);
    jest.clearAllMocks();
  });

  describe('getSystemDashboard', () => {
    it('should return system overview metrics', async () => {
      mockPrisma.user.count.mockResolvedValue(150);
      mockPrisma.group.count.mockResolvedValue(45);
      mockPrisma.grant.count.mockResolvedValue(12);
      mockPrisma.application.count.mockResolvedValue(88);
      mockPrisma.project.count.mockResolvedValue(55);
      mockPrisma.wallet.aggregate.mockResolvedValue({ _sum: { totalReceived: 500000000, totalWithdrawn: 200000000 } });
      mockPrisma.withdrawalRequest.count.mockResolvedValue(8);
      mockPrisma.fraudFlag.count = jest.fn().mockResolvedValue(3);
      mockPrisma.application.groupBy.mockResolvedValue([
        { status: 'APPROVED', _count: 55 },
        { status: 'REJECTED', _count: 15 },
      ]);
      mockPrisma.project.groupBy.mockResolvedValue([
        { status: 'COMPLETED', _count: 30 },
        { status: 'IN_PROGRESS', _count: 25 },
      ]);
      mockPrisma.group.groupBy.mockResolvedValue([
        { categoryId: 'cat-1', _count: 20 },
        { categoryId: 'cat-2', _count: 25 },
      ]);

      const result = await service.getSystemDashboard();
      expect(result.overview.totalUsers).toBe(150);
      expect(result.overview.totalGroups).toBe(45);
      expect(result.overview.totalGrants).toBe(12);
      expect(result).toHaveProperty('applicationsByStatus');
      expect(result).toHaveProperty('projectsByStatus');
    });
  });

  describe('getGroupRankings', () => {
    it('should return ranked groups with composite scores', async () => {
      mockPrisma.group.findMany.mockResolvedValue([
        {
          id: 'g-1', name: 'Top Group',
          accountabilityScore: 90, transparencyScore: 85,
          participationScore: 80, completionRate: 75,
          grantEfficiencyScore: 70, fraudRiskScore: 5,
          fraudRiskLevel: 'LOW',
          category: { id: 'cat-1', name: 'Women Groups' },
          district: { id: 'd-1', name: 'Kampala' },
          _count: { members: 20, applications: 3 },
        },
      ]);

      const result = await service.getGroupRankings();
      expect(result).toHaveLength(1);
      expect(result[0].rank).toBe(1);
      expect(result[0]).toHaveProperty('compositeScore');
    });
  });
});
