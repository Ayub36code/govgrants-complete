// src/projects/projects.service.ts
import {
  Injectable, NotFoundException, BadRequestException, ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AuditAction } from '@prisma/client';
import { PaginationDto, paginate } from '../common/dto/pagination.dto';
import { CreateMilestoneDto } from './dto/create-milestone.dto';
import { UpdateMilestoneDto } from './dto/update-milestone.dto';
import { UploadEvidenceDto } from './dto/upload-evidence.dto';

@Injectable()
export class ProjectsService {
  constructor(
    private prisma: PrismaService,
    private auditService: AuditService,
    private eventEmitter: EventEmitter2,
  ) {}

  // ===================== PROJECTS =====================

  async findAll(
    query: PaginationDto & {
      status?: string;
      districtId?: string;
      categoryId?: string;
    },
  ) {
    const where: any = {};
    if (query.status) where.status = query.status;
    if (query.districtId) {
      where.application = { group: { districtId: query.districtId } };
    }
    if (query.categoryId) {
      where.application = {
        ...(where.application || {}),
        group: { ...(where.application?.group || {}), categoryId: query.categoryId },
      };
    }
    if (query.search) {
      where.OR = [
        { title: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.project.findMany({
        where,
        include: {
          application: {
            include: {
              group: { select: { id: true, name: true, districtId: true } },
              grant: { select: { id: true, title: true } },
            },
          },
          _count: { select: { milestones: true, evidence: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: query.skip,
        take: query.limit,
      }),
      this.prisma.project.count({ where }),
    ]);

    return paginate(data, total, query);
  }

  async findOne(id: string) {
    const project = await this.prisma.project.findUnique({
      where: { id },
      include: {
        application: {
          include: {
            group: {
              include: {
                members: {
                  include: { user: { select: { id: true, firstName: true, lastName: true } } },
                },
              },
            },
            grant: true,
          },
        },
        milestones: { orderBy: { sequenceNo: 'asc' } },
        evidence: { orderBy: { createdAt: 'desc' } },
        wallets: true,
      },
    });
    if (!project) throw new NotFoundException('Project not found');
    return project;
  }

  async updateStatus(
    id: string,
    status: string,
    userId: string,
    data?: { startDate?: string; expectedEndDate?: string },
  ) {
    const project = await this.findOne(id);
    const updateData: any = { status, lastActivityAt: new Date() };
    if (data?.startDate) updateData.startDate = new Date(data.startDate);
    if (data?.expectedEndDate) updateData.expectedEndDate = new Date(data.expectedEndDate);
    if (status === 'COMPLETED') updateData.actualEndDate = new Date();

    const updated = await this.prisma.project.update({ where: { id }, data: updateData });

    await this.auditService.log({
      userId,
      action: AuditAction.UPDATE,
      entityType: 'Project',
      entityId: id,
      oldValues: { status: project.status },
      newValues: { status },
    });

    this.eventEmitter.emit('project.status.changed', { projectId: id, status, changedBy: userId });
    return updated;
  }

  async updateCompletion(id: string, completionPct: number, userId: string) {
    if (completionPct < 0 || completionPct > 100) {
      throw new BadRequestException('Completion percentage must be 0-100');
    }

    const updated = await this.prisma.project.update({
      where: { id },
      data: {
        completionPct,
        lastActivityAt: new Date(),
        status: completionPct === 100 ? 'COMPLETED' : 'IN_PROGRESS',
        actualEndDate: completionPct === 100 ? new Date() : undefined,
      },
    });

    await this.auditService.log({
      userId,
      action: AuditAction.UPDATE,
      entityType: 'Project',
      entityId: id,
      newValues: { completionPct },
    });

    return updated;
  }

  // ===================== MILESTONES =====================

  async createMilestone(projectId: string, dto: CreateMilestoneDto, userId: string) {
    const project = await this.findOne(projectId);

    // Check total budget allocation doesn't exceed project budget
    const existingTotal = await this.prisma.milestone.aggregate({
      where: { projectId },
      _sum: { budgetAllocation: true },
    });
    const usedBudget = Number(existingTotal._sum.budgetAllocation || 0);
    const projectBudget = Number(project.totalBudget);
    if (usedBudget + dto.budgetAllocation > projectBudget) {
      throw new BadRequestException(
        `Milestone budget would exceed project total. Remaining: ${projectBudget - usedBudget}`,
      );
    }

    const count = await this.prisma.milestone.count({ where: { projectId } });
    const milestone = await this.prisma.milestone.create({
      data: {
        projectId,
        title: dto.title,
        description: dto.description,
        sequenceNo: dto.sequenceNo ?? count + 1,
        budgetAllocation: dto.budgetAllocation,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,
        conditions: dto.conditions,
      },
    });

    await this.auditService.log({
      userId,
      action: AuditAction.CREATE,
      entityType: 'Milestone',
      entityId: milestone.id,
      newValues: { title: dto.title, projectId },
    });

    return milestone;
  }

  async getMilestones(projectId: string) {
    await this.findOne(projectId);
    return this.prisma.milestone.findMany({
      where: { projectId },
      include: { _count: { select: { evidence: true } } },
      orderBy: { sequenceNo: 'asc' },
    });
  }

  async updateMilestone(milestoneId: string, dto: UpdateMilestoneDto, userId: string) {
    const milestone = await this.prisma.milestone.findUnique({ where: { id: milestoneId } });
    if (!milestone) throw new NotFoundException('Milestone not found');

    const updated = await this.prisma.milestone.update({
      where: { id: milestoneId },
      data: {
        ...dto,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,
        completedAt: dto.status === 'COMPLETED' ? new Date() : undefined,
      },
    });

    // Update project completion based on milestones
    if (dto.completionPct !== undefined) {
      await this.recalculateProjectCompletion(milestone.projectId, userId);
    }

    await this.auditService.log({
      userId,
      action: AuditAction.UPDATE,
      entityType: 'Milestone',
      entityId: milestoneId,
      oldValues: milestone,
      newValues: dto,
    });

    this.eventEmitter.emit('milestone.updated', { milestoneId, projectId: milestone.projectId, dto });
    return updated;
  }

  async releaseMilestoneFunding(milestoneId: string, userId: string) {
    const milestone = await this.prisma.milestone.findUnique({
      where: { id: milestoneId },
      include: { project: { include: { wallets: true } } },
    });
    if (!milestone) throw new NotFoundException('Milestone not found');
    if (milestone.status !== 'COMPLETED') {
      throw new BadRequestException('Milestone must be completed before releasing funding');
    }
    if (milestone.fundingReleased) {
      throw new BadRequestException('Funding already released for this milestone');
    }

    const wallet = milestone.project.wallets[0];
    if (!wallet) throw new BadRequestException('No wallet found for this project');

    await this.prisma.$transaction([
      this.prisma.milestone.update({
        where: { id: milestoneId },
        data: { fundingReleased: true, fundingReleasedAt: new Date(), fundingReleasedBy: userId },
      }),
      this.prisma.wallet.update({
        where: { id: wallet.id },
        data: { balance: { increment: milestone.budgetAllocation } },
      }),
      this.prisma.transaction.create({
        data: {
          walletId: wallet.id,
          type: 'GRANT_DISBURSEMENT',
          status: 'COMPLETED',
          amount: milestone.budgetAllocation,
          balanceBefore: Number(wallet.balance),
          balanceAfter: Number(wallet.balance) + Number(milestone.budgetAllocation),
          description: `Milestone funding released: ${milestone.title}`,
          processedBy: userId,
          processedAt: new Date(),
        },
      }),
    ]);

    await this.auditService.log({
      userId,
      action: AuditAction.DISBURSE,
      entityType: 'Milestone',
      entityId: milestoneId,
      newValues: { fundingReleased: true, amount: milestone.budgetAllocation.toString() },
    });

    this.eventEmitter.emit('milestone.funding.released', { milestoneId, amount: milestone.budgetAllocation });
    return { message: 'Milestone funding released successfully' };
  }

  // ===================== EVIDENCE =====================

  async uploadEvidence(projectId: string, dto: UploadEvidenceDto, userId: string) {
    const project = await this.findOne(projectId);

    if (dto.milestoneId) {
      const milestone = await this.prisma.milestone.findFirst({
        where: { id: dto.milestoneId, projectId },
      });
      if (!milestone) throw new NotFoundException('Milestone not found in this project');
    }

    const evidence = await this.prisma.evidence.create({
      data: {
        projectId,
        milestoneId: dto.milestoneId,
        uploadedBy: userId,
        title: dto.title,
        description: dto.description,
        fileUrl: dto.fileUrl,
        fileType: dto.fileType,
        fileSize: dto.fileSize,
        mimeType: dto.mimeType,
        documentType: dto.documentType || 'EVIDENCE',
        latitude: dto.latitude,
        longitude: dto.longitude,
        address: dto.address,
        capturedAt: dto.capturedAt ? new Date(dto.capturedAt) : undefined,
      },
    });

    await this.auditService.log({
      userId,
      action: AuditAction.CREATE,
      entityType: 'Evidence',
      entityId: evidence.id,
      newValues: { projectId, title: dto.title, fileType: dto.fileType },
    });

    this.eventEmitter.emit('evidence.uploaded', { projectId, evidenceId: evidence.id, userId });
    return evidence;
  }

  async getEvidence(projectId: string, query: PaginationDto & { milestoneId?: string }) {
    await this.findOne(projectId);
    const where: any = { projectId };
    if (query.milestoneId) where.milestoneId = query.milestoneId;

    const [data, total] = await Promise.all([
      this.prisma.evidence.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: query.skip,
        take: query.limit,
      }),
      this.prisma.evidence.count({ where }),
    ]);

    return paginate(data, total, query);
  }

  async verifyEvidence(evidenceId: string, verifiedBy: string) {
    const evidence = await this.prisma.evidence.findUnique({ where: { id: evidenceId } });
    if (!evidence) throw new NotFoundException('Evidence not found');

    const updated = await this.prisma.evidence.update({
      where: { id: evidenceId },
      data: { isVerified: true, verifiedAt: new Date(), verifiedBy },
    });

    await this.auditService.log({
      userId: verifiedBy,
      action: AuditAction.VERIFY,
      entityType: 'Evidence',
      entityId: evidenceId,
    });

    return updated;
  }

  async getInactiveProjects(daysSinceActivity: number = 30) {
    const cutoff = new Date(Date.now() - daysSinceActivity * 24 * 60 * 60 * 1000);
    return this.prisma.project.findMany({
      where: {
        status: 'IN_PROGRESS',
        OR: [
          { lastActivityAt: { lt: cutoff } },
          { lastActivityAt: null, createdAt: { lt: cutoff } },
        ],
      },
      include: {
        application: {
          include: {
            group: { select: { id: true, name: true } },
            grant: { select: { id: true, title: true } },
          },
        },
      },
    });
  }

  private async recalculateProjectCompletion(projectId: string, userId: string) {
    const milestones = await this.prisma.milestone.findMany({
      where: { projectId, status: { not: 'CANCELLED' } },
      select: { completionPct: true },
    });

    if (milestones.length === 0) return;

    const avg = milestones.reduce((sum, m) => sum + m.completionPct, 0) / milestones.length;
    await this.prisma.project.update({
      where: { id: projectId },
      data: { completionPct: Math.round(avg), lastActivityAt: new Date() },
    });
  }
}
