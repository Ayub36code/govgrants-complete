// src/audit/audit.service.ts
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditAction } from '@prisma/client';

export interface AuditLogInput {
  userId?: string;
  action: AuditAction;
  entityType: string;
  entityId?: string;
  oldValues?: any;
  newValues?: any;
  ipAddress?: string;
  userAgent?: string;
  metadata?: any;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private prisma: PrismaService) {}

  async log(input: AuditLogInput) {
    try {
      return await this.prisma.auditLog.create({
        data: {
          userId: input.userId,
          action: input.action,
          entityType: input.entityType,
          entityId: input.entityId,
          oldValues: input.oldValues ? JSON.parse(JSON.stringify(input.oldValues)) : undefined,
          newValues: input.newValues ? JSON.parse(JSON.stringify(input.newValues)) : undefined,
          ipAddress: input.ipAddress,
          userAgent: input.userAgent,
          metadata: input.metadata,
        },
      });
    } catch (error) {
      this.logger.error('Failed to write audit log', error);
    }
  }

  async findAll(filters: {
    userId?: string;
    entityType?: string;
    entityId?: string;
    action?: AuditAction;
    from?: Date;
    to?: Date;
    page?: number;
    limit?: number;
  }) {
    const { page = 1, limit = 50, ...where } = filters;
    const skip = (page - 1) * limit;

    const conditions: any = {};
    if (where.userId) conditions.userId = where.userId;
    if (where.entityType) conditions.entityType = where.entityType;
    if (where.entityId) conditions.entityId = where.entityId;
    if (where.action) conditions.action = where.action;
    if (where.from || where.to) {
      conditions.createdAt = {};
      if (where.from) conditions.createdAt.gte = where.from;
      if (where.to) conditions.createdAt.lte = where.to;
    }

    const [data, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where: conditions,
        include: { user: { select: { id: true, email: true, firstName: true, lastName: true } } },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.auditLog.count({ where: conditions }),
    ]);

    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async getEntityHistory(entityType: string, entityId: string) {
    return this.prisma.auditLog.findMany({
      where: { entityType, entityId },
      include: { user: { select: { id: true, email: true, firstName: true, lastName: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }
}
