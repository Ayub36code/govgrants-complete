// src/notifications/notifications.controller.ts
import {
  Controller, Get, Patch, Param, Query, UseGuards, Request,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { NotificationsService } from './notifications.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PaginationDto } from '../common/dto/pagination.dto';
import { NotificationsGateway } from './notifications.gateway';

@ApiTags('Notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({ path: 'notifications', version: '1' })
export class NotificationsController {
  constructor(
    private notificationsService: NotificationsService,
    private gateway: NotificationsGateway,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Get my notifications' })
  findAll(
    @Request() req: any,
    @Query() query: PaginationDto,
    @Query('unreadOnly') unreadOnly?: boolean,
  ) {
    return this.notificationsService.findUserNotifications(req.user.id, { ...query, unreadOnly });
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Get my unread notification count' })
  unreadCount(@Request() req: any) {
    return this.notificationsService.getUnreadCount(req.user.id);
  }

  @Get('ws-status')
  @ApiOperation({ summary: 'Check WebSocket online status' })
  wsStatus(@Request() req: any) {
    return {
      online: this.gateway.isUserOnline(req.user.id),
      totalOnline: this.gateway.getOnlineCount(),
    };
  }

  @Patch(':id/read')
  @ApiOperation({ summary: 'Mark a notification as read' })
  markRead(@Param('id') id: string, @Request() req: any) {
    return this.notificationsService.markRead(id, req.user.id);
  }

  @Patch('read-all')
  @ApiOperation({ summary: 'Mark all notifications as read' })
  markAllRead(@Request() req: any) {
    return this.notificationsService.markAllRead(req.user.id);
  }
}
