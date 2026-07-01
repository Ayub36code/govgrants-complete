// src/components/dashboard/notifications-dropdown.tsx
'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { Bell, CheckCheck, X } from 'lucide-react';
import { notificationsService } from '@/services/api.service';
import { useNotificationsStore } from '@/store/notifications.store';
import { formatRelative } from '@/lib/utils';

export function NotificationsDropdown() {
  const [open, setOpen] = useState(false);
  const qc = useQueryClient();
  const { unreadCount, notifications: wsNotifications } = useNotificationsStore();

  const { data } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationsService.list({ limit: 20 }),
    refetchInterval: 30000,
  });

  const { data: countData } = useQuery({
    queryKey: ['notifications-count'],
    queryFn: notificationsService.unreadCount,
    refetchInterval: 15000,
  });

  const markAllMutation = useMutation({
    mutationFn: notificationsService.markAllRead,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notifications'] });
      qc.invalidateQueries({ queryKey: ['notifications-count'] });
      useNotificationsStore.getState().markAllRead();
    },
  });

  const total = (countData?.count ?? 0) + unreadCount;
  const allNotifications = [...wsNotifications, ...(data?.data ?? [])].slice(0, 30);

  const typeIcon = (type: string) => {
    if (type.includes('WITHDRAWAL')) return '💸';
    if (type.includes('APPROVED')) return '✅';
    if (type.includes('REJECTED')) return '❌';
    if (type.includes('FRAUD')) return '🚨';
    if (type.includes('MILESTONE')) return '📋';
    return '🔔';
  };

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="relative p-2 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"
      >
        <Bell className="w-5 h-5" />
        {total > 0 && (
          <span className="absolute top-1 right-1 min-w-[18px] h-[18px] rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center px-1">
            {total > 99 ? '99+' : total}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <>
            <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              className="absolute right-0 top-full mt-2 w-96 z-40 bg-white dark:bg-gray-900 rounded-xl shadow-xl border border-gray-200 dark:border-gray-800 overflow-hidden"
            >
              <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-gray-800">
                <h3 className="font-semibold text-gray-900 dark:text-white text-sm">Notifications</h3>
                <div className="flex items-center gap-2">
                  {total > 0 && (
                    <button
                      onClick={() => markAllMutation.mutate()}
                      className="text-xs text-gov-600 hover:underline flex items-center gap-1"
                    >
                      <CheckCheck className="w-3 h-3" /> Mark all read
                    </button>
                  )}
                  <button onClick={() => setOpen(false)} className="p-1 rounded text-gray-400 hover:text-gray-600">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="max-h-96 overflow-y-auto">
                {allNotifications.length === 0 ? (
                  <div className="py-10 text-center text-gray-400 text-sm">
                    <Bell className="w-8 h-8 mx-auto mb-2 opacity-40" />
                    No notifications yet
                  </div>
                ) : (
                  allNotifications.map((n) => (
                    <div
                      key={n.id}
                      className={`flex gap-3 px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-800 border-b border-gray-100 dark:border-gray-800 last:border-0 cursor-pointer ${!n.readAt ? 'bg-blue-50/50 dark:bg-blue-950/20' : ''}`}
                    >
                      <span className="text-lg flex-shrink-0 mt-0.5">{typeIcon(n.type)}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 dark:text-white">{n.title}</p>
                        <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{n.body}</p>
                        <p className="text-xs text-gray-400 mt-1">{formatRelative(n.createdAt)}</p>
                      </div>
                      {!n.readAt && (
                        <div className="w-2 h-2 rounded-full bg-blue-500 mt-1.5 flex-shrink-0" />
                      )}
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
