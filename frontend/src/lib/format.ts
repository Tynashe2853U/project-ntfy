import type { LeadStatus } from '../types/lead';

export const STATUS_LABELS: Record<LeadStatus, string> = {
  New: 'New',
  Contacted: 'Contacted',
  PendingDocs: 'Pending Docs',
  Approved: 'Approved',
  Declined: 'Declined',
};

export const STATUS_BADGE_CLASSES: Record<LeadStatus, string> = {
  New: 'bg-amber-100 text-amber-900 ring-1 ring-inset ring-amber-300',
  Contacted: 'bg-sky-100 text-sky-900 ring-1 ring-inset ring-sky-300',
  PendingDocs: 'bg-violet-100 text-violet-900 ring-1 ring-inset ring-violet-300',
  Approved: 'bg-emerald-100 text-emerald-900 ring-1 ring-inset ring-emerald-300',
  Declined: 'bg-rose-100 text-rose-900 ring-1 ring-inset ring-rose-300',
};

export function formatCurrency(amount: number): string {
  const formatted = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 0,
  }).format(amount);
  return `R ${formatted}`;
}

export function formatRelativeTime(isoDate: string): string {
  const timestamp = new Date(isoDate).getTime();
  if (Number.isNaN(timestamp)) {
    return isoDate;
  }

  const diffSeconds = Math.floor((Date.now() - timestamp) / 1000);
  if (diffSeconds < 45) return 'Just now';

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) {
    return `${diffMinutes} ${diffMinutes === 1 ? 'min' : 'mins'} ago`;
  }

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return `${diffHours} ${diffHours === 1 ? 'hr' : 'hrs'} ago`;
  }

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) {
    return `${diffDays} ${diffDays === 1 ? 'day' : 'days'} ago`;
  }

  return new Intl.DateTimeFormat('en-ZA', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(timestamp));
}

export function formatDateTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return isoDate;
  }

  return new Intl.DateTimeFormat('en-ZA', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function buildTelHref(phone: string): string {
  const sanitized = phone.replace(/[^+\d]/g, '');
  return `tel:${sanitized}`;
}

export function buildWhatsAppHref(phone: string, prefillMessage?: string): string {
  let digits = phone.replace(/\D/g, '');
  if (digits.length === 10 && digits.startsWith('0')) {
    digits = `27${digits.slice(1)}`;
  }

  const base = `https://wa.me/${digits}`;
  if (!prefillMessage) {
    return base;
  }

  return `${base}?text=${encodeURIComponent(prefillMessage)}`;
}
