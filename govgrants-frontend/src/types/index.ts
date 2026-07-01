// src/types/index.ts

export type Role =
  | 'SUPER_ADMIN' | 'GOVERNMENT_ADMIN' | 'MINISTRY_OFFICER'
  | 'DISTRICT_OFFICER' | 'AUDITOR' | 'FINANCIAL_OFFICER'
  | 'GROUP_LEADER' | 'GROUP_MEMBER';

export interface User {
  id: string;
  email: string;
  phone?: string;
  firstName: string;
  lastName: string;
  nationalId?: string;
  profilePhotoUrl?: string;
  status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' | 'BLACKLISTED' | 'PENDING_VERIFICATION';
  roles: Array<{ role: { name: Role } }>;
  fraudRiskLevel?: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  districtId?: string;
  groupMembership?: { group: { id: string; name: string; status: string } };
}

export interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

export interface Category {
  id: string;
  name: string;
  code: string;
  description?: string;
  parentId?: string;
  isActive: boolean;
  sortOrder: number;
  parent?: Category;
  children?: Category[];
  _count?: { groups: number };
}

export interface Group {
  id: string;
  name: string;
  registrationNo?: string;
  categoryId: string;
  districtId?: string;
  leaderId?: string;
  description?: string;
  status: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'DISSOLVED' | 'BLACKLISTED';
  verifiedAt?: string;
  accountabilityScore: number;
  transparencyScore: number;
  participationScore: number;
  completionRate: number;
  grantEfficiencyScore: number;
  fraudRiskScore: number;
  fraudRiskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  isBlacklisted: boolean;
  category?: Category;
  leader?: Partial<User>;
  members?: GroupMember[];
  _count?: { members: number; applications: number };
}

export interface GroupMember {
  id: string;
  userId: string;
  groupId: string;
  joinedAt: string;
  user: Partial<User>;
}

export interface Grant {
  id: string;
  title: string;
  description: string;
  totalBudget: number;
  allocatedBudget: number;
  disbursedAmount: number;
  minimumAmount?: number;
  maximumAmount?: number;
  status: 'DRAFT' | 'PUBLISHED' | 'OPEN' | 'CLOSED' | 'COMPLETED' | 'CANCELLED';
  openDate?: string;
  closeDate?: string;
  eligibilityRules?: Record<string, any>;
  categories?: Array<{ category: Category }>;
  district?: { id: string; name: string };
  creator?: Partial<User>;
  _count?: { applications: number };
}

export interface Application {
  id: string;
  referenceNo: string;
  grantId: string;
  groupId: string;
  submittedBy: string;
  status: 'DRAFT' | 'SUBMITTED' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED' | 'WAITLISTED' | 'WITHDRAWN';
  proposalTitle: string;
  proposalSummary: string;
  requestedAmount: number;
  budgetBreakdown: Record<string, number>;
  reviewScore?: number;
  fraudRiskScore: number;
  grant?: Grant;
  group?: Group;
  submitter?: Partial<User>;
  project?: Project;
  createdAt: string;
  submittedAt?: string;
}

export interface Project {
  id: string;
  applicationId: string;
  title: string;
  description?: string;
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'ON_HOLD' | 'COMPLETED' | 'CANCELLED' | 'OVERDUE';
  totalBudget: number;
  spentAmount: number;
  completionPct: number;
  startDate?: string;
  expectedEndDate?: string;
  latitude?: number;
  longitude?: number;
  address?: string;
  milestones?: Milestone[];
  evidence?: Evidence[];
}

export interface Milestone {
  id: string;
  projectId: string;
  title: string;
  description?: string;
  sequenceNo: number;
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'OVERDUE' | 'CANCELLED';
  budgetAllocation: number;
  spentAmount: number;
  completionPct: number;
  dueDate?: string;
  completedAt?: string;
  fundingReleased: boolean;
}

export interface Evidence {
  id: string;
  projectId: string;
  milestoneId?: string;
  title: string;
  description?: string;
  fileUrl: string;
  fileType: string;
  mimeType: string;
  latitude?: number;
  longitude?: number;
  capturedAt?: string;
  isVerified: boolean;
  createdAt: string;
}

export interface Wallet {
  id: string;
  groupId: string;
  balance: number;
  frozenBalance: number;
  totalReceived: number;
  totalWithdrawn: number;
  currency: string;
  isActive: boolean;
}

export interface Transaction {
  id: string;
  walletId: string;
  type: 'GRANT_DISBURSEMENT' | 'WITHDRAWAL' | 'REFUND' | 'PENALTY' | 'ADJUSTMENT';
  status: 'PENDING' | 'COMPLETED' | 'FAILED' | 'REVERSED';
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  reference?: string;
  description?: string;
  createdAt: string;
}

export interface WithdrawalRequest {
  id: string;
  referenceNo: string;
  walletId: string;
  initiatedBy: string;
  amount: number;
  purpose: string;
  budgetBreakdown: Record<string, number>;
  status: 'PENDING_APPROVAL' | 'PARTIALLY_APPROVED' | 'FULLY_APPROVED' | 'REJECTED' | 'PROCESSING' | 'COMPLETED' | 'CANCELLED' | 'BLOCKED';
  totalMembers: number;
  approvedCount: number;
  rejectedCount: number;
  pendingCount: number;
  allApproved: boolean;
  approvalDeadline: string;
  approvals?: Approval[];
  wallet?: Wallet & { group?: Group };
  initiator?: Partial<User>;
  createdAt: string;
}

export interface Approval {
  id: string;
  withdrawalId: string;
  memberId: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED';
  approvedAt?: string;
  rejectedAt?: string;
  rejectionReason?: string;
  tokenExpiresAt: string;
  member: Partial<User>;
}

export interface Notification {
  id: string;
  userId: string;
  title: string;
  body: string;
  type: string;
  channel: 'EMAIL' | 'SMS' | 'IN_APP' | 'WEBSOCKET';
  status: 'PENDING' | 'SENT' | 'DELIVERED' | 'READ' | 'FAILED';
  data?: Record<string, any>;
  readAt?: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  userId?: string;
  action: string;
  entityType: string;
  entityId?: string;
  oldValues?: Record<string, any>;
  newValues?: Record<string, any>;
  ipAddress?: string;
  createdAt: string;
  user?: Partial<User>;
}

export interface PaginatedResponse<T> {
  data: Array<T>;
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  timestamp: string;
}

export interface District {
  id: string;
  name: string;
  code: string;
  regionId: string;
}

export interface FraudFlag {
  id: string;
  groupId?: string;
  userId?: string;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  flagType: string;
  description: string;
  isActive: boolean;
  createdAt: string;
  group?: Partial<Group>;
}

export interface SystemDashboard {
  overview: {
    totalUsers: number;
    totalGroups: number;
    totalGrants: number;
    totalApplications: number;
    totalProjects: number;
    totalDisbursed: number;
    totalWithdrawn: number;
    activeWithdrawals: number;
    activeFraudFlags: number;
  };
  applicationsByStatus: Array<{ status: string; _count: number }>;
  projectsByStatus: Array<{ status: string; _count: number }>;
  groupsByCategory: Array<{ categoryId: string; _count: number }>;
}
