// src/services/api.service.ts
import api from '@/lib/api-client';
import { buildQueryString } from '@/lib/utils';

// ── Categories ──────────────────────────────────────────────────
export const categoriesService = {
  list: (params?: any) => api.get(`/categories${buildQueryString(params || {})}`).then((r) => r.data.data),
  tree: () => api.get('/categories/tree').then((r) => r.data.data),
  get: (id: string) => api.get(`/categories/${id}`).then((r) => r.data.data),
  create: (data: any) => api.post('/categories', data).then((r) => r.data.data),
  update: (id: string, data: any) => api.put(`/categories/${id}`, data).then((r) => r.data.data),
  toggleStatus: (id: string) => api.patch(`/categories/${id}/toggle-status`).then((r) => r.data.data),
  delete: (id: string) => api.delete(`/categories/${id}`).then((r) => r.data.data),
};

// ── Users ────────────────────────────────────────────────────────
export const usersService = {
  list: (params?: any) => api.get(`/users${buildQueryString(params || {})}`).then((r) => r.data.data),
  get: (id: string) => api.get(`/users/${id}`).then((r) => r.data.data),
  assignRole: (id: string, role: string) => api.post(`/users/${id}/roles`, { role }).then((r) => r.data.data),
  removeRole: (id: string, role: string) => api.delete(`/users/${id}/roles/${role}`).then((r) => r.data.data),
  suspend: (id: string, reason: string) => api.patch(`/users/${id}/suspend`, { reason }).then((r) => r.data.data),
  activate: (id: string) => api.patch(`/users/${id}/activate`).then((r) => r.data.data),
  blacklist: (id: string, reason: string) => api.patch(`/users/${id}/blacklist`, { reason }).then((r) => r.data.data),
  loginHistory: (id: string) => api.get(`/users/${id}/login-history`).then((r) => r.data.data),
};

// ── Groups ───────────────────────────────────────────────────────
export const groupsService = {
  list: (params?: any) => api.get(`/groups${buildQueryString(params || {})}`).then((r) => r.data.data),
  get: (id: string) => api.get(`/groups/${id}`).then((r) => r.data.data),
  create: (data: any) => api.post('/groups', data).then((r) => r.data.data),
  update: (id: string, data: any) => api.put(`/groups/${id}`, data).then((r) => r.data.data),
  verify: (id: string) => api.patch(`/groups/${id}/verify`).then((r) => r.data.data),
  suspend: (id: string, reason: string) => api.patch(`/groups/${id}/suspend`, { reason }).then((r) => r.data.data),
  blacklist: (id: string, reason: string) => api.patch(`/groups/${id}/blacklist`, { reason }).then((r) => r.data.data),
  assignLeader: (id: string, userId: string) => api.patch(`/groups/${id}/leader`, { userId }).then((r) => r.data.data),
  addMember: (id: string, userId: string) => api.post(`/groups/${id}/members`, { userId }).then((r) => r.data.data),
  removeMember: (id: string, memberId: string, reason: string) =>
    api.delete(`/groups/${id}/members/${memberId}`, { data: { reason } }).then((r) => r.data.data),
  memberHistory: (id: string) => api.get(`/groups/${id}/member-history`).then((r) => r.data.data),
  scores: (id: string) => api.get(`/groups/${id}/scores`).then((r) => r.data.data),
};

// ── Grants ───────────────────────────────────────────────────────
export const grantsService = {
  list: (params?: any) => api.get(`/grants${buildQueryString(params || {})}`).then((r) => r.data.data),
  get: (id: string) => api.get(`/grants/${id}`).then((r) => r.data.data),
  create: (data: any) => api.post('/grants', data).then((r) => r.data.data),
  update: (id: string, data: any) => api.put(`/grants/${id}`, data).then((r) => r.data.data),
  publish: (id: string) => api.patch(`/grants/${id}/publish`).then((r) => r.data.data),
  close: (id: string) => api.patch(`/grants/${id}/close`).then((r) => r.data.data),
  cancel: (id: string) => api.patch(`/grants/${id}/cancel`).then((r) => r.data.data),
  stats: (id: string) => api.get(`/grants/${id}/stats`).then((r) => r.data.data),
};

// ── Applications ─────────────────────────────────────────────────
export const applicationsService = {
  list: (params?: any) => api.get(`/applications${buildQueryString(params || {})}`).then((r) => r.data.data),
  get: (id: string) => api.get(`/applications/${id}`).then((r) => r.data.data),
  create: (data: any) => api.post('/applications', data).then((r) => r.data.data),
  submit: (id: string) => api.patch(`/applications/${id}/submit`).then((r) => r.data.data),
  review: (id: string, data: { score: number; notes: string }) =>
    api.patch(`/applications/${id}/review`, data).then((r) => r.data.data),
  approve: (id: string) => api.patch(`/applications/${id}/approve`).then((r) => r.data.data),
  reject: (id: string, reason: string) =>
    api.patch(`/applications/${id}/reject`, { reason }).then((r) => r.data.data),
};

