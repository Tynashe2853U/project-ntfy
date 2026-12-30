export type LeadStatus =
  | 'New'
  | 'Contacted'
  | 'PendingDocs'
  | 'Approved'
  | 'Declined';

export const ALL_LEAD_STATUSES: LeadStatus[] = [
  'New',
  'Contacted',
  'PendingDocs',
  'Approved',
  'Declined',
];

export interface Lead {
  id: string;
  referenceId: string;
  fullName: string;
  phone: string;
  email: string;
  requestedAmount: number;
  purpose: string;
  notes: string | null;
  status: LeadStatus;
  assignedTo: string | null;
  internalNotes: string | null;
  createdAt: string;
  updatedAt: string;
  ntfySent: boolean;
  sheetSynced: boolean;
}

export interface CreateLeadRequest {
  fullName: string;
  phone: string;
  email: string;
  requestedAmount: number;
  purpose: string;
  notes?: string;
  website?: string;
}

export interface CreateLeadResponse {
  id: string;
  referenceId: string;
  status: LeadStatus;
  createdAt: string;
  message: string;
}

export interface UpdateLeadRequest {
  status?: LeadStatus;
  assignedTo?: string;
  internalNotes?: string;
}

export interface ResyncLeadRequest {
  retryNtfy?: boolean;
  retrySheet?: boolean;
}

export interface ResyncLeadResponse {
  lead: Lead;
  ntfyAttempted: boolean;
  sheetAttempted: boolean;
}

export interface PagedLeadsResponse {
  items: Lead[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface LeadStatsResponse {
  totalLeads: number;
  leadsToday: number;
  contactedToday: number;
  totalRequestedValue: number;
  averageResponseTimeMinutes: number | null;
  countsByStatus: Record<LeadStatus, number>;
}

export interface AdminUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
}

export interface LoginResponse {
  token: string;
  expiresAtUtc: string;
  user: AdminUser;
}
