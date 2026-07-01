// src/app/(dashboard)/groups/page.tsx
'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { groupsService, categoriesService } from '@/services/api.service';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Plus, Search, Users, MapPin, Award, Eye } from 'lucide-react';
import { StatusBadge, RiskBadge } from '@/components/ui/badge';
import { TableSkeleton } from '@/components/ui/badge';
import { ProgressBar } from '@/components/ui/badge';
import { formatDate } from '@/lib/utils';
import toast from 'react-hot-toast';

const schema = z.object({
  name: z.string().min(3, 'Name required'),
  categoryId: z.string().min(1, 'Category required'),
  districtId: z.string().optional(),
  description: z.string().optional(),
});
type FormData = z.infer<typeof schema>;

export default function GroupsPage() {
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['groups', search, statusFilter, page],
    queryFn: () => groupsService.list({ search, status: statusFilter || undefined, page, limit: 20 }),
  });

  const { data: cats } = useQuery({
    queryKey: ['categories', 'active'],
    queryFn: () => categoriesService.list({ activeOnly: true, limit: 100 }),
  });

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const createMutation = useMutation({
    mutationFn: groupsService.create,
    onSuccess: () => { toast.success('Group created'); qc.invalidateQueries({ queryKey: ['groups'] }); reset(); setShowForm(false); },
    onError: (e: any) => toast.error(e.response?.data?.message || 'Failed'),
  });

  const verifyMutation = useMutation({
    mutationFn: groupsService.verify,
    onSuccess: () => { toast.success('Group verified'); qc.invalidateQueries({ queryKey: ['groups'] }); },
  });

  const groups = data?.data ?? [];
  const meta = data?.meta;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Groups</h1>
          <p className="text-sm text-gray-500">Manage community groups ({meta?.total ?? 0} total)</p>
        </div>
        <button onClick={() => setShowForm(true)}
          className="flex items-center gap-2 px-4 py-2 bg-gov-700 text-white text-sm font-medium rounded-lg hover:bg-gov-800 transition-colors">
          <Plus className="w-4 h-4" /> New Group
        </button>
      </div>

      {/* Create form */}
      {showForm && (
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
          className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
          <h2 className="font-semibold text-gray-900 dark:text-white mb-4">Register New Group</h2>
          <form onSubmit={handleSubmit((d) => createMutation.mutate(d))} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Group Name *</label>
              <input {...register('name')} className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-sm outline-none focus:ring-2 focus:ring-gov-500" />
              {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Category *</label>
              <select {...register('categoryId')} className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-sm outline-none focus:ring-2 focus:ring-gov-500">
                <option value="">Select category</option>
                {cats?.data?.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              {errors.categoryId && <p className="text-xs text-red-500 mt-1">{errors.categoryId.message}</p>}
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Description</label>
              <textarea {...register('description')} rows={2} className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-sm outline-none focus:ring-2 focus:ring-gov-500 resize-none" />
            </div>
            <div className="sm:col-span-2 flex gap-3 justify-end">
              <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm text-gray-700 dark:text-gray-300">Cancel</button>
              <button type="submit" disabled={isSubmitting} className="px-4 py-2 bg-gov-700 text-white text-sm font-medium rounded-lg hover:bg-gov-800 disabled:opacity-50">Create Group</button>
            </div>
          </form>
        </motion.div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search groups…"
            className="w-full pl-10 pr-4 py-2.5 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-sm outline-none focus:ring-2 focus:ring-gov-500" />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2.5 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-sm outline-none focus:ring-2 focus:ring-gov-500">
          <option value="">All Statuses</option>
          {['PENDING', 'ACTIVE', 'SUSPENDED', 'BLACKLISTED'].map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {/* Groups grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5 space-y-3">
              <div className="skeleton h-4 w-2/3 rounded" />
              <div className="skeleton h-3 w-1/2 rounded" />
              <div className="skeleton h-2 rounded" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {groups.map((g: any) => (
            <motion.div key={g.id} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}
              className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="font-semibold text-gray-900 dark:text-white">{g.name}</h3>
                  <p className="text-xs text-gray-500">{g.category?.name}</p>
                </div>
                <StatusBadge status={g.status} />
              </div>

              <div className="flex items-center gap-4 text-xs text-gray-500 mb-3">
                <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5" />{g._count?.members ?? 0} members</span>
                {g.district && <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{g.district.name}</span>}
                <span className="flex items-center gap-1"><Award className="w-3.5 h-3.5" />{g._count?.applications ?? 0} apps</span>
              </div>

              <div className="mb-4">
                <div className="flex justify-between text-xs text-gray-500 mb-1">
                  <span>Accountability</span>
                </div>
                <ProgressBar value={g.accountabilityScore} size="sm" />
              </div>

              <div className="flex items-center justify-between">
                <RiskBadge level={g.fraudRiskLevel} />
                <div className="flex gap-2">
                  {g.status === 'PENDING' && (
                    <button onClick={() => verifyMutation.mutate(g.id)}
                      className="px-2.5 py-1 bg-green-600 text-white text-xs font-medium rounded-md hover:bg-green-700">
                      Verify
                    </button>
                  )}
                  <Link href={`/groups/${g.id}`}
                    className="px-2.5 py-1 bg-gov-50 text-gov-700 text-xs font-medium rounded-md hover:bg-gov-100 flex items-center gap-1">
                    <Eye className="w-3 h-3" /> View
                  </Link>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {meta && meta.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-500">Showing {((page - 1) * 20) + 1}–{Math.min(page * 20, meta.total)} of {meta.total}</p>
          <div className="flex gap-2">
            <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={!meta.hasPrev}
              className="px-3 py-1.5 border border-gray-300 dark:border-gray-700 rounded-lg text-sm disabled:opacity-40">← Prev</button>
            <button onClick={() => setPage((p) => p + 1)} disabled={!meta.hasNext}
              className="px-3 py-1.5 border border-gray-300 dark:border-gray-700 rounded-lg text-sm disabled:opacity-40">Next →</button>
          </div>
        </div>
      )}
    </div>
  );
}