// ── Projects ─────────────────────────────────────────────────────
export const projectsService = {
  list: (params?: any) => api.get(`/projects${buildQueryString(params || {})}`).then((r) => r.data.data),
  get: (id: string) => api.get(`/projects/${id}`).then((r) => r.data.data),
  updateStatus: (id: string, data: any) => api.patch(`/projects/${id}/status`, data).then((r) => r.data.data),
  updateCompletion: (id: string, completionPct: number) =>
    api.patch(`/projects/${id}/completion`, { completionPct }).then((r) => r.data.data),
  inactive: (days?: number) =>
    api.get(`/projects/inactive${days ? `?days=${days}` : ''}`).then((r) => r.data.data),
  createMilestone: (id: string, data: any) => api.post(`/projects/${id}/milestones`, data).then((r) => r.data.data),
  getMilestones: (id: string) => api.get(`/projects/${id}/milestones`).then((r) => r.data.data),
  updateMilestone: (milestoneId: string, data: any) =>
    api.patch(`/projects/milestones/${milestoneId}`, data).then((r) => r.data.data),
  releaseFunding: (milestoneId: string) =>
    api.patch(`/projects/milestones/${milestoneId}/release-funding`).then((r) => r.data.data),
  uploadEvidence: (id: string, data: any) => api.post(`/projects/${id}/evidence`, data).then((r) => r.data.data),
  getEvidence: (id: string, params?: any) =>
    api.get(`/projects/${id}/evidence${buildQueryString(params || {})}`).then((r) => r.data.data),
  verifyEvidence: (evidenceId: string) =>
    api.patch(`/projects/evidence/${evidenceId}/verify`).then((r) => r.data.data),
};

// ── Withdrawals ──────────────────────────────────────────────────
export const withdrawalsService = {
  list: (params?: any) => api.get(`/withdrawals${buildQueryString(params || {})}`).then((r) => r.data.data),
  get: (id: string) => api.get(`/withdrawals/${id}`).then((r) => r.data.data),
  create: (data: any) => api.post('/withdrawals', data).then((r) => r.data.data),
  myApprovals: () => api.get('/withdrawals/my-approvals').then((r) => r.data.data),
  approve: (token: string) => api.post('/withdrawals/approve', { token }).then((r) => r.data.data),
  reject: (token: string, reason: string) =>
    api.post('/withdrawals/reject', { token, reason }).then((r) => r.data.data),
};

// ── Finance ──────────────────────────────────────────────────────
export const financeService = {
  summary: () => api.get('/finance/summary').then((r) => r.data.data),
  getWallet: (id: string) => api.get(`/finance/wallets/${id}`).then((r) => r.data.data),
  getTransactions: (walletId: string, params?: any) =>
    api.get(`/finance/wallets/${walletId}/transactions${buildQueryString(params || {})}`).then((r) => r.data.data),
  groupWallets: (groupId: string) => api.get(`/finance/groups/${groupId}/wallets`).then((r) => r.data.data),
  ledger: (groupId: string, params?: any) =>
    api.get(`/finance/groups/${groupId}/ledger${buildQueryString(params || {})}`).then((r) => r.data.data),
  budgetAnalysis: (groupId: string) =>
    api.get(`/finance/groups/${groupId}/budget-analysis`).then((r) => r.data.data),
  disburse: (data: any) => api.post('/finance/disburse', data).then((r) => r.data.data),
  generatePRN: (data: any) => api.post('/finance/prn', data).then((r) => r.data.data),
  getPRN: (prn: string) => api.get(`/finance/prn/${prn}`).then((r) => r.data.data),
};

// ── Notifications ────────────────────────────────────────────────
export const notificationsService = {
  list: (params?: any) =>
    api.get(`/notifications${buildQueryString(params || {})}`).then((r) => r.data.data),
  unreadCount: () => api.get('/notifications/unread-count').then((r) => r.data.data),
  markRead: (id: string) => api.patch(`/notifications/${id}/read`).then((r) => r.data.data),
  markAllRead: () => api.patch('/notifications/read-all').then((r) => r.data.data),
};

// ── Analytics ────────────────────────────────────────────────────
export const analyticsService = {
  dashboard: () => api.get('/analytics/dashboard').then((r) => r.data.data),
  district: (id: string) => api.get(`/analytics/district/${id}`).then((r) => r.data.data),
  rankings: (params?: any) =>
    api.get(`/analytics/group-rankings${buildQueryString(params || {})}`).then((r) => r.data.data),
  grantUtilization: (grantId?: string) =>
    api.get(`/analytics/grant-utilization${grantId ? `?grantId=${grantId}` : ''}`).then((r) => r.data.data),
  fraudReport: () => api.get('/analytics/fraud-report').then((r) => r.data.data),
  economicImpact: () => api.get('/analytics/economic-impact').then((r) => r.data.data),
};

// ── Audit ────────────────────────────────────────────────────────
export const auditService = {
  list: (params?: any) => api.get(`/audit${buildQueryString(params || {})}`).then((r) => r.data.data),
  entityHistory: (type: string, id: string) =>
    api.get(`/audit/${type}/${id}`).then((r) => r.data.data),
};

// ── Fraud ────────────────────────────────────────────────────────
export const fraudService = {
  flags: (params?: any) => api.get(`/fraud/flags${buildQueryString(params || {})}`).then((r) => r.data.data),
  checkGroup: (id: string) => api.post(`/fraud/check/group/${id}`).then((r) => r.data.data),
  checkUser: (id: string) => api.post(`/fraud/check/user/${id}`).then((r) => r.data.data),
  resolveFlag: (id: string, resolution: string) =>
    api.patch(`/fraud/flags/${id}/resolve`, { resolution }).then((r) => r.data.data),
};
