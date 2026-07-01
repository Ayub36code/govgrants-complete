// src/app/(dashboard)/district/page.tsx
'use client';
import { useQuery } from '@tanstack/react-query';
import { analyticsService } from '@/services/api.service';
import { useAuthStore } from '@/store/auth.store';
import { StatCard } from '@/components/ui/stat-card';
import { RiskBadge, ProgressBar, StatusBadge } from '@/components/ui/badge';
import { formatCurrency, formatNumber } from '@/lib/utils';
import { Users, MapPin, Wallet, Award } from 'lucide-react';

export default function DistrictDashboard() {
  const { user } = useAuthStore();
  const districtId = user?.districtId;

  const { data, isLoading } = useQuery({
    queryKey: ['analytics', 'district', districtId],
    queryFn: () => analyticsService.district(districtId!),
    enabled: !!districtId,
  });

  if (!districtId) return (
    <div className="p-8 text-center text-gray-500">
      <MapPin className="w-10 h-10 mx-auto mb-3 opacity-40"/>
      <p className="font-medium">No district assigned to your account.</p>
      <p className="text-sm mt-1">Contact your administrator.</p>
    </div>
  );

  if (isLoading) return <div className="flex justify-center py-20"><div className="w-8 h-8 border-4 border-gov-600 border-t-transparent rounded-full animate-spin"/></div>;

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-gray-900 dark:text-white">District Dashboard</h1>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Groups" value={data?.groups?.total??0} icon={Users} color="blue"/>
        <StatCard label="Active Groups" value={data?.groups?.active??0} icon={Users} color="green"/>
        <StatCard label="Total Grants" value={data?.totalGrants??0} icon={Award} color="purple"/>
        <StatCard label="High Risk Groups" value={data?.groups?.highRisk??0} icon={Users} color="red"/>
      </div>

      {/* Financial summary */}
      {data?.financials && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard label="Funds Received" value={formatCurrency(data.financials.totalReceived??0)} icon={Wallet} color="green"/>
          <StatCard label="Funds Withdrawn" value={formatCurrency(data.financials.totalWithdrawn??0)} icon={Wallet} color="orange"/>
          <StatCard label="Current Balance" value={formatCurrency(data.financials.balance??0)} icon={Wallet} color="blue"/>
        </div>
      )}

      {/* Projects */}
      {data?.projects && (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
          <h2 className="font-semibold text-gray-900 dark:text-white mb-4">Projects in District</h2>
          <div className="grid grid-cols-3 gap-4 mb-5">
            <div className="text-center"><p className="text-2xl font-bold text-gray-900 dark:text-white">{data.projects.total}</p><p className="text-xs text-gray-500">Total</p></div>
            <div className="text-center"><p className="text-2xl font-bold text-blue-600">{data.projects.inProgress}</p><p className="text-xs text-gray-500">In Progress</p></div>
            <div className="text-center"><p className="text-2xl font-bold text-green-600">{data.projects.completed}</p><p className="text-xs text-gray-500">Completed</p></div>
          </div>
          <div>
            <div className="flex justify-between text-xs text-gray-500 mb-1">
              <span>Avg Completion</span><span>{(data.projects.avgCompletion??0).toFixed(0)}%</span>
            </div>
            <ProgressBar value={data.projects.avgCompletion??0} showLabel={false}/>
          </div>
        </div>
      )}

      {/* Groups list */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
        <div className="p-5 border-b border-gray-200 dark:border-gray-800">
          <h2 className="font-semibold text-gray-900 dark:text-white">Groups</h2>
        </div>
        <table className="w-full text-sm">
          <thead><tr className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-800">
            {['Name','Members','Status','Accountability','Risk'].map(h=>(
              <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">{h}</th>
            ))}
          </tr></thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
            {data?.groups?.list?.map((g:any)=>(
              <tr key={g.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">{g.name}</td>
                <td className="px-4 py-3 text-gray-500">{g._count?.members}</td>
                <td className="px-4 py-3"><StatusBadge status={g.status}/></td>
                <td className="px-4 py-3 w-28"><ProgressBar value={g.accountabilityScore} size="sm"/></td>
                <td className="px-4 py-3"><RiskBadge level={g.fraudRiskLevel}/></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
