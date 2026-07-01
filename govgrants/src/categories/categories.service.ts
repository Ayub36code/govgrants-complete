// src/categories/categories.service.ts
import {
  Injectable, NotFoundException, ConflictException, BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuditAction } from '@prisma/client';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { PaginationDto, paginate } from '../common/dto/pagination.dto';

@Injectable()
export class CategoriesService {
  constructor(
    private prisma: PrismaService,
    private auditService: AuditService,
  ) {}

  async create(dto: CreateCategoryDto, userId: string) {
    const existing = await this.prisma.category.findUnique({
      where: { name: dto.name },
    });
    if (existing) throw new ConflictException(`Category "${dto.name}" already exists`);

    const codeExists = await this.prisma.category.findUnique({ where: { code: dto.code } });
    if (codeExists) throw new ConflictException(`Code "${dto.code}" already in use`);

    if (dto.parentId) {
      const parent = await this.prisma.category.findUnique({ where: { id: dto.parentId } });
      if (!parent) throw new NotFoundException('Parent category not found');
      if (!parent.isActive) throw new BadRequestException('Parent category is not active');
    }

    const category = await this.prisma.category.create({
      data: {
        name: dto.name,
        code: dto.code.toUpperCase(),
        description: dto.description,
        parentId: dto.parentId,
        sortOrder: dto.sortOrder ?? 0,
        metadata: dto.metadata,
        createdBy: userId,
      },
      include: { parent: true, children: true },
    });

    await this.auditService.log({
      userId,
      action: AuditAction.CREATE,
      entityType: 'Category',
      entityId: category.id,
      newValues: { name: category.name, code: category.code },
    });

    return category;
  }

  async findAll(query: PaginationDto & { parentId?: string; activeOnly?: boolean }) {
    const where: any = { deletedAt: null };
    if (query.activeOnly !== false) where.isActive = true;
    if (query.parentId === 'root') where.parentId = null;
    else if (query.parentId) where.parentId = query.parentId;
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { code: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.category.findMany({
        where,
        include: {
          parent: { select: { id: true, name: true, code: true } },
          children: { where: { isActive: true, deletedAt: null }, select: { id: true, name: true, code: true } },
          _count: { select: { groups: true } },
        },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        skip: query.skip,
        take: query.limit,
      }),
      this.prisma.category.count({ where }),
    ]);

    return paginate(data, total, query);
  }

  async findTree() {
    const all = await this.prisma.category.findMany({
      where: { isActive: true, deletedAt: null },
      include: { _count: { select: { groups: true } } },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });

    const map = new Map<string, any>();
    all.forEach((c) => map.set(c.id, { ...c, children: [] }));

    const roots: any[] = [];
    all.forEach((c) => {
      if (c.parentId && map.has(c.parentId)) {
        map.get(c.parentId).children.push(map.get(c.id));
      } else if (!c.parentId) {
        roots.push(map.get(c.id));
      }
    });
    return roots;
  }

  async findOne(id: string) {
    const category = await this.prisma.category.findFirst({
      where: { id, deletedAt: null },
      include: {
        parent: true,
        children: { where: { deletedAt: null } },
        _count: { select: { groups: true } },
      },
    });
    if (!category) throw new NotFoundException('Category not found');
    return category;
  }

  async update(id: string, dto: UpdateCategoryDto, userId: string) {
    const category = await this.findOne(id);

    if (dto.name && dto.name !== category.name) {
      const exists = await this.prisma.category.findUnique({ where: { name: dto.name } });
      if (exists) throw new ConflictException(`Category "${dto.name}" already exists`);
    }

    if (dto.code && dto.code !== category.code) {
      const exists = await this.prisma.category.findUnique({ where: { code: dto.code } });
      if (exists) throw new ConflictException(`Code "${dto.code}" already in use`);
    }

    const updated = await this.prisma.category.update({
      where: { id },
      data: { ...dto, code: dto.code?.toUpperCase(), updatedBy: userId },
      include: { parent: true, children: true },
    });

    await this.auditService.log({
      userId,
      action: AuditAction.UPDATE,
      entityType: 'Category',
      entityId: id,
      oldValues: category,
      newValues: dto,
    });

    return updated;
  }

  async toggleStatus(id: string, userId: string) {
    const category = await this.findOne(id);
    const updated = await this.prisma.category.update({
      where: { id },
      data: { isActive: !category.isActive, updatedBy: userId },
    });

    await this.auditService.log({
      userId,
      action: AuditAction.UPDATE,
      entityType: 'Category',
      entityId: id,
      newValues: { isActive: updated.isActive },
    });

    return updated;
  }

  async remove(id: string, userId: string) {
    const category = await this.findOne(id);

    const groupCount = await this.prisma.group.count({
      where: { categoryId: id, deletedAt: null },
    });
    if (groupCount > 0) {
      throw new BadRequestException(
        `Cannot delete category with ${groupCount} active group(s). Deactivate instead.`,
      );
    }

    await this.prisma.category.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false, updatedBy: userId },
    });

    await this.auditService.log({
      userId,
      action: AuditAction.DELETE,
      entityType: 'Category',
      entityId: id,
      oldValues: category,
    });

    return { message: 'Category deleted successfully' };
  }
}
