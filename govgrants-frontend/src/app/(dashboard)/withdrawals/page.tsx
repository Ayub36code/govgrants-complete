// src/app/(dashboard)/withdrawals/page.tsx
'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { withdrawalsService, financeService } from '@/services/api.service';
import { useAuthStore } from '@/store/auth.store';
import { usePermissions } from '@/hooks/use-auth';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowDownCircle, CheckCircle, XCircle, Clock, AlertTriangle, Plus, Key } from 'lucide-react';
import { StatusBadge } from '@/components/ui/badge';
import { formatCurrency, formatDate, formatRelative } from '@/lib/utils';
import toast from 'react-hot-toast';

const withdrawSchema = z.object({
  walletId: z.string().min(1, 'Select a wallet'),
  amount: z.number().min(1, 'Amount required'),
  purpose: z.string().min(5, 'Purpose required'),
});
type WithdrawForm = z.infer<typeof withdrawSchema>;

const approveSchema = z.object({
  token: z.string().min(10, 'Enter your approval token'),
});

const rejectSchema = z.object({
  token: z.string().min(10, 'Enter your approval token'),
  reason: z.string().min(3, 'Reason required'),
});

export default function WithdrawalsPage() {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showApproveModal, setShowApproveModal] = useState<'approve' | 'reject' | null>(null);
  const [selectedWithdrawal, setSelectedWithdrawal] = useState<any>(null);
  const qc = useQueryClient();
  const { user } = useAuthStore();
  const perms = usePermissions();
  const groupId = user?.groupMembership?.group?.id;

  const { data: withdrawals } = useQuery({
    queryKey: ['withdrawals'],
    queryFn: () => withdrawalsService.list({ groupId }),
    refetchInterval: 15000,
  });

  const { data: myApprovals } = useQuery({
    queryKey: ['withdrawals', 'my-approvals'],
    queryFn: withdrawalsService.myApprovals,
    enabled: perms.canApproveWithdrawals,
    refetchInterval: 15000,
  });

  const { data: wallets } = useQuery({
    queryKey: ['wallets', groupId],
    queryFn: () => financeService.groupWallets(groupId!),
    enabled: !!groupId,
  });

  const createForm = useForm<WithdrawForm>({ resolver: zodResolver(withdrawSchema) });
  const approveForm = useForm<{ token: string }>({ resolver: zodResolver(approveSchema) });
  const rejectForm = useForm<{ token: string; reason: string }>({ resolver: zodResolver(rejectSchema) });

  const createMutation = useMutation({
    mutationFn: (data: any) => withdrawalsService.create({ ...data, budgetBreakdown: { [data.purpose]: data.amount } }),
    onSuccess: (res) => {
      toast.success(res.message || 'Withdrawal request created — tokens sent to all members');
      qc.invalidateQueries({ queryKey: ['withdrawals'] });
      setShowCreateModal(false);
      createForm.reset();
    },
    onError: (e: any) => toast.error(e.response?.data?.message || 'Failed'),
  });

  const approveMutation = useMutation({
    mutationFn: ({ token }: { token: string }) => withdrawalsService.approve(token),
    onSuccess: (res) => {
      toast.success(`Approved! ${res.approvedCount}/${res.totalMembers} members have approved.`);
      qc.invalidateQueries({ queryKey: ['withdrawals'] });
      setShowApproveModal(null);
      approveForm.reset();
    },
    onError: (e: any) => toast.error(e.response?.data?.message || 'Invalid or expired token'),
  });

  const rejectMutation = useMutation({
    mutationFn: ({ token, reason }: { token: string; reason: string }) => withdrawalsService.reject(token, reason),
    onSuccess: () => {
      toast.success('Withdrawal rejected');
      qc.invalidateQueries({ queryKey: ['withdrawals'] });
      setShowApproveModal(null);
      rejectForm.reset();
    },
    onError: (e: any) => toast.error(e.response?.data?.message || 'Failed'),
  });

  const statusIcon = (status: string) => {
    if (status === 'COMPLETED') return <CheckCircle className="w-4 h-4 text-green-500" />;
    if (status === 'REJECTED' || status === 'BLOCKED') return <XCircle className="w-4 h-4 text-red-500" />;
    return <Clock className="w-4 h-4 text-yellow-500" />;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Withdrawals</h1>
          <p className="text-sm text-gray-500">Secure multi-member approval system</p>
        </div>
        {perms.canInitiateWithdrawals && (
          <button onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-gov-700 text-white text-sm font-medium rounded-lg hover:bg-gov-800">
            <Plus className="w-4 h-4" /> Request Withdrawal
          </button>
        )}
      </div>

      {/* My pending approvals banner */}
      {(myApprovals?.length ?? 0) > 0 && (
        <div className="bg-orange-50 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-800 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 text-orange-500" />
              <div>
                <p className="font-semibold text-orange-800 dark:text-orange-400">
                  {myApprovals?.length} withdrawal{myApprovals?.length !== 1 ? 's' : ''} awaiting your approval
                </p>
                <p className="text-sm text-orange-600">Check your email for your unique approval token</p>
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setShowApproveModal('approve')}
                className="px-3 py-1.5 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 flex items-center gap-1">
                <CheckCircle className="w-4 h-4" /> Approve
              </button>
              <button onClick={() => setShowApproveModal('reject')}
                className="px-3 py-1.5 bg-red-600 text-white text-sm font-medium rounded-lg hover:bg-red-700 flex items-center gap-1">
                <XCircle className="w-4 h-4" /> Reject
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Withdrawals list */}
      <div className="space-y-4">
        {withdrawals?.data?.map((w: any) => (
          <motion.div key={w.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                {statusIcon(w.status)}
                <div>
                  <p className="font-semibold text-gray-900 dark:text-white">{formatCurrency(w.amount)}</p>
                  <p className="text-sm text-gray-500">{w.purpose}</p>
                </div>
              </div>
              <StatusBadge status={w.status} />
            </div>

            {/* Approval progress */}
            <div className="mb-3">
              <div className="flex justify-between text-xs text-gray-500 mb-1.5">
                <span>Member Approvals</span>
                <span>{w.approvedCount}/{w.totalMembers}</span>
              </div>
              <div className="flex gap-1">
                {Array.from({ length: w.totalMembers }).map((_, i) => (
                  <div key={i} className={`flex-1 h-2 rounded-full ${i < w.approvedCount ? 'bg-green-500' : i < w.approvedCount + w.rejectedCount ? 'bg-red-400' : 'bg-gray-200 dark:bg-gray-700'}`} />
                ))}
              </div>
              <div className="flex gap-4 text-xs text-gray-500 mt-1">
                <span className="text-green-600">{w.approvedCount} approved</span>
                {w.rejectedCount > 0 && <span className="text-red-500">{w.rejectedCount} rejected</span>}
                <span>{w.pendingCount} pending</span>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-gray-400">
              <span>Ref: {w.referenceNo?.slice(0, 16)}… · {formatRelative(w.createdAt)}</span>
              {w.approvalDeadline && (
                <span className={new Date(w.approvalDeadline) < new Date() ? 'text-red-500' : ''}>
                  Deadline: {formatDate(w.approvalDeadline)}
                </span>
              )}
            </div>
          </motion.div>
        ))}
        {!withdrawals?.data?.length && (
          <div className="py-12 text-center text-gray-400 bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800">
            <ArrowDownCircle className="w-10 h-10 mx-auto mb-3 opacity-40" />
            <p>No withdrawal requests yet</p>
          </div>
        )}
      </div>

      {/* Create withdrawal modal */}
      <AnimatePresence>
        {showCreateModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }} exit={{ scale: 0.95 }}
              className="bg-white dark:bg-gray-900 rounded-xl p-6 w-full max-w-md shadow-xl">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-5">Request Withdrawal</h2>
              <form onSubmit={createForm.handleSubmit((d) => createMutation.mutate(d))} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Wallet *</label>
                  <select {...createForm.register('walletId')} className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 outline-none focus:ring-2 focus:ring-gov-500">
                    <option value="">Select wallet</option>
                    {wallets?.map((w: any) => (
                      <option key={w.id} value={w.id}>Balance: {formatCurrency(w.balance)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Amount (UGX) *</label>
                  <input {...createForm.register('amount', { valueAsNumber: true })} type="number" className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 outline-none focus:ring-2 focus:ring-gov-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Purpose *</label>
                  <textarea {...createForm.register('purpose')} rows={3} placeholder="Describe the purpose of this withdrawal..." className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 outline-none focus:ring-2 focus:ring-gov-500 resize-none" />
                </div>
                <div className="p-3 bg-yellow-50 dark:bg-yellow-950/20 rounded-lg border border-yellow-200">
                  <p className="text-xs text-yellow-700 dark:text-yellow-400 flex items-start gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                    All group members will receive a unique encrypted approval token via email. The withdrawal will only proceed when ALL members approve.
                  </p>
                </div>
                <div className="flex gap-3 justify-end pt-2">
                  <button type="button" onClick={() => setShowCreateModal(false)} className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm">Cancel</button>
                  <button type="submit" disabled={createMutation.isPending} className="px-4 py-2 bg-gov-700 text-white text-sm font-medium rounded-lg disabled:opacity-50">
                    {createMutation.isPending ? 'Submitting…' : 'Submit Request'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Approve modal */}
      <AnimatePresence>
        {showApproveModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }} exit={{ scale: 0.95 }}
              className="bg-white dark:bg-gray-900 rounded-xl p-6 w-full max-w-md shadow-xl">
              <div className="flex items-center gap-3 mb-5">
                <div className={`p-2 rounded-full ${showApproveModal === 'approve' ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-500'}`}>
                  {showApproveModal === 'approve' ? <CheckCircle className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
                </div>
                <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                  {showApproveModal === 'approve' ? 'Approve Withdrawal' : 'Reject Withdrawal'}
                </h2>
              </div>

              {showApproveModal === 'approve' ? (
                <form onSubmit={approveForm.handleSubmit((d) => approveMutation.mutate(d))} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 flex items-center gap-1.5">
                      <Key className="w-4 h-4" /> Your Approval Token *
                    </label>
                    <input {...approveForm.register('token')} placeholder="Paste your unique token from email" className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg text-sm font-mono bg-white dark:bg-gray-800 outline-none focus:ring-2 focus:ring-green-500" />
                    <p className="text-xs text-gray-400 mt-1">Single-use encrypted token from your email</p>
                  </div>
                  <div className="flex gap-3 justify-end">
                    <button type="button" onClick={() => setShowApproveModal(null)} className="px-4 py-2 border border-gray-300 rounded-lg text-sm">Cancel</button>
                    <button type="submit" disabled={approveMutation.isPending} className="px-4 py-2 bg-green-600 text-white text-sm font-medium rounded-lg disabled:opacity-50">
                      {approveMutation.isPending ? 'Approving…' : 'Approve'}
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={rejectForm.handleSubmit((d) => rejectMutation.mutate(d))} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 flex items-center gap-1.5">
                      <Key className="w-4 h-4" /> Your Approval Token *
                    </label>
                    <input {...rejectForm.register('token')} placeholder="Paste your unique token" className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg text-sm font-mono bg-white dark:bg-gray-800 outline-none focus:ring-2 focus:ring-red-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Reason for rejection *</label>
                    <textarea {...rejectForm.register('reason')} rows={2} className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 outline-none focus:ring-2 focus:ring-red-500 resize-none" />
                  </div>
                  <div className="flex gap-3 justify-end">
                    <button type="button" onClick={() => setShowApproveModal(null)} className="px-4 py-2 border border-gray-300 rounded-lg text-sm">Cancel</button>
                    <button type="submit" disabled={rejectMutation.isPending} className="px-4 py-2 bg-red-600 text-white text-sm font-medium rounded-lg disabled:opacity-50">
                      {rejectMutation.isPending ? 'Rejecting…' : 'Reject Withdrawal'}
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
