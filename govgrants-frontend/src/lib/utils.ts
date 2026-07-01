// src/lib/utils.ts
import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format, formatDistanceToNow } from 'date-fns';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number, currency = 'UGX'): string {
  return new Intl.NumberFormat('en-UG', {
    style: 'currency', currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('en').format(n);
}

export function formatDate(date: string | Date): string {
  return format(new Date(date), 'MMM d, yyyy');
}

export function formatDateTime(date: string | Date): string {
  return format(new Date(date), 'MMM d, yyyy HH:mm');
}

export function formatRelative(date: string | Date): string {
  return formatDistanceToNow(new Date(date), { addSuffix: true });
}

export function getInitials(firstName: string, lastName: string): string {
  return `${firstName[0]}${lastName[0]}`.toUpperCase();
}

export function getRiskColor(level: string): string {
  return {
    LOW: 'text-green-600 bg-green-50 border-green-200',
    MEDIUM: 'text-yellow-600 bg-yellow-50 border-yellow-200',
    HIGH: 'text-orange-600 bg-orange-50 border-orange-200',
    CRITICAL: 'text-red-600 bg-red-50 border-red-200',
  }[level] ?? 'text-gray-600 bg-gray-50';
}

export function getStatusColor(status: string): string {
  const map: Record<string, string> = {
    ACTIVE: 'text-green-700 bg-green-50 border-green-200',
    PENDING: 'text-yellow-700 bg-yellow-50 border-yellow-200',
    PENDING_APPROVAL: 'text-yellow-700 bg-yellow-50 border-yellow-200',
    APPROVED: 'text-green-700 bg-green-50 border-green-200',
    REJECTED: 'text-red-700 bg-red-50 border-red-200',
    SUSPENDED: 'text-orange-700 bg-orange-50 border-orange-200',
    COMPLETED: 'text-blue-700 bg-blue-50 border-blue-200',
    OPEN: 'text-green-700 bg-green-50 border-green-200',
    CLOSED: 'text-gray-700 bg-gray-50 border-gray-200',
    DRAFT: 'text-gray-700 bg-gray-50 border-gray-200',
    IN_PROGRESS: 'text-blue-700 bg-blue-50 border-blue-200',
    BLOCKED: 'text-red-700 bg-red-50 border-red-200',
    BLACKLISTED: 'text-red-700 bg-red-50 border-red-200',
    CANCELLED: 'text-gray-700 bg-gray-50 border-gray-200',
  };
  return map[status] ?? 'text-gray-700 bg-gray-50 border-gray-200';
}

export function percentageToColor(pct: number): string {
  if (pct >= 75) return 'text-green-600';
  if (pct >= 50) return 'text-yellow-600';
  if (pct >= 25) return 'text-orange-600';
  return 'text-red-600';
}

export function truncate(str: string, len = 50): string {
  return str.length > len ? str.slice(0, len) + '…' : str;
}

export function getUserRoles(user: any): string[] {
  return user?.roles?.map((r: any) => r.role?.name || r) ?? [];
}

export function hasRole(user: any, ...roles: string[]): boolean {
  const userRoles = getUserRoles(user);
  return roles.some((r) => userRoles.includes(r));
}

export function isAdmin(user: any): boolean {
  return hasRole(user, 'SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'MINISTRY_OFFICER');
}

export function buildQueryString(params: Record<string, any>): string {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') q.append(k, String(v));
  });
  return q.toString() ? `?${q.toString()}` : '';
}
