// src/hooks/use-auth.ts
'use client';
import { useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { useAuthStore } from '@/store/auth.store';
import { authService } from '@/services/auth.service';
import { wsService } from '@/services/websocket.service';
import { hasRole, getUserRoles } from '@/lib/utils';

export function useAuth() {
  const store = useAuthStore();
  const router = useRouter();
  const qc = useQueryClient();

  const loginMutation = useMutation({
    mutationFn: ({ email, password }: { email: string; password: string }) =>
      authService.login(email, password),
    onSuccess: (data) => {
      store.setAuth(data.user, data.accessToken, data.refreshToken);
      wsService.connect(data.accessToken);
      toast.success(`Welcome, ${data.user.firstName}!`);
      const roles = getUserRoles(data.user);
      if (roles.includes('SUPER_ADMIN') || roles.includes('GOVERNMENT_ADMIN')) {
        router.push('/admin');
      } else if (roles.includes('MINISTRY_OFFICER') || roles.includes('DISTRICT_OFFICER')) {
        router.push('/government');
      } else if (roles.includes('GROUP_LEADER')) {
        router.push('/leader');
      } else {
        router.push('/member');
      }
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || 'Invalid credentials');
    },
  });

  const logoutMutation = useMutation({
    mutationFn: () => authService.logout(store.refreshToken ?? undefined),
    onSettled: () => {
      wsService.disconnect();
      qc.clear();
      store.logout();
    },
  });

  return {
    user: store.user,
    isAuthenticated: store.isAuthenticated,
    isAdmin: hasRole(store.user, 'SUPER_ADMIN', 'GOVERNMENT_ADMIN'),
    roles: getUserRoles(store.user),
    login: loginMutation.mutate,
    isLoggingIn: loginMutation.isPending,
    logout: logoutMutation.mutate,
    isLoggingOut: logoutMutation.isPending,
    hasRole: (...roles: string[]) => hasRole(store.user, ...roles),
  };
}

export function usePermissions() {
  const { user } = useAuthStore();
  const roles = getUserRoles(user);
  return {
    canManageGrants: roles.some((r) => ['SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'MINISTRY_OFFICER'].includes(r)),
    canApproveApplications: roles.some((r) => ['SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'MINISTRY_OFFICER', 'DISTRICT_OFFICER'].includes(r)),
    canManageUsers: roles.some((r) => ['SUPER_ADMIN', 'GOVERNMENT_ADMIN'].includes(r)),
    canManageCategories: roles.some((r) => ['SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'MINISTRY_OFFICER'].includes(r)),
    canDisburse: roles.some((r) => ['SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'FINANCIAL_OFFICER'].includes(r)),
    canViewAudit: roles.some((r) => ['SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'AUDITOR'].includes(r)),
    canSubmitApplications: roles.includes('GROUP_LEADER'),
    canInitiateWithdrawals: roles.includes('GROUP_LEADER'),
    canApproveWithdrawals: roles.some((r) => ['GROUP_LEADER', 'GROUP_MEMBER'].includes(r)),
    canUploadEvidence: roles.some((r) => ['GROUP_LEADER', 'GROUP_MEMBER'].includes(r)),
    isGroupMember: roles.some((r) => ['GROUP_LEADER', 'GROUP_MEMBER'].includes(r)),
    roles,
  };
}
