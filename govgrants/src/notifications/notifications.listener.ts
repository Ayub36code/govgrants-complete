// src/notifications/notifications.listener.ts
import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { NotificationsService } from './notifications.service';
import { NotificationsGateway } from './notifications.gateway';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class NotificationsListener {
  private readonly logger = new Logger(NotificationsListener.name);

  constructor(
    private notificationsService: NotificationsService,
    private gateway: NotificationsGateway,
    private prisma: PrismaService,
  ) {}

  // ---- WITHDRAWAL EVENTS ----

  @OnEvent('withdrawal.created')
  async handleWithdrawalCreated(payload: { withdrawal: any; groupId: string }) {
    const { withdrawal, groupId } = payload;

    const group = await this.prisma.group.findUnique({
      where: { id: groupId },
      include: { members: { include: { user: true } } },
    });
    if (!group) return;

    const memberIds = group.members.map((m) => m.userId);

    await this.notificationsService.sendBulk(memberIds, {
      title: '⚠️ Withdrawal Approval Required',
      body: `A withdrawal of ${withdrawal.amount.toLocaleString()} has been initiated for your group "${group.name}". Your approval is required within 72 hours.`,
      type: 'WITHDRAWAL_APPROVAL_REQUIRED',
      channel: 'IN_APP',
      data: { withdrawalId: withdrawal.id, amount: withdrawal.amount },
    });

    // Real-time WebSocket push
    memberIds.forEach((userId) => {
      this.gateway.sendToUser(userId, 'withdrawal.pending', {
        withdrawalId: withdrawal.id,
        amount: withdrawal.amount,
        groupName: group.name,
      });
    });
  }

  @OnEvent('withdrawal.approval.token')
  async handleApprovalToken(payload: { member: any; rawToken: string; withdrawal: any }) {
    const { member, rawToken, withdrawal } = payload;

    await this.notificationsService.send({
      userId: member.id,
      title: '🔐 Your Withdrawal Approval Token',
      body: `Your unique approval token for withdrawal of ${withdrawal.amount}: ${rawToken}\n\nThis token is single-use and expires in 72 hours. Do NOT share it.`,
      type: 'WITHDRAWAL_TOKEN',
      channel: 'EMAIL',
      email: member.email,
      data: { withdrawalId: withdrawal.id },
    });
  }

  @OnEvent('withdrawal.completed')
  async handleWithdrawalCompleted(payload: { withdrawalId: string }) {
    const withdrawal = await this.prisma.withdrawalRequest.findUnique({
      where: { id: payload.withdrawalId },
      include: { wallet: { include: { group: { include: { members: true } } } } },
    });
    if (!withdrawal) return;

    const memberIds = withdrawal.wallet.group?.members.map((m) => m.userId) ?? [];
    await this.notificationsService.sendBulk(memberIds, {
      title: '✅ Withdrawal Completed',
      body: `Withdrawal of ${withdrawal.amount} for purpose: "${withdrawal.purpose}" has been completed successfully.`,
      type: 'WITHDRAWAL_COMPLETED',
      channel: 'IN_APP',
      data: { withdrawalId: withdrawal.id },
    });

    memberIds.forEach((userId) => {
      this.gateway.sendToUser(userId, 'withdrawal.completed', {
        withdrawalId: withdrawal.id,
      });
    });
  }

  @OnEvent('withdrawal.rejected')
  async handleWithdrawalRejected(payload: { withdrawal: any; rejectedBy: string; reason: string }) {
    const { withdrawal, reason } = payload;
    const wallet = await this.prisma.wallet.findUnique({
      where: { id: withdrawal.walletId },
      include: { group: { include: { members: true } } },
    });
    if (!wallet) return;

    const memberIds = wallet.group?.members.map((m) => m.userId) ?? [];
    await this.notificationsService.sendBulk(memberIds, {
      title: '❌ Withdrawal Rejected',
      body: `A withdrawal of ${withdrawal.amount} has been rejected. Reason: ${reason}`,
      type: 'WITHDRAWAL_REJECTED',
      channel: 'IN_APP',
      data: { withdrawalId: withdrawal.id, reason },
    });
  }

  @OnEvent('withdrawal.blocked')
  async handleWithdrawalBlocked(payload: { withdrawalId: string; reasons: string[] }) {
    this.logger.warn(`Withdrawal ${payload.withdrawalId} blocked: ${payload.reasons.join('; ')}`);
    // Notify admins
    const admins = await this.prisma.userRole.findMany({
      where: { role: { name: { in: ['SUPER_ADMIN', 'FINANCIAL_OFFICER'] } } },
      include: { user: true },
    });
    const adminIds = admins.map((a) => a.userId);
    await this.notificationsService.sendBulk(adminIds, {
      title: '🚨 Withdrawal Blocked - Action Required',
      body: `Withdrawal ${payload.withdrawalId} was blocked. Reasons: ${payload.reasons.join('; ')}`,
      type: 'WITHDRAWAL_BLOCKED',
      channel: 'IN_APP',
      data: payload,
    });
  }

  // ---- APPLICATION EVENTS ----

  @OnEvent('application.approved')
  async handleApplicationApproved(payload: { applicationId: string; groupId: string }) {
    const group = await this.prisma.group.findUnique({
      where: { id: payload.groupId },
      include: { members: true },
    });
    if (!group) return;

    const memberIds = group.members.map((m) => m.userId);
    await this.notificationsService.sendBulk(memberIds, {
      title: '🎉 Grant Application Approved!',
      body: `Congratulations! Your grant application has been approved. A project and wallet have been created for your group.`,
      type: 'APPLICATION_APPROVED',
      channel: 'IN_APP',
      data: { applicationId: payload.applicationId, groupId: payload.groupId },
    });

    memberIds.forEach((userId) => {
      this.gateway.sendToUser(userId, 'application.approved', payload);
    });
  }

  @OnEvent('application.rejected')
  async handleApplicationRejected(payload: { applicationId: string; groupId: string; reason: string }) {
    const group = await this.prisma.group.findUnique({
      where: { id: payload.groupId },
      include: { members: true, leader: true },
    });
    if (!group || !group.leader) return;

    await this.notificationsService.send({
      userId: group.leader.id,
      title: '❌ Grant Application Rejected',
      body: `Your application has been rejected. Reason: ${payload.reason}`,
      type: 'APPLICATION_REJECTED',
      channel: 'EMAIL',
      email: group.leader.email,
      data: payload,
    });
  }

  // ---- PROJECT / MILESTONE EVENTS ----

  @OnEvent('milestone.updated')
  async handleMilestoneUpdated(payload: { milestoneId: string; projectId: string }) {
    this.gateway.broadcast('milestone.updated', payload);
  }

  @OnEvent('milestone.funding.released')
  async handleFundingReleased(payload: { milestoneId: string; amount: any }) {
    this.logger.log(`Milestone ${payload.milestoneId} funding released: ${payload.amount}`);
  }

  // ---- FRAUD EVENTS ----

  @OnEvent('fraud.flag.raised')
  async handleFraudFlag(payload: { entityId: string; entityType: string; riskLevel: string }) {
    this.logger.warn(`Fraud flag raised: ${payload.entityType} ${payload.entityId} - ${payload.riskLevel}`);
    const admins = await this.prisma.userRole.findMany({
      where: { role: { name: { in: ['SUPER_ADMIN', 'GOVERNMENT_ADMIN'] } } },
    });
    await this.notificationsService.sendBulk(admins.map((a) => a.userId), {
      title: `🚨 Fraud Alert - ${payload.riskLevel} Risk`,
      body: `A ${payload.riskLevel} fraud risk has been detected for ${payload.entityType} ${payload.entityId}`,
      type: 'FRAUD_ALERT',
      channel: 'IN_APP',
      data: payload,
    });
  }
}
