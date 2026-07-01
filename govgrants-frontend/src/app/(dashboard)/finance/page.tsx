// src/app/(dashboard)/finance/page.tsx
'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { financeService } from '@/services/api.service';
import { useAuthStore } from '@/store/auth.store';
import { StatCard } from '@/components/ui/stat-card';
import { StatusBadge } from '@/components/ui/badge';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import { Wallet, TrendingUp, TrendingDown, BarChart3 } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

export default function FinancePage() {
  const { user } = useAuthStore();
  const groupId = user?.groupMembership?.group?.id;

  const { data: summary } = useQuery({ queryKey: ['finance-summary'], queryFn: financeService.summary });
  const { data: wallets } = useQuery({
    queryKey: ['wallets', groupId],
    queryFn: () => financeService.groupWallets(groupId!),
    enabled: !!groupId,
  });
  const [selectedWallet, setSelectedWallet] = useState<string>('');
  const { data: transactions } = useQuery({
    queryKey: ['transactions', selectedWallet],
    queryFn: () => financeService.getTransactions(selectedWallet, { limit: 30 }),
    enabled: !!selectedWallet,
  });

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-gray-900 dark:text-white">Financial Overview</h1>

      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Total Disbursed" value={formatCurrency(summary.totalDisbursed ?? 0)} icon={Wallet} color="green" />
          <StatCard label="Total Withdrawn" value={formatCurrency(summary.totalWithdrawn ?? 0)} icon={TrendingDown} color="orange" />
          <StatCard label="Active Wallets" value={summary.activeWallets ?? 0} icon={BarChart3} color="blue" />
          <StatCard label="Transactions" value={summary.transactionCount ?? 0} icon={TrendingUp} color="purple" />
        </div>
      )}

      {/* Transaction type chart */}
      {summary?.breakdownByType && (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
          <h2 className="font-semibold text-gray-900 dark:text-white mb-4">Transactions by Type</h2>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={summary.breakdownByType.map((d: any) => ({ name: d.type.replace(/_/g, ' '), count: d._count, amount: Number(d._sum?.amount ?? 0) }))}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: any) => formatCurrency(v)} />
              <Bar dataKey="amount" fill="#6272f3" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Group wallets */}
      {wallets && wallets.length > 0 && (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
          <h2 className="font-semibold text-gray-900 dark:text-white mb-4">Group Wallets</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
            {wallets.map((w: any) => (
              <button key={w.id} onClick={() => setSelectedWallet(w.id)}
                className={`p-4 rounded-lg border text-left transition-all ${selectedWallet === w.id ? 'border-gov-500 bg-gov-50 dark:bg-gov-950/20' : 'border-gray-200 dark:border-gray-700 hover:border-gray-300'}`}>
                <p className="text-sm font-medium text-gray-900 dark:text-white">{w.project?.title ?? 'General Wallet'}</p>
                <p className="text-xl font-bold text-green-600 mt-1">{formatCurrency(w.balance)}</p>
                <p className="text-xs text-gray-500 mt-1">Frozen: {formatCurrency(w.frozenBalance)}</p>
              </button>
            ))}
          </div>

          {/* Transactions */}
          {selectedWallet && transactions && (
            <div>
              <h3 className="font-medium text-gray-900 dark:text-white mb-3 text-sm">Transaction History</h3>
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {transactions.data?.map((t: any) => (
                  <div key={t.id} className="flex items-center justify-between py-2.5 px-3 rounded-lg bg-gray-50 dark:bg-gray-800">
                    <div>
                      <p className="text-sm font-medium text-gray-900 dark:text-white">{t.description ?? t.type.replace(/_/g, ' ')}</p>
                      <p className="text-xs text-gray-500">{formatDateTime(t.createdAt)} · {t.reference}</p>
                    </div>
                    <div className="text-right">
                      <p className={`text-sm font-bold ${t.type === 'GRANT_DISBURSEMENT' ? 'text-green-600' : 'text-red-500'}`}>
                        {t.type === 'GRANT_DISBURSEMENT' ? '+' : '-'}{formatCurrency(t.amount)}
                      </p>
                      <StatusBadge status={t.status} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
