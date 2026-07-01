// src/groups/groups.service.ts
import {
  Injectable, NotFoundException, ConflictException,
  BadRequestException, ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AuditAction } from '@prisma/client';
import { PaginationDto, paginate } from '../common/dto/pagination.dto';
import { CreateGroupDto } from './dto/create-group.dto';
import { UpdateGroupDto } from './dto/update-group.dto';

@Injectable()
export class GroupsService {
  constructor(
    private prisma: PrismaService,
    private auditService: AuditService,
    private eventEmitter: EventEmitter2,
  ) {}

  async create(dto: CreateGroupDto, userId: string) {
    // Validate category exists and is active
    const category = await this.prisma.category.findFirst({
      where: { id: dto.categoryId, isActive: true, deletedAt: null },
    });
    if (!category) throw new NotFoundException('Category not found or inactive');

    // Unique name within category
    const existing = await this.prisma.group.findFirst({
      where: { name: dto.name, categoryId: dto.categoryId, deletedAt: null },
    });
    if (existing) throw new ConflictException(`Group "${dto.name}" already exists in this category`);

    const group = await this.prisma.group.create({
      data: {
        name: dto.name,
        categoryId: dto.categoryId,
        districtId: dto.districtId,
        description: dto.description,
        metadata: dto.metadata,
      },
      include: {
        category: true,
        district: true,
        _count: { select: { members: true } },
      },
    });

    await this.auditService.log({
      userId,
      action: AuditAction.CREATE,
      entityType: 'Group',
      entityId: group.id,
      newValues: { name: group.name, categoryId: group.categoryId },
    });

    this.eventEmitter.emit('group.created', { group, createdBy: userId });
    return group;
  }

