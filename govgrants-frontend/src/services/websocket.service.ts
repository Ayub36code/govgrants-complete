// src/services/websocket.service.ts
import { io, Socket } from 'socket.io-client';
import { useNotificationsStore } from '@/store/notifications.store';

const WS_URL = process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:3000';

class WebSocketService {
  private socket: Socket | null = null;

  connect(token: string) {
    if (this.socket?.connected) return;

    this.socket = io(`${WS_URL}/notifications`, {
      auth: { token },
      transports: ['websocket'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 2000,
    });

    this.socket.on('connect', () => {
      console.log('[WS] Connected to notifications gateway');
    });

    this.socket.on('disconnect', (reason) => {
      console.log('[WS] Disconnected:', reason);
    });

    this.socket.on('connect_error', (err) => {
      console.warn('[WS] Connection error:', err.message);
    });

    // ── Listen for real-time events ──
    this.socket.on('withdrawal.pending', (data) => {
      useNotificationsStore.getState().addNotification({
        id: crypto.randomUUID(), userId: '',
        title: '⚠️ Withdrawal Approval Required',
        body: `New withdrawal of ${data.amount} from group "${data.groupName}" needs your approval.`,
        type: 'WITHDRAWAL_APPROVAL_REQUIRED',
        channel: 'WEBSOCKET',
        status: 'DELIVERED',
        data, createdAt: new Date().toISOString(),
      });
    });

    this.socket.on('withdrawal.completed', (data) => {
      useNotificationsStore.getState().addNotification({
        id: crypto.randomUUID(), userId: '',
        title: '✅ Withdrawal Completed',
        body: 'A withdrawal has been successfully completed.',
        type: 'WITHDRAWAL_COMPLETED', channel: 'WEBSOCKET',
        status: 'DELIVERED', data, createdAt: new Date().toISOString(),
      });
    });

    this.socket.on('application.approved', (data) => {
      useNotificationsStore.getState().addNotification({
        id: crypto.randomUUID(), userId: '',
        title: '🎉 Application Approved!',
        body: 'Your grant application has been approved.',
        type: 'APPLICATION_APPROVED', channel: 'WEBSOCKET',
        status: 'DELIVERED', data, createdAt: new Date().toISOString(),
      });
    });

    this.socket.on('milestone.updated', (data) => {
      useNotificationsStore.getState().addNotification({
        id: crypto.randomUUID(), userId: '',
        title: '📋 Milestone Updated',
        body: 'A project milestone has been updated.',
        type: 'MILESTONE_UPDATED', channel: 'WEBSOCKET',
        status: 'DELIVERED', data, createdAt: new Date().toISOString(),
      });
    });
  }

  disconnect() {
    this.socket?.disconnect();
    this.socket = null;
  }

  isConnected(): boolean {
    return this.socket?.connected ?? false;
  }

  ping() {
    this.socket?.emit('ping');
  }
}

export const wsService = new WebSocketService();
