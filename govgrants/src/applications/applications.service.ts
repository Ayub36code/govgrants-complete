// src/applications/applications.service.ts
import {
  Injectable, NotFoundException, BadRequestException, ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { FinanceService } from '../finance/finance.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AuditAction } from '@prisma/client';
import { PaginationDto, paginate } from '../common/dto/pagination.dto';
import { CreateApplicationDto } from './dto/create-application.dto';

@Injectable()
export class ApplicationsService {
  constructor(
    private prisma: PrismaService,
    private auditService: AuditService,
    private financeService: FinanceService,
    private eventEmitter: EventEmitter2,
  ) {}

  async create(dto: CreateApplicationDto, userId: string) {
    // Validate grant is open
    const grant = await this.prisma.grant.findFirst({
      where: { id: dto.grantId, status: 'OPEN', deletedAt: null },
    });
    if (!grant) throw new NotFoundException('Grant not found or not open for applications');

    // Validate close date
    if (grant.closeDate && grant.closeDate < new Date()) {
      throw new BadRequestException('Grant application deadline has passed');
    }

    // Validate group is active and verified
    const group = await this.prisma.group.findFirst({
      where: { id: dto.groupId, status: 'ACTIVE', deletedAt: null },
      include: { members: true },
    });
    if (!group) throw new NotFoundException('Group not found or not active');

    // Ensure submitter is the group leader
    if (group.leaderId !== userId) {
      throw new ForbiddenException('Only the group leader can submit grant applications');
    }

    // Check grant amount limits
    if (grant.minimumAmount && dto.requestedAmount < Number(grant.minimumAmount)) {
      throw new BadRequestException(`Requested amount below minimum of ${grant.minimumAmount}`);
    }
    if (grant.maximumAmount && dto.requestedAmount > Number(grant.maximumAmount)) {
      throw new BadRequestException(`Requested amount exceeds maximum of ${grant.maximumAmount}`);
    }

    // Check for duplicate application
    const existingApp = await this.prisma.application.findFirst({
      where: {
        grantId: dto.grantId,
        groupId: dto.groupId,
        status: { not: 'WITHDRAWN' },
      },
    });
    if (existingApp) throw new BadRequestException('Group already has an application for this grant');

    const application = await this.prisma.application.create({
      data: {
        grantId: dto.grantId,
        groupId: dto.groupId,
        submittedBy: userId,
        proposalTitle: dto.proposalTitle,
        proposalSummary: dto.proposalSummary,
        requestedAmount: dto.requestedAmount,
        budgetBreakdown: dto.budgetBreakdown,
        expectedOutcomes: dto.expectedOutcomes,
        targetBeneficiaries: dto.targetBeneficiaries,
      },
      include: {
        grant: { select: { id: true, title: true } },
        group: { select: { id: true, name: true } },
        submitter: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    await this.auditService.log({
      userId,
      action: AuditAction.CREATE,
      entityType: 'Application',
      entityId: application.id,
      newValues: { grantId: dto.grantId, groupId: dto.groupId, amount: dto.requestedAmount },
    });

    this.eventEmitter.emit('application.created', { application });
    return application;
  }

  async submit(id: string, userId: string) {
    const app = await this.findOne(id);
    if (app.status !== 'DRAFT') throw new BadRequestException('Only draft applications can be submitted');
    if (app.submittedBy !== userId) throw new ForbiddenException('Only the applicant can submit');

    const updated = await this.prisma.application.update({
      where: { id },
      data: { status: 'SUBMITTED', submittedAt: new Date() },
    });

    await this.auditService.log({
      userId,
      action: AuditAction.SUBMIT,
      entityType: 'Application',
      entityId: id,
    });

    this.eventEmitter.emit('application.submitted', { application: updated });
    return updated;
  }

  async review(
    id: string,
    reviewData: { score: number; notes: string },
    reviewerId: string,
  ) {
    const app = await this.findOne(id);
    if (app.status !== 'SUBMITTED') throw new BadRequestException('Application is not under review');

    const updated = await this.prisma.application.update({
      where: { id },
      data: {
        status: 'UNDER_REVIEW',
        reviewScore: reviewData.score,
        reviewNotes: reviewData.notes,
        reviewedBy: reviewerId,
        reviewedAt: new Date(),
      },
    });

    await this.auditService.log({
      userId: reviewerId,
      action: AuditAction.UPDATE,
      entityType: 'Application',
      entityId: id,
      newValues: { status: 'UNDER_REVIEW', score: reviewData.score },
    });

    return updated;
  }

  async approve(id: string, approverId: string) {
    const app = await this.findOne(id);
    if (!['SUBMITTED', 'UNDER_REVIEW'].includes(app.status)) {
      throw new BadRequestException('Application cannot be approved in its current state');
    }

    const grant = await this.prisma.grant.findUnique({ where: { id: app.grantId } });
    const remaining = Number(grant!.totalBudget) - Number(grant!.allocatedBudget);
    if (Number(app.requestedAmount) > remaining) {
      throw new BadRequestException('Insufficient grant budget remaining');
    }

    // Approve and create wallet + project
    const [updated] = await this.prisma.$transaction([
      this.prisma.application.update({
        where: { id },
        data: { status: 'APPROVED', approvedBy: approverId, approvedAt: new Date() },
      }),
      this.prisma.grant.update({
        where: { id: app.grantId },
        data: { allocatedBudget: { increment: app.requestedAmount } },
      }),
    ]);

    // Auto-create wallet for group/grant
    const wallet = await this.prisma.wallet.create({
      data: { groupId: app.groupId },
    });

    // Auto-create project
    const project = await this.prisma.project.create({
      data: {
        applicationId: id,
        title: app.proposalTitle,
        totalBudget: app.requestedAmount,
        wallets: { connect: { id: wallet.id } },
      },
    });

    // Record approval history
    await this.prisma.applicationApprovalHistory.create({
      data: {
        applicationId: id,
        action: 'APPROVED',
        performedBy: approverId,
      },
    });

    await this.auditService.log({
      userId: approverId,
      action: AuditAction.APPROVE,
      entityType: 'Application',
      entityId: id,
      newValues: { status: 'APPROVED', walletId: wallet.id, projectId: project.id },
    });

    this.eventEmitter.emit('application.approved', { applicationId: id, groupId: app.groupId });
    return { application: updated, wallet, project };
  }

  async reject(id: string, reason: string, rejectorId: string) {
    const app = await this.findOne(id);
    if (!['SUBMITTED', 'UNDER_REVIEW'].includes(app.status)) {
      throw new BadRequestException('Application cannot be rejected in its current state');
    }

    const updated = await this.prisma.application.update({
      where: { id },
      data: {
        status: 'REJECTED',
        rejectedBy: rejectorId,
        rejectedAt: new Date(),
        rejectionReason: reason,
      },
    });

    await this.prisma.applicationApprovalHistory.create({
      data: { applicationId: id, action: 'REJECTED', performedBy: rejectorId, notes: reason },
    });

    await this.auditService.log({
      userId: rejectorId,
      action: AuditAction.REJECT,
      entityType: 'Application',
      entityId: id,
      newValues: { status: 'REJECTED', reason },
    });

    this.eventEmitter.emit('application.rejected', { applicationId: id, groupId: app.groupId, reason });
    return updated;
  }

  async findAll(
    query: PaginationDto & {
      grantId?: string;
      groupId?: string;
      status?: string;
    },
  ) {
    const where: any = {};
    if (query.grantId) where.grantId = query.grantId;
    if (query.groupId) where.groupId = query.groupId;
    if (query.status) where.status = query.status;

    const [data, total] = await Promise.all([
      this.prisma.application.findMany({
        where,
        include: {
          grant: { select: { id: true, title: true } },
          group: { select: { id: true, name: true } },
          submitter: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: query.skip,
        take: query.limit,
      }),
      this.prisma.application.count({ where }),
    ]);

    return paginate(data, total, query);
  }

  async findOne(id: string) {
    const app = await this.prisma.application.findUnique({
      where: { id },
      include: {
        grant: true,
        group: { include: { members: { include: { user: { select: { id: true, firstName: true, lastName: true } } } } } },
        submitter: { select: { id: true, firstName: true, lastName: true, email: true } },
        project: true,
        documents: true,
        approvalHistory: true,
      },
    });
    if (!app) throw new NotFoundException('Application not found');
    return app;
  }
}
