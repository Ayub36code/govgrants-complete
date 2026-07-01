// src/app/(dashboard)/admin/page.tsx
'use client';
import { useQuery } from '@tanstack/react-query';
import { analyticsService, fraudService } from '@/services/api.service';
import { StatCard } from '@/components/ui/stat-card';
import { CardSkeleton } from '@/components/ui/badge';
import { RiskBadge, StatusBadge } from '@/components/ui/badge';
import { SystemCharts } from '@/components/charts/system-charts';
import { formatCurrency, formatRelative } from '@/lib/utils';
import { Users, Building2, Award, FolderKanban, Wallet, AlertTriangle, TrendingUp, ShieldAlert } from 'lucide-react';
import Link from 'next/link';

export default function AdminDashboard() {
  const { data: dashboard, isLoading } = useQuery({
    queryKey: ['analytics', 'dashboard'],
    queryFn: analyticsService.dashboard,
  });
  const { data: fraud } = useQuery({
    queryKey: ['fraud', 'flags'],
    queryFn: () => fraudService.flags({ isActive: true }),
  });

  const ov = dashboard?.overview;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">System Dashboard</h1>
        <p className="text-gray-500 text-sm mt-1">Government Grants Monitoring Overview</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {isLoading ? (
          Array.from({ length: 8 }).map((_, i) => <CardSkeleton key={i} />)
        ) : (
          <>
            <StatCard label="Total Users" value={ov?.totalUsers ?? 0} icon={Users} color="blue" />
            <StatCard label="Active Groups" value={ov?.totalGroups ?? 0} icon={Building2} color="green" />
            <StatCard label="Grant Programs" value={ov?.totalGrants ?? 0} icon={Award} color="purple" />
            <StatCard label="Applications" value={ov?.totalApplications ?? 0} icon={FolderKanban} color="orange" />
            <StatCard label="Total Disbursed" value={formatCurrency(ov?.totalDisbursed ?? 0)} icon={Wallet} color="green" />
            <StatCard label="Total Withdrawn" value={formatCurrency(ov?.totalWithdrawn ?? 0)} icon={TrendingUp} color="blue" />
            <StatCard label="Active Withdrawals" value={ov?.activeWithdrawals ?? 0} icon={AlertTriangle} color="orange" />
            <StatCard label="Fraud Flags" value={ov?.activeFraudFlags ?? 0} icon={ShieldAlert} color="red" />
          </>
        )}
      </div>

      {/* Charts */}
      {dashboard && <SystemCharts dashboard={dashboard} />}

      {/* Fraud alerts */}
      {(fraud?.length ?? 0) > 0 && (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-900 dark:text-white flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-red-500" /> Active Fraud Alerts
            </h2>
            <Link href="/audit" className="text-sm text-gov-600 hover:underline">View all</Link>
          </div>
          <div className="space-y-3">
            {fraud?.slice(0, 5).map((flag: any) => (
              <div key={flag.id} className="flex items-center justify-between p-3 bg-red-50 dark:bg-red-950/20 rounded-lg border border-red-100 dark:border-red-900">
                <div>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">{flag.description}</p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {flag.group?.name ?? 'Unknown'} · {formatRelative(flag.createdAt)}
                  </p>
                </div>
                <RiskBadge level={flag.riskLevel} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