  async findAll(
    query: PaginationDto & {
      categoryId?: string;
      districtId?: string;
      status?: string;
    },
  ) {
    const where: any = { deletedAt: null };
    if (query.categoryId) where.categoryId = query.categoryId;
    if (query.districtId) where.districtId = query.districtId;
    if (query.status) where.status = query.status;
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { registrationNo: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.group.findMany({
        where,
        include: {
          category: { select: { id: true, name: true, code: true } },
          district: { select: { id: true, name: true } },
          leader: { select: { id: true, firstName: true, lastName: true, email: true } },
          _count: { select: { members: true, applications: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: query.skip,
        take: query.limit,
      }),
      this.prisma.group.count({ where }),
    ]);

    return paginate(data, total, query);
  }

  async findOne(id: string) {
    const group = await this.prisma.group.findFirst({
      where: { id, deletedAt: null },
      include: {
        category: true,
        district: true,
        leader: { select: { id: true, firstName: true, lastName: true, email: true } },
        members: {
          include: {
            user: { select: { id: true, firstName: true, lastName: true, email: true, phone: true } },
          },
        },
        wallets: true,
        _count: { select: { members: true, applications: true } },
      },
    });
    if (!group) throw new NotFoundException('Group not found');
    return group;
  }

  async update(id: string, dto: UpdateGroupDto, userId: string) {
    const group = await this.findOne(id);

    if (dto.name && dto.name !== group.name) {
      const conflict = await this.prisma.group.findFirst({
        where: { name: dto.name, categoryId: group.categoryId, deletedAt: null, id: { not: id } },
      });
      if (conflict) throw new ConflictException('Group name already exists in this category');
    }

    const updated = await this.prisma.group.update({
      where: { id },
      data: dto,
      include: { category: true, district: true },
    });

    await this.auditService.log({
      userId,
      action: AuditAction.UPDATE,
      entityType: 'Group',
      entityId: id,
      oldValues: group,
      newValues: dto,
    });

    return updated;
  }

  async assignLeader(groupId: string, leaderId: string, performedBy: string) {
    const group = await this.findOne(groupId);

    // Confirm user is a member of this group
    const membership = await this.prisma.groupMember.findFirst({
      where: { groupId, userId: leaderId },
    });
    if (!membership) throw new BadRequestException('User must be a member of this group to be assigned leader');

    // Ensure they have GROUP_LEADER role
    const leaderRole = await this.prisma.role.findUnique({ where: { name: 'GROUP_LEADER' } });
    if (leaderRole) {
      await this.prisma.userRole.upsert({
        where: { userId_roleId: { userId: leaderId, roleId: leaderRole.id } },
        create: { userId: leaderId, roleId: leaderRole.id, grantedBy: performedBy },
        update: { grantedBy: performedBy },
      });
    }

    const updated = await this.prisma.group.update({
      where: { id: groupId },
      data: { leaderId },
    });

    await this.auditService.log({
      userId: performedBy,
      action: AuditAction.UPDATE,
      entityType: 'Group',
      entityId: groupId,
      newValues: { leaderId },
    });

    return updated;
  }

  async addMember(groupId: string, memberId: string, performedBy: string) {
    const group = await this.findOne(groupId);
    if (group.status !== 'ACTIVE' && group.status !== 'PENDING') {
      throw new BadRequestException('Cannot add members to a suspended/dissolved group');
    }

    // Check user is not already in ANY group
    const existingMembership = await this.prisma.groupMember.findUnique({
      where: { userId: memberId },
      include: { group: true },
    });
    if (existingMembership) {
      throw new ConflictException(
        `User is already a member of group "${existingMembership.group.name}"`,
      );
    }

    // Check user exists
    const user = await this.prisma.user.findFirst({
      where: { id: memberId, deletedAt: null },
    });
    if (!user) throw new NotFoundException('User not found');

    const member = await this.prisma.groupMember.create({
      data: { userId: memberId, groupId },
      include: { user: { select: { id: true, firstName: true, lastName: true, email: true } } },
    });

    await this.prisma.groupMemberHistory.create({
      data: {
        userId: memberId,
        groupId,
        action: 'JOINED',
        performedBy,
      },
    });

    // Ensure GROUP_MEMBER role
    const memberRole = await this.prisma.role.findUnique({ where: { name: 'GROUP_MEMBER' } });
    if (memberRole) {
      await this.prisma.userRole.upsert({
        where: { userId_roleId: { userId: memberId, roleId: memberRole.id } },
        create: { userId: memberId, roleId: memberRole.id, grantedBy: performedBy },
        update: {},
      });
    }

    await this.auditService.log({
      userId: performedBy,
      action: AuditAction.UPDATE,
      entityType: 'Group',
      entityId: groupId,
      newValues: { addedMember: memberId },
    });

    this.eventEmitter.emit('group.member.added', { groupId, memberId, performedBy });
    return member;
  }

  async removeMember(groupId: string, memberId: string, reason: string, performedBy: string) {
    const group = await this.findOne(groupId);

    const membership = await this.prisma.groupMember.findFirst({
      where: { groupId, userId: memberId },
    });
    if (!membership) throw new NotFoundException('User is not a member of this group');

    if (group.leaderId === memberId) {
      throw new BadRequestException('Cannot remove the group leader. Assign a new leader first.');
    }

    await this.prisma.groupMember.delete({ where: { id: membership.id } });

    await this.prisma.groupMemberHistory.create({
      data: {
        userId: memberId,
        groupId,
        action: 'REMOVED',
        performedBy,
        reason,
      },
    });

    await this.auditService.log({
      userId: performedBy,
      action: AuditAction.UPDATE,
      entityType: 'Group',
      entityId: groupId,
      newValues: { removedMember: memberId, reason },
    });

    return { message: 'Member removed successfully' };
  }

  async verify(groupId: string, performedBy: string) {
    await this.findOne(groupId);
    const updated = await this.prisma.group.update({
      where: { id: groupId },
      data: { status: 'ACTIVE', verifiedAt: new Date(), verifiedBy: performedBy },
    });

    await this.auditService.log({
      userId: performedBy,
      action: AuditAction.VERIFY,
      entityType: 'Group',
      entityId: groupId,
    });

    this.eventEmitter.emit('group.verified', { groupId, performedBy });
    return updated;
  }

  async suspend(groupId: string, reason: string, performedBy: string) {
    await this.findOne(groupId);
    await this.prisma.group.update({
      where: { id: groupId },
      data: { status: 'SUSPENDED' },
    });

    await this.auditService.log({
      userId: performedBy,
      action: AuditAction.BLOCK,
      entityType: 'Group',
      entityId: groupId,
      newValues: { reason },
    });

    return { message: 'Group suspended' };
  }

  async blacklist(groupId: string, reason: string, performedBy: string) {
    await this.findOne(groupId);
    await this.prisma.group.update({
      where: { id: groupId },
      data: { isBlacklisted: true, blacklistReason: reason, status: 'BLACKLISTED' },
    });

    await this.prisma.blacklist.upsert({
      where: { entityType_entityId: { entityType: 'GROUP', entityId: groupId } },
      create: { entityType: 'GROUP', entityId: groupId, reason, addedBy: performedBy },
      update: { reason, addedBy: performedBy, isActive: true, removedAt: null },
    });

    await this.auditService.log({
      userId: performedBy,
      action: AuditAction.BLOCK,
      entityType: 'Group',
      entityId: groupId,
      newValues: { blacklisted: true, reason },
    });

    return { message: 'Group blacklisted' };
  }

  async getMemberHistory(groupId: string) {
    await this.findOne(groupId);
    return this.prisma.groupMemberHistory.findMany({
      where: { groupId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getScores(groupId: string) {
    return this.prisma.group.findFirst({
      where: { id: groupId },
      select: {
        id: true,
        name: true,
        accountabilityScore: true,
        transparencyScore: true,
        participationScore: true,
        completionRate: true,
        grantEfficiencyScore: true,
        fraudRiskScore: true,
        fraudRiskLevel: true,
      },
    });
  }
}
