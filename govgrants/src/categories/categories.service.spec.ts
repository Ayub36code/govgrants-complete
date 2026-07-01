// src/categories/categories.service.spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { CategoriesService } from './categories.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { ConflictException, NotFoundException, BadRequestException } from '@nestjs/common';

const mockPrisma = {
  category: {
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    count: jest.fn(),
  },
  group: { count: jest.fn() },
};

const mockAudit = { log: jest.fn() };

describe('CategoriesService', () => {
  let service: CategoriesService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CategoriesService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AuditService, useValue: mockAudit },
      ],
    }).compile();

    service = module.get<CategoriesService>(CategoriesService);
    jest.clearAllMocks();
  });

  describe('create', () => {
    const dto = { name: 'Women Groups', code: 'WOMEN_GROUPS', description: 'Women community groups' };

    it('should throw ConflictException if name exists', async () => {
      mockPrisma.category.findUnique.mockResolvedValueOnce({ id: '1', name: 'Women Groups' });
      await expect(service.create(dto, 'user-1')).rejects.toThrow(ConflictException);
    });

    it('should throw ConflictException if code exists', async () => {
      mockPrisma.category.findUnique
        .mockResolvedValueOnce(null) // name check
        .mockResolvedValueOnce({ id: '1', code: 'WOMEN_GROUPS' }); // code check
      await expect(service.create(dto, 'user-1')).rejects.toThrow(ConflictException);
    });

    it('should create category successfully', async () => {
      mockPrisma.category.findUnique.mockResolvedValue(null);
      const created = { id: 'cat-1', ...dto, isActive: true, createdBy: 'user-1', parent: null, children: [] };
      mockPrisma.category.create.mockResolvedValue(created);

      const result = await service.create(dto, 'user-1');
      expect(result).toMatchObject({ name: 'Women Groups', code: 'WOMEN_GROUPS' });
      expect(mockAudit.log).toHaveBeenCalledWith(
        expect.objectContaining({ entityType: 'Category', action: 'CREATE' }),
      );
    });

    it('should throw NotFoundException for invalid parentId', async () => {
      mockPrisma.category.findUnique
        .mockResolvedValueOnce(null) // name
        .mockResolvedValueOnce(null) // code
        .mockResolvedValueOnce(null); // parent
      await expect(
        service.create({ ...dto, parentId: 'nonexistent-id' }, 'user-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('findOne', () => {
    it('should throw NotFoundException if category does not exist', async () => {
      mockPrisma.category.findFirst.mockResolvedValue(null);
      await expect(service.findOne('nonexistent')).rejects.toThrow(NotFoundException);
    });

    it('should return category', async () => {
      const cat = { id: 'cat-1', name: 'Youth Groups', code: 'YOUTH_GROUPS', parent: null, children: [], _count: { groups: 5 } };
      mockPrisma.category.findFirst.mockResolvedValue(cat);
      const result = await service.findOne('cat-1');
      expect(result.name).toBe('Youth Groups');
    });
  });

  describe('remove', () => {
    it('should block deletion when groups exist', async () => {
      mockPrisma.category.findFirst.mockResolvedValue({ id: 'cat-1', name: 'Test', parent: null, children: [], _count: { groups: 0 } });
      mockPrisma.group.count.mockResolvedValue(3);
      await expect(service.remove('cat-1', 'user-1')).rejects.toThrow(BadRequestException);
    });

    it('should soft-delete when no groups', async () => {
      mockPrisma.category.findFirst.mockResolvedValue({ id: 'cat-1', name: 'Test', parent: null, children: [], _count: { groups: 0 } });
      mockPrisma.group.count.mockResolvedValue(0);
      mockPrisma.category.update.mockResolvedValue({ id: 'cat-1', deletedAt: new Date() });
      const result = await service.remove('cat-1', 'user-1');
      expect(result.message).toContain('deleted');
    });
  });
});
