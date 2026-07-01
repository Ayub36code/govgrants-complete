// src/users/users.service.ts
import {
  Injectable, NotFoundException, ForbiddenException, ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuditAction, RoleName } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PaginationDto, paginate } from '../common/dto/pagination.dto';

@Injectable()
export class UsersService {
  constructor(
    private prisma: PrismaService,
    private auditService: AuditService,
  ) {}

  async findAll(query: PaginationDto & { roleId?: string; status?: string; districtId?: string }) {
    const where: any = { deletedAt: null };
    if (query.status) where.status = query.status;
    if (query.districtId) where.districtId = query.districtId;
    if (query.search) {
      where.OR = [
        { firstName: { contains: query.search, mode: 'insensitive' } },
        { lastName: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
        { nationalId: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: this.safeSelect(),
        orderBy: { createdAt: 'desc' },
        skip: query.skip,
        take: query.limit,
      }),
      this.prisma.user.count({ where }),
    ]);

    return paginate(data, total, query);
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: {
        ...this.safeSelect(),
        groupMembership: {
          include: { group: { select: { id: true, name: true, status: true } } },
        },
        roles: { include: { role: true } },
      },
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async assignRole(userId: string, roleName: RoleName, grantedBy: string) {
    const user = await this.findOne(userId);
    const role = await this.prisma.role.findUnique({ where: { name: roleName } });
    if (!role) throw new NotFoundException('Role not found');

    await this.prisma.userRole.upsert({
      where: { userId_roleId: { userId, roleId: role.id } },
      create: { userId, roleId: role.id, grantedBy },
      update: { grantedBy },
    });

    await this.auditService.log({
      userId: grantedBy,
      action: AuditAction.UPDATE,
      entityType: 'User',
      entityId: userId,
      newValues: { assignedRole: roleName },
    });

    return this.findOne(userId);
  }

  async removeRole(userId: string, roleName: RoleName, performedBy: string) {
    const role = await this.prisma.role.findUnique({ where: { name: roleName } });
    if (!role) throw new NotFoundException('Role not found');

    await this.prisma.userRole.deleteMany({ where: { userId, roleId: role.id } });

    await this.auditService.log({
      userId: performedBy,
      action: AuditAction.UPDATE,
      entityType: 'User',
      entityId: userId,
      newValues: { removedRole: roleName },
    });

    return this.findOne(userId);
  }

  async suspend(id: string, reason: string, performedBy: string) {
    const user = await this.findOne(id);
    await this.prisma.user.update({
      where: { id },
      data: { status: 'SUSPENDED' },
    });
    await this.auditService.log({
      userId: performedBy,
      action: AuditAction.BLOCK,
      entityType: 'User',
      entityId: id,
      newValues: { status: 'SUSPENDED', reason },
    });
    return { message: 'User suspended' };
  }

  async activate(id: string, performedBy: string) {
    await this.findOne(id);
    await this.prisma.user.update({ where: { id }, data: { status: 'ACTIVE' } });
    await this.auditService.log({
      userId: performedBy,
      action: AuditAction.UNBLOCK,
      entityType: 'User',
      entityId: id,
    });
    return { message: 'User activated' };
  }

  async blacklist(id: string, reason: string, performedBy: string) {
    await this.findOne(id);
    await this.prisma.user.update({
      where: { id },
      data: { isBlacklisted: true, blacklistReason: reason, status: 'BLACKLISTED' },
    });
    await this.prisma.blacklist.upsert({
      where: { entityType_entityId: { entityType: 'USER', entityId: id } },
      create: { entityType: 'USER', entityId: id, reason, addedBy: performedBy },
      update: { reason, addedBy: performedBy, isActive: true, removedAt: null },
    });
    await this.auditService.log({
      userId: performedBy,
      action: AuditAction.BLOCK,
      entityType: 'User',
      entityId: id,
      newValues: { blacklisted: true, reason },
    });
    return { message: 'User blacklisted' };
  }

  async changePassword(id: string, currentPassword: string, newPassword: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('User not found');

    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) throw new ForbiddenException('Current password incorrect');

    const hash = await bcrypt.hash(newPassword, 12);
    await this.prisma.user.update({ where: { id }, data: { passwordHash: hash } });
    await this.prisma.refreshToken.updateMany({
      where: { userId: id },
      data: { revokedAt: new Date() },
    });

    return { message: 'Password changed. Please login again.' };
  }

  async getLoginHistory(userId: string, limit = 20) {
    return this.prisma.loginHistory.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  private safeSelect() {
    return {
      id: true,
      email: true,
      phone: true,
      firstName: true,
      lastName: true,
      nationalId: true,
      profilePhotoUrl: true,
      status: true,
      emailVerified: true,
      phoneVerified: true,
      lastLoginAt: true,
      fraudRiskScore: true,
      fraudRiskLevel: true,
      isBlacklisted: true,
      districtId: true,
      createdAt: true,
      updatedAt: true,
      roles: { include: { role: true } },
    };
  }
}
