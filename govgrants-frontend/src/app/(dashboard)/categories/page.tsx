// src/app/(dashboard)/categories/page.tsx
'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { categoriesService } from '@/services/api.service';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Edit2, Power, Trash2, FolderTree, Search, ChevronRight } from 'lucide-react';
import { StatusBadge } from '@/components/ui/badge';
import { TableSkeleton } from '@/components/ui/badge';
import toast from 'react-hot-toast';
import type { Category } from '@/types';

const schema = z.object({
  name: z.string().min(2, 'Name required'),
  code: z.string().min(2).regex(/^[A-Z0-9_]+$/, 'Uppercase letters, numbers, underscores only'),
  description: z.string().optional(),
  parentId: z.string().optional(),
});
type FormData = z.infer<typeof schema>;

export default function CategoriesPage() {
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [search, setSearch] = useState('');
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['categories', search],
    queryFn: () => categoriesService.list({ search, activeOnly: false, limit: 100 }),
  });

  const { register, handleSubmit, reset, setValue, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const createMutation = useMutation({
    mutationFn: categoriesService.create,
    onSuccess: () => { toast.success('Category created'); qc.invalidateQueries({ queryKey: ['categories'] }); reset(); setShowForm(false); },
    onError: (e: any) => toast.error(e.response?.data?.message || 'Failed'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => categoriesService.update(id, data),
    onSuccess: () => { toast.success('Category updated'); qc.invalidateQueries({ queryKey: ['categories'] }); setEditing(null); reset(); setShowForm(false); },
    onError: (e: any) => toast.error(e.response?.data?.message || 'Failed'),
  });

  const toggleMutation = useMutation({
    mutationFn: categoriesService.toggleStatus,
    onSuccess: () => { toast.success('Status updated'); qc.invalidateQueries({ queryKey: ['categories'] }); },
  });

  const deleteMutation = useMutation({
    mutationFn: categoriesService.delete,
    onSuccess: () => { toast.success('Category deleted'); qc.invalidateQueries({ queryKey: ['categories'] }); },
    onError: (e: any) => toast.error(e.response?.data?.message || 'Cannot delete — groups exist'),
  });

  const onSubmit = (data: FormData) => {
    if (editing) updateMutation.mutate({ id: editing.id, data });
    else createMutation.mutate(data);
  };

  const startEdit = (cat: Category) => {
    setEditing(cat);
    setValue('name', cat.name);
    setValue('code', cat.code);
    setValue('description', cat.description ?? '');
    setValue('parentId', cat.parentId ?? '');
    setShowForm(true);
  };

  const categories: Category[] = data?.data ?? [];
  const rootCategories = categories.filter((c) => !c.parentId);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Group Categories</h1>
          <p className="text-sm text-gray-500">Dynamically manage group classification categories</p>
        </div>
        <button onClick={() => { setEditing(null); reset(); setShowForm(true); }}
          className="flex items-center gap-2 px-4 py-2 bg-gov-700 text-white text-sm font-medium rounded-lg hover:bg-gov-800 transition-colors">
          <Plus className="w-4 h-4" /> New Category
        </button>
      </div>

      {/* Create/Edit form */}
      <AnimatePresence>
        {showForm && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
            className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5 overflow-hidden">
            <h2 className="font-semibold text-gray-900 dark:text-white mb-4">{editing ? 'Edit Category' : 'Create New Category'}</h2>
            <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Name *</label>
                <input {...register('name')} placeholder="e.g. Women Groups" className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-sm focus:ring-2 focus:ring-gov-500 outline-none" />
                {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name.message}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Code *</label>
                <input {...register('code')} placeholder="WOMEN_GROUPS" className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-sm focus:ring-2 focus:ring-gov-500 outline-none font-mono uppercase" />
                {errors.code && <p className="text-xs text-red-500 mt-1">{errors.code.message}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Description</label>
                <input {...register('description')} placeholder="Optional description" className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-sm focus:ring-2 focus:ring-gov-500 outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Parent Category</label>
                <select {...register('parentId')} className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-sm focus:ring-2 focus:ring-gov-500 outline-none">
                  <option value="">None (root category)</option>
                  {rootCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2 flex gap-3 justify-end">
                <button type="button" onClick={() => { setShowForm(false); setEditing(null); reset(); }}
                  className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800">
                  Cancel
                </button>
                <button type="submit" disabled={isSubmitting}
                  className="px-4 py-2 bg-gov-700 text-white text-sm font-medium rounded-lg hover:bg-gov-800 disabled:opacity-50">
                  {editing ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search categories…"
          className="w-full pl-10 pr-4 py-2.5 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-sm focus:ring-2 focus:ring-gov-500 outline-none" />
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
        {isLoading ? (
          <div className="p-5"><TableSkeleton rows={6} cols={5} /></div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50">
                {['Name', 'Code', 'Parent', 'Groups', 'Status', 'Actions'].map((h) => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {categories.map((cat) => (
                <tr key={cat.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                  <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">
                    {cat.parentId && <ChevronRight className="inline w-3 h-3 text-gray-400 mr-1" />}
                    {cat.name}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-gray-500">{cat.code}</td>
                  <td className="px-4 py-3 text-gray-500">{cat.parent?.name ?? '—'}</td>
                  <td className="px-4 py-3 text-gray-500">{cat._count?.groups ?? 0}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${cat.isActive ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-gray-50 text-gray-500 border border-gray-200'}`}>
                      {cat.isActive ? 'Active' : 'Disabled'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <button onClick={() => startEdit(cat)} className="p-1.5 text-gray-400 hover:text-gov-600 hover:bg-gov-50 rounded transition-colors"><Edit2 className="w-3.5 h-3.5" /></button>
                      <button onClick={() => toggleMutation.mutate(cat.id)} className={`p-1.5 rounded transition-colors ${cat.isActive ? 'text-gray-400 hover:text-orange-500 hover:bg-orange-50' : 'text-gray-400 hover:text-green-600 hover:bg-green-50'}`}><Power className="w-3.5 h-3.5" /></button>
                      <button onClick={() => { if (confirm('Delete category?')) deleteMutation.mutate(cat.id); }} className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {!isLoading && categories.length === 0 && (
          <div className="py-12 text-center text-gray-400">
            <FolderTree className="w-10 h-10 mx-auto mb-3 opacity-40" />
            <p>No categories found</p>
          </div>
        )}
      </div>
    </div>
  );
}
