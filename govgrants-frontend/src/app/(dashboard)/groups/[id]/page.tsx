// src/app/(dashboard)/groups/[id]/page.tsx
'use client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { groupsService, financeService } from '@/services/api.service';
import { usePermissions } from '@/hooks/use-auth';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowLeft, Users, MapPin, Award, Shield, Plus, Trash2, UserCheck } from 'lucide-react';
import { StatusBadge, RiskBadge, ProgressBar } from '@/components/ui/badge';
import { formatCurrency, formatDate, getInitials } from '@/lib/utils';
import toast from 'react-hot-toast';
import { useState } from 'react';

export default function GroupDetailPage() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const perms = usePermissions();
  const [addMemberEmail, setAddMemberEmail] = useState('');

  const { data: group, isLoading } = useQuery({
    queryKey: ['group', id],
    queryFn: () => groupsService.get(id),
  });

  const { data: wallets } = useQuery({
    queryKey: ['wallets', id],
    queryFn: () => financeService.groupWallets(id),
  });

  const verifyMutation = useMutation({
    mutationFn: () => groupsService.verify(id),
    onSuccess: () => { toast.success('Group verified'); qc.invalidateQueries({ queryKey: ['group', id] }); },
  });

  const removeMemberMutation = useMutation({
    mutationFn: ({ memberId, reason }: { memberId: string; reason: string }) =>
      groupsService.removeMember(id, memberId, reason),
    onSuccess: () => { toast.success('Member removed'); qc.invalidateQueries({ queryKey: ['group', id] }); },
    onError: (e: any) => toast.error(e.response?.data?.message || 'Failed'),
  });

  if (isLoading) return (
    <div className="flex justify-center py-20">
      <div className="w-8 h-8 border-4 border-gov-600 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  if (!group) return <div className="text-center py-12 text-gray-500">Group not found</div>;

  const totalBalance = wallets?.reduce((s: number, w: any) => s + Number(w.balance), 0) ?? 0;

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex items-center gap-3">
        <Link href="/groups" className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500">
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">{group.name}</h1>
          <p className="text-sm text-gray-500">{group.category?.name}</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <StatusBadge status={group.status} />
          <RiskBadge level={group.fraudRiskLevel} />
          {group.status === 'PENDING' && perms.canApproveApplications && (
            <button onClick={() => verifyMutation.mutate()}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700">
              <UserCheck className="w-4 h-4" /> Verify Group
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left column */}
        <div className="lg:col-span-2 space-y-5">
          {/* Info card */}
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
            <h2 className="font-semibold text-gray-900 dark:text-white mb-4">Group Information</h2>
            <div className="grid grid-cols-2 gap-4 text-sm">
              {[
                { label: 'Registration No', value: group.registrationNo ?? '—' },
                { label: 'Category', value: group.category?.name ?? '—' },
                { label: 'District', value: group.district?.name ?? '—' },
                { label: 'Verified', value: group.verifiedAt ? formatDate(group.verifiedAt) : 'Not yet' },
                { label: 'Members', value: group.members?.length ?? 0 },
                { label: 'Applications', value: group._count?.applications ?? 0 },
              ].map(({ label, value }) => (
                <div key={label}>
                  <span className="block text-xs text-gray-400 mb-0.5">{label}</span>
                  <span className="font-medium text-gray-900 dark:text-white">{String(value)}</span>
                </div>
              ))}
            </div>
            {group.description && (
              <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-800">
                <p className="text-xs text-gray-400 mb-1">Description</p>
                <p className="text-sm text-gray-700 dark:text-gray-300">{group.description}</p>
              </div>
            )}
          </div>

          {/* Performance scores */}
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
            <h2 className="font-semibold text-gray-900 dark:text-white mb-4">Performance Scores</h2>
            <div className="space-y-3">
              {[
                { label: 'Accountability Score', value: group.accountabilityScore },
                { label: 'Transparency Score', value: group.transparencyScore },
                { label: 'Participation Score', value: group.participationScore },
                { label: 'Project Completion Rate', value: group.completionRate },
                { label: 'Grant Efficiency Score', value: group.grantEfficiencyScore },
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

          {/* Members */}
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
            <h2 className="font-semibold text-gray-900 dark:text-white mb-4">
              Members ({group.members?.length ?? 0})
            </h2>
            <div className="space-y-2">
              {group.members?.map((m: any) => (
                <motion.div key={m.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                  className="flex items-center justify-between p-3 rounded-lg bg-gray-50 dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-gov-600 flex items-center justify-center text-white text-xs font-semibold flex-shrink-0">
                      {getInitials(m.user.firstName, m.user.lastName)}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900 dark:text-white">
                        {m.user.firstName} {m.user.lastName}
                        {group.leaderId === m.userId && (
                          <span className="ml-1.5 px-1.5 py-0.5 bg-gov-100 text-gov-700 text-xs rounded-full">Leader</span>
                        )}
                      </p>
                      <p className="text-xs text-gray-500">{m.user.email}</p>
                    </div>
                  </div>
                  {perms.canManageUsers && group.leaderId !== m.userId && (
                    <button onClick={() => {
                      const r = prompt('Reason for removal:');
                      if (r) removeMemberMutation.mutate({ memberId: m.userId, reason: r });
                    }} className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded transition-colors">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </motion.div>
              ))}
            </div>
          </div>
        </div>

        {/* Right column */}
        <div className="space-y-5">
          {/* Wallet summary */}
          {wallets && wallets.length > 0 && (
            <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
              <h2 className="font-semibold text-gray-900 dark:text-white mb-3">Wallets</h2>
              <div className="text-center py-2">
                <p className="text-3xl font-bold text-green-600">{formatCurrency(totalBalance)}</p>
                <p className="text-xs text-gray-500 mt-1">Total available balance</p>
              </div>
              {wallets.map((w: any) => (
                <div key={w.id} className="mt-3 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg text-xs">
                  <div className="flex justify-between mb-1">
                    <span className="text-gray-500">Received</span>
                    <span className="font-medium text-gray-700 dark:text-gray-300">{formatCurrency(w.totalReceived)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Withdrawn</span>
                    <span className="font-medium text-gray-700 dark:text-gray-300">{formatCurrency(w.totalWithdrawn)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Quick actions */}
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
            <h2 className="font-semibold text-gray-900 dark:text-white mb-3">Quick Actions</h2>
            <div className="space-y-2">
              <Link href={`/finance?groupId=${id}`}
                className="flex items-center gap-2 w-full px-3 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-lg transition-colors">
                <Award className="w-4 h-4 text-gray-400" /> View Financials
              </Link>
              <Link href={`/projects?groupId=${id}`}
                className="flex items-center gap-2 w-full px-3 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-lg transition-colors">
                <MapPin className="w-4 h-4 text-gray-400" /> View Projects
              </Link>
              <Link href={`/audit?entityType=Group&entityId=${id}`}
                className="flex items-center gap-2 w-full px-3 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-lg transition-colors">
                <Shield className="w-4 h-4 text-gray-400" /> Audit History
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
