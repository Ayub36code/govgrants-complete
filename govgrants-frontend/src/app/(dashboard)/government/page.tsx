// src/app/(dashboard)/government/page.tsx
'use client';
import { useQuery } from '@tanstack/react-query';
import { grantsService, groupsService, applicationsService } from '@/services/api.service';
import { StatCard } from '@/components/ui/stat-card';
import { StatusBadge } from '@/components/ui/badge';
import { formatCurrency, formatDate } from '@/lib/utils';
import { Award, Users, ClipboardList, TrendingUp } from 'lucide-react';
import Link from 'next/link';

export default function GovernmentDashboard() {
  const { data: grants } = useQuery({ queryKey: ['grants'], queryFn: () => grantsService.list({ limit: 5, status: 'OPEN' }) });
  const { data: groups } = useQuery({ queryKey: ['groups'], queryFn: () => groupsService.list({ limit: 5 }) });
  const { data: apps } = useQuery({ queryKey: ['applications', 'recent'], queryFn: () => applicationsService.list({ limit: 5, status: 'SUBMITTED' }) });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Grant Management Dashboard</h1>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Open Grants" value={grants?.meta?.total ?? 0} icon={Award} color="purple" />
        <StatCard label="Active Groups" value={groups?.meta?.total ?? 0} icon={Users} color="green" />
        <StatCard label="Pending Review" value={apps?.meta?.total ?? 0} icon={ClipboardList} color="orange" />
        <StatCard label="This Month" value={formatCurrency(0)} icon={TrendingUp} color="blue" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent applications */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-900 dark:text-white">Pending Applications</h2>
            <Link href="/grants?tab=applications" className="text-sm text-gov-600 hover:underline">View all</Link>
          </div>
          <div className="space-y-3">
            {apps?.data?.map((app: any) => (
              <div key={app.id} className="flex items-center justify-between p-3 rounded-lg bg-gray-50 dark:bg-gray-800">
                <div>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">{app.proposalTitle}</p>
                  <p className="text-xs text-gray-500">{app.group?.name} · {formatCurrency(app.requestedAmount)}</p>
                </div>
                <StatusBadge status={app.status} />
              </div>
            ))}
            {!apps?.data?.length && <p className="text-sm text-gray-400 py-4 text-center">No pending applications</p>}
          </div>
        </div>

        {/* Open grants */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-900 dark:text-white">Open Grants</h2>
            <Link href="/grants" className="text-sm text-gov-600 hover:underline">View all</Link>
          </div>
          <div className="space-y-3">
            {grants?.data?.map((g: any) => (
              <div key={g.id} className="flex items-center justify-between p-3 rounded-lg bg-gray-50 dark:bg-gray-800">
                <div>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">{g.title}</p>
                  <p className="text-xs text-gray-500">Budget: {formatCurrency(g.totalBudget)} · Closes {g.closeDate ? formatDate(g.closeDate) : 'N/A'}</p>
                </div>
                <StatusBadge status={g.status} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
