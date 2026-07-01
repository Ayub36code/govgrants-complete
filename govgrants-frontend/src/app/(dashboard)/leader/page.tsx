// src/app/(dashboard)/leader/page.tsx
'use client';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '@/store/auth.store';
import { groupsService, financeService, withdrawalsService, applicationsService } from '@/services/api.service';
import { StatCard } from '@/components/ui/stat-card';
import { StatusBadge } from '@/components/ui/badge';
import { ProgressBar } from '@/components/ui/badge';
import { formatCurrency, formatRelative } from '@/lib/utils';
import { Wallet, Users, ClipboardList, ArrowDownCircle, TrendingUp, Plus } from 'lucide-react';
import Link from 'next/link';

export default function LeaderDashboard() {
  const { user } = useAuthStore();
  const groupId = user?.groupMembership?.group?.id;

  const { data: group } = useQuery({
    queryKey: ['group', groupId],
    queryFn: () => groupsService.get(groupId!),
    enabled: !!groupId,
  });

  const { data: wallets } = useQuery({
    queryKey: ['wallets', groupId],
    queryFn: () => financeService.groupWallets(groupId!),
    enabled: !!groupId,
  });

  const { data: withdrawals } = useQuery({
    queryKey: ['withdrawals', groupId],
    queryFn: () => withdrawalsService.list({ groupId, limit: 5 }),
    enabled: !!groupId,
  });

  const { data: apps } = useQuery({
    queryKey: ['applications', groupId],
    queryFn: () => applicationsService.list({ groupId, limit: 5 }),
    enabled: !!groupId,
  });

  const totalBalance = wallets?.reduce((s: number, w: any) => s + Number(w.balance), 0) ?? 0;
  const memberCount = group?.members?.length ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{group?.name ?? 'My Group'}</h1>
          <p className="text-gray-500 text-sm mt-1">{group?.category?.name}</p>
        </div>
        <StatusBadge status={group?.status ?? 'PENDING'} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Wallet Balance" value={formatCurrency(totalBalance)} icon={Wallet} color="green" />
        <StatCard label="Members" value={memberCount} icon={Users} color="blue" />
        <StatCard label="Applications" value={apps?.meta?.total ?? 0} icon={ClipboardList} color="purple" />
        <StatCard label="Withdrawals" value={withdrawals?.meta?.total ?? 0} icon={ArrowDownCircle} color="orange" />
      </div>

      {/* Group performance scores */}
      {group && (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
          <h2 className="font-semibold text-gray-900 dark:text-white mb-4">Group Performance Scores</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { label: 'Accountability Score', value: group.accountabilityScore },
              { label: 'Transparency Score', value: group.transparencyScore },
              { label: 'Participation Score', value: group.participationScore },
              { label: 'Completion Rate', value: group.completionRate },
            ].map(({ label, value }) => (
              <div key={label}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-600 dark:text-gray-400">{label}</span>
                </div>
                <ProgressBar value={value} />
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent withdrawals */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-900 dark:text-white">Recent Withdrawals</h2>
            <Link href="/withdrawals" className="text-sm text-gov-600 hover:underline">View all</Link>
          </div>
          <div className="space-y-3">
            {withdrawals?.data?.map((w: any) => (
              <div key={w.id} className="flex items-center justify-between p-3 rounded-lg bg-gray-50 dark:bg-gray-800">
                <div>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">{formatCurrency(w.amount)}</p>
                  <p className="text-xs text-gray-500">{w.purpose} · {formatRelative(w.createdAt)}</p>
                </div>
                <div className="text-right">
                  <StatusBadge status={w.status} />
                  <p className="text-xs text-gray-400 mt-1">{w.approvedCount}/{w.totalMembers} approved</p>
                </div>
              </div>
            ))}
            {!withdrawals?.data?.length && <p className="text-sm text-gray-400 text-center py-4">No withdrawals yet</p>}
          </div>
        </div>

        {/* Recent applications */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-900 dark:text-white">Grant Applications</h2>
            <Link href="/grants" className="text-sm text-gov-600 hover:underline">Apply</Link>
          </div>
          <div className="space-y-3">
            {apps?.data?.map((a: any) => (
              <div key={a.id} className="flex items-center justify-between p-3 rounded-lg bg-gray-50 dark:bg-gray-800">
                <div>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">{a.proposalTitle}</p>
                  <p className="text-xs text-gray-500">{formatCurrency(a.requestedAmount)} · {formatRelative(a.createdAt)}</p>
                </div>
                <StatusBadge status={a.status} />
              </div>
            ))}
            {!apps?.data?.length && <p className="text-sm text-gray-400 text-center py-4">No applications yet</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
