// src/app/(dashboard)/grants/page.tsx
'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { grantsService, categoriesService, applicationsService } from '@/services/api.service';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { usePermissions } from '@/hooks/use-auth';
import { motion } from 'framer-motion';
import { Plus, Search, Award, Calendar, DollarSign, Eye, CheckCircle, XCircle } from 'lucide-react';
import { StatusBadge } from '@/components/ui/badge';
import { formatCurrency, formatDate } from '@/lib/utils';
import toast from 'react-hot-toast';

const grantSchema = z.object({
  title: z.string().min(5),
  description: z.string().min(10),
  totalBudget: z.number().min(1),
  minimumAmount: z.number().optional(),
  maximumAmount: z.number().optional(),
  openDate: z.string().optional(),
  closeDate: z.string().optional(),
});
type GrantForm = z.infer<typeof grantSchema>;

export default function GrantsPage() {
  const [tab, setTab] = useState<'grants' | 'applications'>('grants');
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const qc = useQueryClient();
  const perms = usePermissions();

  const { data: grants, isLoading } = useQuery({
    queryKey: ['grants', search, statusFilter],
    queryFn: () => grantsService.list({ search, status: statusFilter || undefined, limit: 50 }),
  });

  const { data: applications, isLoading: appsLoading } = useQuery({
    queryKey: ['applications', 'all'],
    queryFn: () => applicationsService.list({ limit: 50 }),
    enabled: tab === 'applications',
  });

  const { register, handleSubmit, reset, formState: { isSubmitting } } = useForm<GrantForm>({
    resolver: zodResolver(grantSchema),
  });

  const createMutation = useMutation({
    mutationFn: grantsService.create,
    onSuccess: () => { toast.success('Grant created'); qc.invalidateQueries({ queryKey: ['grants'] }); reset(); setShowForm(false); },
    onError: (e: any) => toast.error(e.response?.data?.message || 'Failed'),
  });

  const publishMutation = useMutation({
    mutationFn: grantsService.publish,
    onSuccess: () => { toast.success('Grant published'); qc.invalidateQueries({ queryKey: ['grants'] }); },
  });

  const approveMutation = useMutation({
    mutationFn: applicationsService.approve,
    onSuccess: () => { toast.success('Application approved!'); qc.invalidateQueries({ queryKey: ['applications'] }); },
    onError: (e: any) => toast.error(e.response?.data?.message || 'Failed'),
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => applicationsService.reject(id, reason),
    onSuccess: () => { toast.success('Application rejected'); qc.invalidateQueries({ queryKey: ['applications'] }); },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-900 dark:text-white">Grants Management</h1>
        {perms.canManageGrants && (
          <button onClick={() => setShowForm(true)}
            className="flex items-center gap-2 px-4 py-2 bg-gov-700 text-white text-sm font-medium rounded-lg hover:bg-gov-800">
            <Plus className="w-4 h-4" /> Create Grant
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-gray-100 dark:bg-gray-800 rounded-lg w-fit">
        {(['grants', 'applications'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all capitalize ${tab === t ? 'bg-white dark:bg-gray-900 text-gray-900 dark:text-white shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
            {t}
          </button>
        ))}
      </div>

      {/* Create grant form */}
      {showForm && (
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
          className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
          <h2 className="font-semibold text-gray-900 dark:text-white mb-4">Create Grant Program</h2>
          <form onSubmit={handleSubmit((d) => createMutation.mutate(d))} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Title *</label>
              <input {...register('title')} className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg text-sm outline-none focus:ring-2 focus:ring-gov-500 bg-white dark:bg-gray-800" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Description *</label>
              <textarea {...register('description')} rows={3} className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg text-sm outline-none focus:ring-2 focus:ring-gov-500 bg-white dark:bg-gray-800 resize-none" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Total Budget (UGX) *</label>
              <input {...register('totalBudget', { valueAsNumber: true })} type="number" className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg text-sm outline-none focus:ring-2 focus:ring-gov-500 bg-white dark:bg-gray-800" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Max per Group (UGX)</label>
              <input {...register('maximumAmount', { valueAsNumber: true })} type="number" className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg text-sm outline-none focus:ring-2 focus:ring-gov-500 bg-white dark:bg-gray-800" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Open Date</label>
              <input {...register('openDate')} type="date" className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg text-sm outline-none focus:ring-2 focus:ring-gov-500 bg-white dark:bg-gray-800" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Close Date</label>
              <input {...register('closeDate')} type="date" className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg text-sm outline-none focus:ring-2 focus:ring-gov-500 bg-white dark:bg-gray-800" />
            </div>
            <div className="sm:col-span-2 flex gap-3 justify-end">
              <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm">Cancel</button>
              <button type="submit" disabled={isSubmitting} className="px-4 py-2 bg-gov-700 text-white text-sm font-medium rounded-lg disabled:opacity-50">Create Grant</button>
            </div>
          </form>
        </motion.div>
      )}

      {/* Filters */}
      {tab === 'grants' && (
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search grants…"
              className="w-full pl-10 pr-4 py-2.5 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-sm outline-none" />
          </div>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2.5 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-sm outline-none">
            <option value="">All Statuses</option>
            {['DRAFT', 'OPEN', 'CLOSED', 'COMPLETED', 'CANCELLED'].map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
      )}

      {/* Grants list */}
      {tab === 'grants' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {grants?.data?.map((g: any) => (
            <div key={g.id} className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1 mr-3">
                  <h3 className="font-semibold text-gray-900 dark:text-white">{g.title}</h3>
                  <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{g.description}</p>
                </div>
                <StatusBadge status={g.status} />
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs text-gray-500 mb-4">
                <div className="flex items-center gap-1"><DollarSign className="w-3 h-3" /> {formatCurrency(g.totalBudget)}</div>
                <div className="flex items-center gap-1"><Award className="w-3 h-3" /> {g._count?.applications ?? 0} applications</div>
                {g.closeDate && <div className="flex items-center gap-1"><Calendar className="w-3 h-3" /> Closes {formatDate(g.closeDate)}</div>}
              </div>
              {/* Budget utilization bar */}
              <div className="mb-4">
                <div className="flex justify-between text-xs text-gray-500 mb-1">
                  <span>Budget Utilization</span>
                  <span>{g.totalBudget > 0 ? ((g.allocatedBudget / g.totalBudget) * 100).toFixed(0) : 0}%</span>
                </div>
                <div className="h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full">
                  <div className="h-full bg-gov-600 rounded-full" style={{ width: `${g.totalBudget > 0 ? (g.allocatedBudget / g.totalBudget) * 100 : 0}%` }} />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                {g.status === 'DRAFT' && perms.canManageGrants && (
                  <button onClick={() => publishMutation.mutate(g.id)}
                    className="px-3 py-1 bg-green-600 text-white text-xs font-medium rounded-md hover:bg-green-700">
                    Publish
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Applications list */}
      {tab === 'applications' && (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-800">
                {['Group', 'Grant', 'Amount', 'Score', 'Status', 'Actions'].map((h) => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {applications?.data?.map((a: any) => (
                <tr key={a.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                  <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">{a.group?.name}</td>
                  <td className="px-4 py-3 text-gray-500 max-w-[200px] truncate">{a.grant?.title}</td>
                  <td className="px-4 py-3 text-gray-900 dark:text-white">{formatCurrency(a.requestedAmount)}</td>
                  <td className="px-4 py-3 text-gray-500">{a.reviewScore ?? '—'}</td>
                  <td className="px-4 py-3"><StatusBadge status={a.status} /></td>
                  <td className="px-4 py-3">
                    {['SUBMITTED', 'UNDER_REVIEW'].includes(a.status) && perms.canApproveApplications && (
                      <div className="flex gap-2">
                        <button onClick={() => approveMutation.mutate(a.id)} className="p-1.5 bg-green-50 text-green-600 rounded hover:bg-green-100"><CheckCircle className="w-4 h-4" /></button>
                        <button onClick={() => { const r = prompt('Rejection reason:'); if (r) rejectMutation.mutate({ id: a.id, reason: r }); }} className="p-1.5 bg-red-50 text-red-500 rounded hover:bg-red-100"><XCircle className="w-4 h-4" /></button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
