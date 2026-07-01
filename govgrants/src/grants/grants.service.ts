// src/grants/grants.service.ts
import {
  Injectable, NotFoundException, BadRequestException, ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AuditAction } from '@prisma/client';
import { PaginationDto, paginate } from '../common/dto/pagination.dto';
import { CreateGrantDto } from './dto/create-grant.dto';
import { UpdateGrantDto } from './dto/update-grant.dto';

@Injectable()
export class GrantsService {
  constructor(
    private prisma: PrismaService,
    private auditService: AuditService,
    private eventEmitter: EventEmitter2,
  ) {}

  async create(dto: CreateGrantDto, userId: string) {
    // Validate all category IDs exist and are active
    if (dto.categoryIds?.length) {
      const cats = await this.prisma.category.findMany({
        where: { id: { in: dto.categoryIds }, isActive: true, deletedAt: null },
      });
      if (cats.length !== dto.categoryIds.length) {
        throw new BadRequestException('One or more category IDs are invalid or inactive');
      }
    }

    const grant = await this.prisma.grant.create({
      data: {
        title: dto.title,
        description: dto.description,
        totalBudget: dto.totalBudget,
        minimumAmount: dto.minimumAmount,
        maximumAmount: dto.maximumAmount,
        openDate: dto.openDate ? new Date(dto.openDate) : undefined,
        closeDate: dto.closeDate ? new Date(dto.closeDate) : undefined,
        districtId: dto.districtId,
        eligibilityRules: dto.eligibilityRules,
        milestoneRules: dto.milestoneRules,
        metadata: dto.metadata,
        createdBy: userId,
        categories: dto.categoryIds
          ? { create: dto.categoryIds.map((id) => ({ categoryId: id })) }
          : undefined,
      },
      include: {
        categories: { include: { category: true } },
        district: true,
        creator: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    await this.auditService.log({
      userId,
      action: AuditAction.CREATE,
      entityType: 'Grant',
      entityId: grant.id,
      newValues: { title: grant.title, totalBudget: grant.totalBudget.toString() },
    });

    return grant;
  }

  async findAll(
    query: PaginationDto & {
      status?: string;
      districtId?: string;
      categoryId?: string;
    },
  ) {
    const where: any = { deletedAt: null };
    if (query.status) where.status = query.status;
    if (query.districtId) where.districtId = query.districtId;
    if (query.categoryId) {
      where.categories = { some: { categoryId: query.categoryId } };
    }
    if (query.search) {
      where.OR = [
        { title: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.grant.findMany({
        where,
        include: {
          categories: { include: { category: { select: { id: true, name: true } } } },
          district: { select: { id: true, name: true } },
          creator: { select: { id: true, firstName: true, lastName: true } },
          _count: { select: { applications: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: query.skip,
        take: query.limit,
      }),
      this.prisma.grant.count({ where }),
    ]);

    return paginate(data, total, query);
  }

  async findOne(id: string) {
    const grant = await this.prisma.grant.findFirst({
      where: { id, deletedAt: null },
      include: {
        categories: { include: { category: true } },
        district: true,
        creator: { select: { id: true, firstName: true, lastName: true, email: true } },
        _count: { select: { applications: true } },
      },
    });
    if (!grant) throw new NotFoundException('Grant not found');
    return grant;
  }

  async update(id: string, dto: UpdateGrantDto, userId: string) {
    const grant = await this.findOne(id);

    if (grant.status === 'COMPLETED' || grant.status === 'CANCELLED') {
      throw new BadRequestException('Cannot update a completed or cancelled grant');
    }

    const updated = await this.prisma.grant.update({
      where: { id },
      data: {
        title: dto.title,
        description: dto.description,
        totalBudget: dto.totalBudget,
        minimumAmount: dto.minimumAmount,
        maximumAmount: dto.maximumAmount,
        openDate: dto.openDate ? new Date(dto.openDate) : undefined,
        closeDate: dto.closeDate ? new Date(dto.closeDate) : undefined,
        eligibilityRules: dto.eligibilityRules,
        milestoneRules: dto.milestoneRules,
        metadata: dto.metadata,
      },
    });

    await this.auditService.log({
      userId,
      action: AuditAction.UPDATE,
      entityType: 'Grant',
      entityId: id,
      oldValues: grant,
      newValues: dto,
    });

    return updated;
  }

  async publish(id: string, userId: string) {
    const grant = await this.findOne(id);
    if (grant.status !== 'DRAFT') throw new BadRequestException('Only draft grants can be published');

    const updated = await this.prisma.grant.update({
      where: { id },
      data: { status: 'OPEN' },
    });

    await this.auditService.log({
      userId,
      action: AuditAction.UPDATE,
      entityType: 'Grant',
      entityId: id,
      newValues: { status: 'OPEN' },
    });

    this.eventEmitter.emit('grant.published', { grant: updated });
    return updated;
  }

  async close(id: string, userId: string) {
    const grant = await this.findOne(id);
    if (!['OPEN', 'PUBLISHED'].includes(grant.status)) {
      throw new BadRequestException('Grant is not open');
    }

    const updated = await this.prisma.grant.update({
      where: { id },
      data: { status: 'CLOSED' },
    });

    await this.auditService.log({
      userId,
      action: AuditAction.UPDATE,
      entityType: 'Grant',
      entityId: id,
      newValues: { status: 'CLOSED' },
    });

    return updated;
  }

  async cancel(id: string, userId: string) {
    const grant = await this.findOne(id);
    const updated = await this.prisma.grant.update({
      where: { id },
      data: { status: 'CANCELLED' },
    });

    await this.auditService.log({
      userId,
      action: AuditAction.UPDATE,
      entityType: 'Grant',
      entityId: id,
      newValues: { status: 'CANCELLED' },
    });

    return updated;
  }

  async getStats(id: string) {
    const grant = await this.findOne(id);
    const stats = await this.prisma.application.groupBy({
      by: ['status'],
      where: { grantId: id },
      _count: true,
      _sum: { requestedAmount: true },
    });

    return {
      grant: {
        id: grant.id,
        title: grant.title,
        totalBudget: grant.totalBudget,
        allocatedBudget: grant.allocatedBudget,
        disbursedAmount: grant.disbursedAmount,
        remainingBudget:
          (grant.totalBudget as any) - (grant.allocatedBudget as any),
      },
      applicationStats: stats,
    };
  }
}
