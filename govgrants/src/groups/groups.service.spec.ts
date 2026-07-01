// src/groups/groups.service.spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { GroupsService } from './groups.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ConflictException, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';

const mockPrisma = {
  category: { findFirst: jest.fn() },
  group: {
    findFirst: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    count: jest.fn(),
  },
  groupMember: {
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    create: jest.fn(),
    delete: jest.fn(),
  },
  groupMemberHistory: { create: jest.fn() },
  role: { findUnique: jest.fn() },
  userRole: { upsert: jest.fn() },
  user: { findFirst: jest.fn() },
  blacklist: { upsert: jest.fn() },
};

const mockAudit = { log: jest.fn() };
const mockEmitter = { emit: jest.fn() };

describe('GroupsService', () => {
  let service: GroupsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GroupsService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AuditService, useValue: mockAudit },
        { provide: EventEmitter2, useValue: mockEmitter },
      ],
    }).compile();

    service = module.get<GroupsService>(GroupsService);
    jest.clearAllMocks();
  });

  describe('create', () => {
    const dto = { name: 'Test Group', categoryId: 'cat-1' };

    it('should throw NotFoundException for invalid category', async () => {
      mockPrisma.category.findFirst.mockResolvedValue(null);
      await expect(service.create(dto, 'user-1')).rejects.toThrow(NotFoundException);
    });

    it('should throw ConflictException for duplicate group name in category', async () => {
      mockPrisma.category.findFirst.mockResolvedValue({ id: 'cat-1', name: 'Women Groups' });
      mockPrisma.group.findFirst.mockResolvedValue({ id: 'g-1', name: 'Test Group' });
      await expect(service.create(dto, 'user-1')).rejects.toThrow(ConflictException);
    });

    it('should create group successfully', async () => {
      mockPrisma.category.findFirst.mockResolvedValue({ id: 'cat-1', name: 'Women Groups' });
      mockPrisma.group.findFirst.mockResolvedValue(null);
      const created = { id: 'g-1', name: 'Test Group', categoryId: 'cat-1', category: {}, district: null, _count: { members: 0 } };
      mockPrisma.group.create.mockResolvedValue(created);

      const result = await service.create(dto, 'user-1');
      expect(result.name).toBe('Test Group');
      expect(mockEmitter.emit).toHaveBeenCalledWith('group.created', expect.any(Object));
    });
  });

  describe('addMember', () => {
    const mockGroup = {
      id: 'g-1', name: 'Test Group', status: 'ACTIVE', leaderId: 'leader-1',
      members: [], category: {}, district: null, wallets: [], _count: { members: 0, applications: 0 },
    };

    it('should throw if user is already in a group', async () => {
      mockPrisma.group.findFirst.mockResolvedValue(mockGroup);
      mockPrisma.groupMember.findUnique.mockResolvedValue({ id: 'gm-1', group: { name: 'Other Group' } });
      await expect(service.addMember('g-1', 'user-1', 'admin-1')).rejects.toThrow(ConflictException);
    });

    it('should throw NotFoundException if user does not exist', async () => {
      mockPrisma.group.findFirst.mockResolvedValue(mockGroup);
      mockPrisma.groupMember.findUnique.mockResolvedValue(null);
      mockPrisma.user.findFirst.mockResolvedValue(null);
      await expect(service.addMember('g-1', 'nonexistent', 'admin-1')).rejects.toThrow(NotFoundException);
    });

    it('should add member successfully', async () => {
      mockPrisma.group.findFirst.mockResolvedValue(mockGroup);
      mockPrisma.groupMember.findUnique.mockResolvedValue(null);
      mockPrisma.user.findFirst.mockResolvedValue({ id: 'user-1', firstName: 'Jane', lastName: 'Doe' });
      mockPrisma.role.findUnique.mockResolvedValue({ id: 'role-1' });
      mockPrisma.userRole.upsert.mockResolvedValue({});
      const newMember = { id: 'gm-1', userId: 'user-1', groupId: 'g-1', user: { id: 'user-1', firstName: 'Jane', lastName: 'Doe' } };
      mockPrisma.groupMember.create.mockResolvedValue(newMember);
      mockPrisma.groupMemberHistory.create.mockResolvedValue({});

      const result = await service.addMember('g-1', 'user-1', 'admin-1');
      expect(result.userId).toBe('user-1');
    });
  });

  describe('removeMember', () => {
    it('should block removing the group leader', async () => {
      mockPrisma.group.findFirst.mockResolvedValue({
        id: 'g-1', leaderId: 'user-1', status: 'ACTIVE',
        members: [{ userId: 'user-1' }], category: {}, district: null, wallets: [], _count: { members: 1, applications: 0 },
      });
      mockPrisma.groupMember.findFirst.mockResolvedValue({ id: 'gm-1', userId: 'user-1' });
      await expect(service.removeMember('g-1', 'user-1', 'reason', 'admin-1')).rejects.toThrow(BadRequestException);
    });
  });
});
