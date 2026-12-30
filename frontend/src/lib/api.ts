import type {
  CreateLeadRequest,
  CreateLeadResponse,
  Lead,
  LeadStatsResponse,
  LeadStatus,
  LoginResponse,
  PagedLeadsResponse,
  ResyncLeadRequest,
  ResyncLeadResponse,
  UpdateLeadRequest,
} from '../types/lead';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
const AUTH_STORAGE_KEY = 'project_ntfy_auth';

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function getStoredAuth(): LoginResponse | null {
  try {
    const raw = sessionStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LoginResponse;
    if (!parsed.token || new Date(parsed.expiresAtUtc).getTime() <= Date.now()) {
      sessionStorage.removeItem(AUTH_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    sessionStorage.removeItem(AUTH_STORAGE_KEY);
    return null;
  }
}

export function setStoredAuth(auth: LoginResponse): void {
  sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(auth));
}

export function clearStoredAuth(): void {
  sessionStorage.removeItem(AUTH_STORAGE_KEY);
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  requiresAuth = false,
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (requiresAuth) {
    const auth = getStoredAuth();
    if (auth?.token) {
      headers.set('Authorization', `Bearer ${auth.token}`);
    }
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 401 && requiresAuth) {
    clearStoredAuth();
    window.dispatchEvent(new Event('ntfy:unauthorized'));
    throw new ApiError('Your session has expired. Please sign in again.', 401);
  }

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const errorData = (await response.json()) as {
        error?: string;
        title?: string;
        errors?: Record<string, string[]>;
      };
      if (errorData.error) {
        message = errorData.error;
      } else if (errorData.errors) {
        const firstField = Object.values(errorData.errors)[0];
        if (firstField?.[0]) {
          message = firstField[0];
        }
      } else if (errorData.title) {
        message = errorData.title;
      }
    } catch {
      // Fallback to default message
    }

    if (response.status === 429) {
      message = 'Too many requests. Please wait a minute and try again.';
    }

    throw new ApiError(message, response.status);
  }

  return (await response.json()) as T;
}

export function submitLead(payload: CreateLeadRequest): Promise<CreateLeadResponse> {
  return request<CreateLeadResponse>('/api/leads', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function loginAdmin(email: string, password: string): Promise<LoginResponse> {
  return request<LoginResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export interface LeadFilterParams {
  status?: LeadStatus | '';
  search?: string;
  fromDate?: string;
  toDate?: string;
  page?: number;
  pageSize?: number;
}

function buildQuery(params: LeadFilterParams): string {
  const sp = new URLSearchParams();
  if (params.status) sp.set('status', params.status);
  if (params.search?.trim()) sp.set('search', params.search.trim());
  if (params.fromDate) sp.set('fromDate', params.fromDate);
  if (params.toDate) sp.set('toDate', params.toDate);
  if (params.page) sp.set('page', String(params.page));
  if (params.pageSize) sp.set('pageSize', String(params.pageSize));
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export function fetchLeads(params: LeadFilterParams = {}): Promise<PagedLeadsResponse> {
  return request<PagedLeadsResponse>(`/api/leads${buildQuery(params)}`, {}, true);
}

export function fetchLeadById(id: string): Promise<Lead> {
  return request<Lead>(`/api/leads/${encodeURIComponent(id)}`, {}, true);
}

export function updateLead(id: string, payload: UpdateLeadRequest): Promise<Lead> {
  return request<Lead>(
    `/api/leads/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
    true,
  );
}

export function resyncLead(
  id: string,
  payload: ResyncLeadRequest = {},
): Promise<ResyncLeadResponse> {
  return request<ResyncLeadResponse>(
    `/api/leads/${encodeURIComponent(id)}/resync`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    true,
  );
}

export function fetchLeadStats(): Promise<LeadStatsResponse> {
  return request<LeadStatsResponse>('/api/leads/stats', {}, true);
}

export async function downloadLeadsCsv(params: LeadFilterParams = {}): Promise<void> {
  const auth = getStoredAuth();
  const headers = new Headers();
  if (auth?.token) {
    headers.set('Authorization', `Bearer ${auth.token}`);
  }

  const response = await fetch(`${API_BASE}/api/leads/export${buildQuery(params)}`, {
    headers,
  });

  if (response.status === 401) {
    clearStoredAuth();
    window.dispatchEvent(new Event('ntfy:unauthorized'));
    throw new ApiError('Your session has expired. Please sign in again.', 401);
  }

  if (!response.ok) {
    throw new ApiError('Failed to export leads CSV.', response.status);
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const disposition = response.headers.get('Content-Disposition');
  const match = disposition?.match(/filename="?([^"]+)"?/i);
  link.href = url;
  link.download = match?.[1] || `leads-export-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
