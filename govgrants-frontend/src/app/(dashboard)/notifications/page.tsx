// src/app/(dashboard)/notifications/page.tsx
'use client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { notificationsService } from '@/services/api.service';
import { Bell, CheckCheck, Mail, MessageSquare, Smartphone } from 'lucide-react';
import { formatRelative } from '@/lib/utils';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';

const channelIcon = (ch: string) => {
  if (ch === 'EMAIL') return <Mail className="w-3.5 h-3.5"/>;
  if (ch === 'SMS') return <Smartphone className="w-3.5 h-3.5"/>;
  return <Bell className="w-3.5 h-3.5"/>;
};

const typeEmoji = (type: string) => {
  if (type.includes('WITHDRAWAL')) return '💸';
  if (type.includes('APPROVED')) return '✅';
  if (type.includes('REJECTED')) return '❌';
  if (type.includes('FRAUD')) return '🚨';
  if (type.includes('MILESTONE')) return '📋';
  if (type.includes('TOKEN')) return '🔐';
  return '🔔';
};

export default function NotificationsPage() {
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['notifications-page'],
    queryFn: () => notificationsService.list({ limit: 50 }),
  });

  const markAllMutation = useMutation({
    mutationFn: notificationsService.markAllRead,
    onSuccess: () => { toast.success('All notifications marked as read'); qc.invalidateQueries({ queryKey: ['notifications-page'] }); },
  });

  const markOneMutation = useMutation({
    mutationFn: (id: string) => notificationsService.markRead(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications-page'] }),
  });

  const notifications = data?.data ?? [];
  const unread = notifications.filter((n: any) => !n.readAt).length;

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Notifications</h1>
          <p className="text-sm text-gray-500">{unread} unread</p>
        </div>
        {unread > 0 && (
          <button onClick={() => markAllMutation.mutate()}
            className="flex items-center gap-2 px-3 py-1.5 border border-gray-300 dark:border-gray-700 rounded-lg text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800">
            <CheckCheck className="w-4 h-4"/> Mark all read
          </button>
        )}
      </div>

      <div className="space-y-2">
        {isLoading ? Array.from({length:8}).map((_,i)=>(
          <div key={i} className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-4 animate-pulse">
            <div className="flex gap-3">
              <div className="w-9 h-9 bg-gray-200 dark:bg-gray-700 rounded-full flex-shrink-0"/>
              <div className="flex-1 space-y-2">
                <div className="h-3.5 bg-gray-200 dark:bg-gray-700 rounded w-1/3"/>
                <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-2/3"/>
              </div>
            </div>
          </div>
        )) : notifications.map((n: any) => (
          <motion.div key={n.id} initial={{opacity:0,y:4}} animate={{opacity:1,y:0}}
            onClick={() => !n.readAt && markOneMutation.mutate(n.id)}
            className={`bg-white dark:bg-gray-900 rounded-xl border p-4 cursor-pointer transition-all hover:shadow-sm ${!n.readAt?'border-blue-200 dark:border-blue-800 bg-blue-50/30 dark:bg-blue-950/10':'border-gray-200 dark:border-gray-800'}`}>
            <div className="flex gap-3">
              <div className="flex-shrink-0 w-9 h-9 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-base">
                {typeEmoji(n.type)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <p className={`text-sm font-medium ${!n.readAt?'text-gray-900 dark:text-white':'text-gray-700 dark:text-gray-300'}`}>{n.title}</p>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <span className="text-gray-400">{channelIcon(n.channel)}</span>
                    {!n.readAt && <div className="w-2 h-2 rounded-full bg-blue-500"/>}
                  </div>
                </div>
                <p className="text-xs text-gray-500 mt-0.5">{n.body}</p>
                <p className="text-xs text-gray-400 mt-1.5">{formatRelative(n.createdAt)}</p>
              </div>
            </div>
          </motion.div>
        ))}
        {!isLoading && notifications.length === 0 && (
          <div className="py-16 text-center text-gray-400 bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800">
            <Bell className="w-10 h-10 mx-auto mb-3 opacity-40"/>
            <p className="font-medium">No notifications yet</p>
          </div>
        )}
      </div>
    </div>
  );
}
