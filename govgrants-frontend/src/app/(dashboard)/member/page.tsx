// src/app/(dashboard)/member/page.tsx
'use client';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '@/store/auth.store';
import { groupsService, financeService, withdrawalsService } from '@/services/api.service';
import { StatCard } from '@/components/ui/stat-card';
import { StatusBadge } from '@/components/ui/badge';
import { ProgressBar } from '@/components/ui/badge';
import { formatCurrency, formatRelative, formatDate } from '@/lib/utils';
import { Wallet, Users, ArrowDownCircle, Clock } from 'lucide-react';
import Link from 'next/link';
import { motion } from 'framer-motion';

export default function MemberDashboard() {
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

  const { data: myApprovals } = useQuery({
    queryKey: ['withdrawals', 'my-approvals'],
    queryFn: withdrawalsService.myApprovals,
  });

  const totalBalance = wallets?.reduce((s: number, w: any) => s + Number(w.balance), 0) ?? 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          Welcome, {user?.firstName}
        </h1>
        <p className="text-gray-500 text-sm mt-1">
          Member of: <span className="font-medium text-gray-700 dark:text-gray-300">{group?.name ?? '—'}</span>
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Group Balance" value={formatCurrency(totalBalance)} icon={Wallet} color="green" />
        <StatCard label="Group Members" value={group?.members?.length ?? 0} icon={Users} color="blue" />
        <StatCard label="Pending Approvals" value={myApprovals?.length ?? 0} icon={ArrowDownCircle} color="orange" />
        <StatCard label="Group Status" value={group?.status ?? '—'} icon={Clock} color="purple" />
      </div>

      {/* Pending withdrawal approvals - CRITICAL UI */}
      {(myApprovals?.length ?? 0) > 0 && (
        <div className="bg-orange-50 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-800 rounded-xl p-5">
          <h2 className="font-semibold text-orange-800 dark:text-orange-400 mb-4 flex items-center gap-2">
            <ArrowDownCircle className="w-5 h-5" />
            ⚠️ You have {myApprovals.length} pending withdrawal approval{myApprovals.length !== 1 ? 's' : ''}
          </h2>
          <div className="space-y-3">
            {myApprovals.map((a: any) => (
              <motion.div
                key={a.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                className="bg-white dark:bg-gray-900 rounded-lg p-4 border border-orange-200 dark:border-orange-800"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">
                      Withdrawal of {formatCurrency(a.withdrawal.amount)}
                    </p>
                    <p className="text-sm text-gray-500 mt-0.5">{a.withdrawal.purpose}</p>
                    <p className="text-xs text-red-500 mt-1">
                      Token expires: {formatDate(a.tokenExpiresAt)}
                    </p>
                  </div>
                  <Link
                    href="/withdrawals"
                    className="px-4 py-1.5 bg-gov-700 text-white text-sm font-medium rounded-lg hover:bg-gov-800 transition-colors"
                  >
                    Review
                  </Link>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* Group wallet summary */}
      {wallets && wallets.length > 0 && (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-900 dark:text-white">Group Wallets</h2>
            <Link href="/finance" className="text-sm text-gov-600 hover:underline">View ledger</Link>
          </div>
          <div className="space-y-3">
            {wallets.map((w: any) => (
              <div key={w.id} className="flex items-center justify-between p-3 rounded-lg bg-gray-50 dark:bg-gray-800">
                <div>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">
                    {w.project?.title ?? 'Group Wallet'}
                  </p>
                  <p className="text-xs text-gray-500">
                    Received: {formatCurrency(w.totalReceived)} · Withdrawn: {formatCurrency(w.totalWithdrawn)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-green-600">{formatCurrency(w.balance)}</p>
                  <p className="text-xs text-gray-400">available</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Group performance */}
      {group && (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
          <h2 className="font-semibold text-gray-900 dark:text-white mb-4">Group Performance</h2>
          <div className="space-y-3">
            {[
              { label: 'Accountability', value: group.accountabilityScore },
              { label: 'Transparency', value: group.transparencyScore },
              { label: 'Participation', value: group.participationScore },
              { label: 'Project Completion', value: group.completionRate },
            ].map(({ label, value }) => (
              <div key={label}>
                <div className="flex justify-between text-xs text-gray-500 mb-1">
                  <span>{label}</span><span>{value.toFixed(0)}%</span>
                </div>
                <ProgressBar value={value} showLabel={false} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
