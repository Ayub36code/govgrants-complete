// src/notifications/notifications.service.ts
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ConfigService } from '@nestjs/config';
import { NotificationChannel, NotificationStatus } from '@prisma/client';
import * as nodemailer from 'nodemailer';
import { PaginationDto, paginate } from '../common/dto/pagination.dto';

export interface SendNotificationDto {
  userId: string;
  title: string;
  body: string;
  type: string;
  channel: NotificationChannel;
  data?: any;
  email?: string;
  phone?: string;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private transporter: nodemailer.Transporter | null = null;

  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
  ) {
    const smtpHost = this.config.get('SMTP_HOST');
    if (smtpHost) {
      this.transporter = nodemailer.createTransport({
        host: smtpHost,
        port: this.config.get<number>('SMTP_PORT', 587),
        auth: {
          user: this.config.get('SMTP_USER'),
          pass: this.config.get('SMTP_PASS'),
        },
      });
    }
  }

  async send(dto: SendNotificationDto): Promise<void> {
    // Persist to DB
    const notification = await this.prisma.notification.create({
      data: {
        userId: dto.userId,
        title: dto.title,
        body: dto.body,
        type: dto.type,
        channel: dto.channel,
        data: dto.data,
        status: NotificationStatus.PENDING,
      },
    });

    try {
      if (dto.channel === NotificationChannel.EMAIL && dto.email) {
        await this.sendEmail(dto.email, dto.title, dto.body);
      } else if (dto.channel === NotificationChannel.SMS && dto.phone) {
        await this.sendSMS(dto.phone, dto.body);
      }

      await this.prisma.notification.update({
        where: { id: notification.id },
        data: { status: NotificationStatus.SENT, sentAt: new Date() },
      });
    } catch (error) {
      this.logger.error(`Failed to send ${dto.channel} notification: ${error.message}`);
      await this.prisma.notification.update({
        where: { id: notification.id },
        data: { status: NotificationStatus.FAILED, failReason: error.message },
      });
    }
  }

  async sendBulk(userIds: string[], partial: Omit<SendNotificationDto, 'userId'>) {
    const users = await this.prisma.user.findMany({
      where: { id: { in: userIds }, status: 'ACTIVE' },
      select: { id: true, email: true, phone: true },
    });

    await Promise.allSettled(
      users.map((user) =>
        this.send({
          ...partial,
          userId: user.id,
          email: user.email,
          phone: user.phone ?? undefined,
        }),
      ),
    );
  }

  async findUserNotifications(userId: string, query: PaginationDto & { unreadOnly?: boolean }) {
    const where: any = { userId };
    if (query.unreadOnly) where.readAt = null;

    const [data, total] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: query.skip,
        take: query.limit,
      }),
      this.prisma.notification.count({ where }),
    ]);

    return paginate(data, total, query);
  }

  async markRead(notificationId: string, userId: string) {
    const n = await this.prisma.notification.findFirst({
      where: { id: notificationId, userId },
    });
    if (!n) throw new NotFoundException('Notification not found');

    return this.prisma.notification.update({
      where: { id: notificationId },
      data: { readAt: new Date(), status: NotificationStatus.READ },
    });
  }

  async markAllRead(userId: string) {
    return this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date(), status: NotificationStatus.READ },
    });
  }

  async getUnreadCount(userId: string) {
    const count = await this.prisma.notification.count({
      where: { userId, readAt: null },
    });
    return { count };
  }

  private async sendEmail(to: string, subject: string, body: string) {
    if (!this.transporter) {
      this.logger.warn('SMTP not configured — skipping email');
      return;
    }
    await this.transporter.sendMail({
      from: `"GovGrants System" <${this.config.get('SMTP_USER')}>`,
      to,
      subject,
      html: this.buildEmailTemplate(subject, body),
    });
    this.logger.log(`Email sent to ${to}`);
  }

  private async sendSMS(phone: string, message: string) {
    // Stub — integrate your SMS provider (Africa's Talking, Twilio, etc.)
    const apiKey = this.config.get('SMS_API_KEY');
    if (!apiKey) {
      this.logger.warn('SMS API key not configured — skipping SMS');
      return;
    }
    this.logger.log(`[SMS STUB] To: ${phone} | Message: ${message}`);
    // TODO: implement actual SMS sending via provider SDK
  }

  private buildEmailTemplate(title: string, body: string): string {
    return `
      <!DOCTYPE html>
      <html>
      <head><meta charset="utf-8"><title>${title}</title></head>
      <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: #1a56db; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
          <h2 style="margin:0;">🏛️ Government Grants System</h2>
        </div>
        <div style="background: #f9fafb; padding: 24px; border-radius: 0 0 8px 8px; border: 1px solid #e5e7eb;">
          <h3 style="color: #111827;">${title}</h3>
          <p style="color: #374151; line-height: 1.6;">${body}</p>
          <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;">
          <p style="color: #6b7280; font-size: 12px;">
            This is an automated message from the Government Grants Monitoring System.
            Do not reply to this email.
          </p>
        </div>
      </body>
      </html>
    `;
  }
}
