// src/app/(dashboard)/analytics/page.tsx
'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { analyticsService } from '@/services/api.service';
import { StatCard } from '@/components/ui/stat-card';
import { RiskBadge, ProgressBar } from '@/components/ui/badge';
import { formatCurrency, formatNumber } from '@/lib/utils';
import {
  BarChart, Bar, PieChart, Pie, Cell, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, RadarChart, Radar, PolarGrid, PolarAngleAxis,
} from 'recharts';
import { BarChart3, Award, Users, TrendingUp, Download, Globe } from 'lucide-react';

const COLORS = ['#6272f3','#22c55e','#f59e0b','#ef4444','#8b5cf6','#06b6d4','#ec4899','#14b8a6'];

export default function AnalyticsPage() {
  const [activeTab, setActiveTab] = useState<'overview'|'groups'|'grants'|'fraud'|'impact'>('overview');

  const { data: dashboard } = useQuery({ queryKey: ['analytics-dashboard'], queryFn: analyticsService.dashboard });
  const { data: rankings } = useQuery({ queryKey: ['group-rankings'], queryFn: () => analyticsService.rankings({ limit: 10 }), enabled: activeTab==='groups' });
  const { data: utilization } = useQuery({ queryKey: ['grant-utilization'], queryFn: () => analyticsService.grantUtilization(), enabled: activeTab==='grants' });
  const { data: fraud } = useQuery({ queryKey: ['fraud-report'], queryFn: analyticsService.fraudReport, enabled: activeTab==='fraud' });
  const { data: impact } = useQuery({ queryKey: ['economic-impact'], queryFn: analyticsService.economicImpact, enabled: activeTab==='impact' });

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'groups', label: 'Group Rankings' },
    { id: 'grants', label: 'Grant Utilization' },
    { id: 'fraud', label: 'Fraud Report' },
    { id: 'impact', label: 'Economic Impact' },
  ] as const;

  const ov = dashboard?.overview;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-900 dark:text-white">Analytics & Reports</h1>
        <button className="flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-lg text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800">
          <Download className="w-4 h-4" /> Export
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-gray-100 dark:bg-gray-800 rounded-lg overflow-x-auto">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setActiveTab(t.id)}
            className={`px-4 py-1.5 rounded-md text-sm font-medium whitespace-nowrap transition-all ${activeTab===t.id?'bg-white dark:bg-gray-900 text-gray-900 dark:text-white shadow-sm':'text-gray-500 hover:text-gray-700'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Overview */}
      {activeTab === 'overview' && dashboard && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Total Users" value={ov?.totalUsers??0} icon={Users} color="blue"/>
            <StatCard label="Total Groups" value={ov?.totalGroups??0} icon={Users} color="green"/>
            <StatCard label="Total Grants" value={ov?.totalGrants??0} icon={Award} color="purple"/>
            <StatCard label="Total Disbursed" value={formatCurrency(ov?.totalDisbursed??0)} icon={TrendingUp} color="orange"/>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
              <h3 className="font-semibold text-gray-900 dark:text-white mb-4">Applications by Status</h3>
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={dashboard.applicationsByStatus.map((d:any)=>({name:d.status.replace(/_/g,' '),value:d._count}))}
                    dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({name,percent})=>`${name} ${(percent*100).toFixed(0)}%`}>
                    {dashboard.applicationsByStatus.map((_:any,i:number)=><Cell key={i} fill={COLORS[i%COLORS.length]}/>)}
                  </Pie>
                  <Tooltip/>
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
              <h3 className="font-semibold text-gray-900 dark:text-white mb-4">Projects by Status</h3>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={dashboard.projectsByStatus.map((d:any)=>({name:d.status.replace(/_/g,' '),value:d._count}))} margin={{left:-20}}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0"/>
                  <XAxis dataKey="name" tick={{fontSize:10}}/>
                  <YAxis tick={{fontSize:10}}/>
                  <Tooltip/>
                  <Bar dataKey="value" fill="#6272f3" radius={[4,4,0,0]}/>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Group rankings */}
      {activeTab === 'groups' && (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
          <div className="p-5 border-b border-gray-200 dark:border-gray-800">
            <h2 className="font-semibold text-gray-900 dark:text-white">Group Performance Leaderboard</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-800">
                  {['Rank','Group','Category','District','Score','Accountability','Transparency','Risk','Members'].map(h=>(
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {rankings?.map((g:any) => (
                  <tr key={g.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold ${g.rank<=3?'bg-yellow-100 text-yellow-700':'bg-gray-100 text-gray-600'}`}>
                        {g.rank}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">{g.name}</td>
                    <td className="px-4 py-3 text-gray-500">{g.category?.name}</td>
                    <td className="px-4 py-3 text-gray-500">{g.district?.name??'—'}</td>
                    <td className="px-4 py-3 font-bold text-gov-600">{g.compositeScore}</td>
                    <td className="px-4 py-3 w-32"><ProgressBar value={g.accountabilityScore} size="sm"/></td>
                    <td className="px-4 py-3 w-32"><ProgressBar value={g.transparencyScore} size="sm"/></td>
                    <td className="px-4 py-3"><RiskBadge level={g.fraudRiskLevel}/></td>
                    <td className="px-4 py-3 text-gray-500">{g._count?.members}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Grant utilization */}
      {activeTab === 'grants' && (
        <div className="space-y-4">
          {utilization?.map((g:any) => (
            <div key={g.grantId} className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
              <div className="flex items-start justify-between mb-3">
                <h3 className="font-semibold text-gray-900 dark:text-white">{g.title}</h3>
                <span className="text-sm font-bold text-gov-600">{g.utilizationRate}% utilized</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs mb-4">
                <div><span className="block text-gray-400">Total Budget</span><span className="font-medium">{formatCurrency(g.totalBudget)}</span></div>
                <div><span className="block text-gray-400">Allocated</span><span className="font-medium">{formatCurrency(g.allocatedBudget)}</span></div>
                <div><span className="block text-gray-400">Applications</span><span className="font-medium">{g.totalApplications} total / {g.approvedApplications} approved</span></div>
                <div><span className="block text-gray-400">Approval Rate</span><span className="font-medium">{g.approvalRate}%</span></div>
              </div>
              <ProgressBar value={Number(g.utilizationRate)} showLabel={false}/>
            </div>
          ))}
        </div>
      )}

      {/* Fraud report */}
      {activeTab === 'fraud' && fraud && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard label="Active Flags" value={fraud.activeFlags?.length??0} icon={BarChart3} color="red"/>
            <StatCard label="High Risk Groups" value={fraud.highRiskGroups?.length??0} icon={Users} color="orange"/>
            <StatCard label="High Risk Users" value={fraud.highRiskUsers?.length??0} icon={Users} color="orange"/>
          </div>
          {fraud.activeFlags?.length > 0 && (
            <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
              <div className="p-5 border-b border-gray-200 dark:border-gray-800">
                <h2 className="font-semibold text-gray-900 dark:text-white">Active Fraud Flags</h2>
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 dark:bg-gray-800/50">
                    {['Group','Description','Risk Level','Date'].map(h=>(
                      <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {fraud.activeFlags.map((f:any) => (
                    <tr key={f.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                      <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">{f.group?.name??'—'}</td>
                      <td className="px-4 py-3 text-gray-500 max-w-xs truncate">{f.description}</td>
                      <td className="px-4 py-3"><RiskBadge level={f.riskLevel}/></td>
                      <td className="px-4 py-3 text-gray-500">{new Date(f.createdAt).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Economic impact */}
      {activeTab === 'impact' && impact && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard label="Total Beneficiaries" value={formatNumber(impact.summary?.totalBeneficiaries??0)} icon={Users} color="green"/>
            <StatCard label="Funds Utilized" value={formatCurrency(impact.summary?.totalFundsUtilized??0)} icon={TrendingUp} color="blue"/>
            <StatCard label="Completed Projects" value={impact.summary?.completedProjects??0} icon={Award} color="purple"/>
          </div>
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
            <h3 className="font-semibold text-gray-900 dark:text-white mb-4">Impact by Category</h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={impact.impactByCategory?.map((c:any)=>({name:c.category.name,beneficiaries:c.totalBeneficiaries,funds:c.totalFundsReceived/1000000}))??[]} margin={{left:-10}}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0"/>
                <XAxis dataKey="name" tick={{fontSize:10}}/>
                <YAxis yAxisId="left" tick={{fontSize:10}}/>
                <YAxis yAxisId="right" orientation="right" tick={{fontSize:10}}/>
                <Tooltip/>
                <Legend/>
                <Bar yAxisId="left" dataKey="beneficiaries" fill="#6272f3" name="Beneficiaries" radius={[4,4,0,0]}/>
                <Bar yAxisId="right" dataKey="funds" fill="#22c55e" name="Funds (M UGX)" radius={[4,4,0,0]}/>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
