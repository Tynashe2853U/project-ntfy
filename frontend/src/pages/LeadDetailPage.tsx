import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ApiError, fetchLeadById, resyncLead, updateLead } from '../lib/api';
import {
  buildTelHref,
  buildWhatsAppHref,
  formatCurrency,
  formatDateTime,
  formatRelativeTime,
  STATUS_BADGE_CLASSES,
  STATUS_LABELS,
} from '../lib/format';
import { ALL_LEAD_STATUSES, type Lead, type LeadStatus } from '../types/lead';
import {
  BellIcon,
  PhoneIcon,
  RefreshIcon,
  SheetIcon,
  WhatsAppIcon,
} from '../components/Icons';

export default function LeadDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();

  const [lead, setLead] = useState<Lead | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Editable form state
  const [status, setStatus] = useState<LeadStatus>('New');
  const [assignedTo, setAssignedTo] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  // Resync state
  const [retryingNtfy, setRetryingNtfy] = useState(false);
  const [retryingSheet, setRetryingSheet] = useState(false);
  const [resyncMessage, setResyncMessage] = useState<string | null>(null);

  const loadLead = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchLeadById(id);
      setLead(data);
      setStatus(data.status);
      setAssignedTo(data.assignedTo ?? '');
      setInternalNotes(data.internalNotes ?? '');
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to load lead details.',
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadLead();
  }, [loadLead]);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!lead) return;

    setSaving(true);
    setSaveMessage(null);
    setError(null);

    try {
      const updated = await updateLead(lead.id, {
        status,
        assignedTo: assignedTo.trim(),
        internalNotes: internalNotes.trim(),
      });
      setLead(updated);
      setStatus(updated.status);
      setAssignedTo(updated.assignedTo ?? '');
      setInternalNotes(updated.internalNotes ?? '');
      setSaveMessage('Lead changes saved.');
      setTimeout(() => setSaveMessage(null), 3500);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to save changes.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleResync(target: 'ntfy' | 'sheet') {
    if (!lead) return;
    setResyncMessage(null);
    setError(null);

    if (target === 'ntfy') setRetryingNtfy(true);
    if (target === 'sheet') setRetryingSheet(true);

    try {
      const result = await resyncLead(lead.id, {
        retryNtfy: target === 'ntfy',
        retrySheet: target === 'sheet',
      });
      setLead(result.lead);

      if (target === 'ntfy') {
        setResyncMessage(
          result.lead.ntfySent
            ? 'ntfy push alert sent successfully.'
            : 'ntfy attempt finished, but delivery was not confirmed (check NTFY_* config/logs).',
        );
      } else {
        setResyncMessage(
          result.lead.sheetSynced
            ? 'Lead synced to Google Sheets successfully.'
            : 'Google Sheets sync attempt finished, but was not confirmed (check GOOGLE_SHEET_* config/logs).',
        );
      }
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to retry integration.',
      );
    } finally {
      setRetryingNtfy(false);
      setRetryingSheet(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      <header className="bg-slate-900 text-white sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link
            to="/admin"
            className="text-sm font-medium text-slate-200 hover:text-white transition-colors"
          >
            &larr; Back to Dashboard
          </Link>
          {lead && (
            <span className="font-mono text-xs bg-slate-800 px-2.5 py-1 rounded-lg text-slate-200">
              {lead.referenceId}
            </span>
          )}
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {error && (
          <div
            role="alert"
            className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800"
          >
            {error}
          </div>
        )}

        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-sm text-slate-500">
            Loading lead details...
          </div>
        ) : !lead ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
            <p className="text-base font-semibold text-slate-900">Lead not found</p>
            <Link
              to="/admin"
              className="mt-4 inline-flex rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              Return to Dashboard
            </Link>
          </div>
        ) : (
          <>
            {/* Lead Header Banner */}
            <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-2xl font-bold text-slate-900">
                    {lead.fullName}
                  </h1>
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_BADGE_CLASSES[lead.status]}`}
                  >
                    {STATUS_LABELS[lead.status]}
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate-600">
                  Requested{' '}
                  <span className="font-bold text-indigo-700">
                    {formatCurrency(lead.requestedAmount)}
                  </span>{' '}
                  for <span className="font-medium text-slate-800">{lead.purpose}</span>
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Submitted {formatRelativeTime(lead.createdAt)} ({formatDateTime(lead.createdAt)})
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  href={buildTelHref(lead.phone)}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 px-4 py-2.5 text-sm font-semibold text-white transition-colors"
                >
                  <PhoneIcon className="h-4 w-4" />
                  Call
                </a>
                <a
                  href={buildWhatsAppHref(
                    lead.phone,
                    `Hi ${lead.fullName}, regarding your loan inquiry (${lead.referenceId}) for ${formatCurrency(lead.requestedAmount)}.`,
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-white transition-colors"
                >
                  <WhatsAppIcon className="h-4 w-4" />
                  WhatsApp
                </a>
              </div>
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Column: Submission Details + Sync Status */}
              <div className="lg:col-span-5 space-y-6">
                <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                    Submission Details
                  </h2>
                  <dl className="space-y-3 text-sm">
                    <div>
                      <dt className="text-xs text-slate-500">Reference ID</dt>
                      <dd className="font-mono font-semibold text-slate-900">
                        {lead.referenceId}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Phone</dt>
                      <dd className="font-medium text-slate-900">{lead.phone}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Email</dt>
                      <dd>
                        <a
                          href={`mailto:${lead.email}`}
                          className="font-medium text-indigo-700 hover:underline break-all"
                        >
                          {lead.email}
                        </a>
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Requested Amount</dt>
                      <dd className="font-semibold text-slate-900">
                        {formatCurrency(lead.requestedAmount)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Loan Purpose</dt>
                      <dd className="font-medium text-slate-900">{lead.purpose}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Applicant Notes</dt>
                      <dd className="mt-1 rounded-xl bg-slate-50 border border-slate-200 p-3 text-slate-700 whitespace-pre-wrap">
                        {lead.notes || 'No additional notes provided.'}
                      </dd>
                    </div>
                  </dl>
                </section>

                {/* Sync Status & Manual Retry */}
                <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                    Integration Status
                  </h2>

                  {resyncMessage && (
                    <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs text-slate-700">
                      {resyncMessage}
                    </div>
                  )}

                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5">
                      <div className="flex items-center gap-3">
                        <span
                          className={`inline-flex h-9 w-9 items-center justify-center rounded-xl ${
                            lead.ntfySent
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-600'
                          }`}
                        >
                          <BellIcon className="h-4 w-4" />
                        </span>
                        <div>
                          <p className="text-sm font-semibold text-slate-900">
                            ntfy Push Alert
                          </p>
                          <p className="text-xs text-slate-500">
                            {lead.ntfySent ? 'Delivered' : 'Not delivered'}
                          </p>
                        </div>
                      </div>

                      {!lead.ntfySent && (
                        <button
                          type="button"
                          onClick={() => void handleResync('ntfy')}
                          disabled={retryingNtfy}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-3 py-1.5 text-xs font-semibold text-white transition-colors cursor-pointer disabled:opacity-60"
                        >
                          <RefreshIcon
                            className={`h-3.5 w-3.5 ${retryingNtfy ? 'animate-spin' : ''}`}
                          />
                          {retryingNtfy ? 'Sending...' : 'Retry ntfy'}
                        </button>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5">
                      <div className="flex items-center gap-3">
                        <span
                          className={`inline-flex h-9 w-9 items-center justify-center rounded-xl ${
                            lead.sheetSynced
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          <SheetIcon className="h-4 w-4" />
                        </span>
                        <div>
                          <p className="text-sm font-semibold text-slate-900">
                            Google Sheets Backup
                          </p>
                          <p className="text-xs text-slate-500">
                            {lead.sheetSynced ? 'Row appended' : 'Not synced yet'}
                          </p>
                        </div>
                      </div>

                      {!lead.sheetSynced && (
                        <button
                          type="button"
                          onClick={() => void handleResync('sheet')}
                          disabled={retryingSheet}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white transition-colors cursor-pointer disabled:opacity-60"
                        >
                          <RefreshIcon
                            className={`h-3.5 w-3.5 ${retryingSheet ? 'animate-spin' : ''}`}
                          />
                          {retryingSheet ? 'Syncing...' : 'Retry Sheet Sync'}
                        </button>
                      )}
                    </div>
                  </div>
                </section>
              </div>

              {/* Right Column: Agent Workflow & Internal Notes */}
              <div className="lg:col-span-7">
                <form
                  onSubmit={handleSave}
                  className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                      Lead Management
                    </h2>
                    <span className="text-xs text-slate-400">
                      Last updated {formatRelativeTime(lead.updatedAt)}
                    </span>
                  </div>

                  {saveMessage && (
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">
                      {saveMessage}
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="status"
                      className="block text-sm font-medium text-slate-800"
                    >
                      Lead Status
                    </label>
                    <select
                      id="status"
                      value={status}
                      onChange={(e) => setStatus(e.target.value as LeadStatus)}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    >
                      {ALL_LEAD_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {STATUS_LABELS[s]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="assignedTo"
                        className="block text-sm font-medium text-slate-800"
                      >
                        Assigned To
                      </label>
                      {user && assignedTo !== user.fullName && (
                        <button
                          type="button"
                          onClick={() => setAssignedTo(user.fullName)}
                          className="text-xs font-medium text-indigo-600 hover:text-indigo-500 cursor-pointer"
                        >
                          Assign to me ({user.fullName})
                        </button>
                      )}
                    </div>
                    <input
                      id="assignedTo"
                      type="text"
                      maxLength={150}
                      placeholder="Agent name or email"
                      value={assignedTo}
                      onChange={(e) => setAssignedTo(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="internalNotes"
                      className="block text-sm font-medium text-slate-800"
                    >
                      Internal Agent Notes
                    </label>
                    <textarea
                      id="internalNotes"
                      rows={6}
                      maxLength={4000}
                      placeholder="Record call outcomes, requested documents, affordability checks, or follow-up times..."
                      value={internalNotes}
                      onChange={(e) => setInternalNotes(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-2">
                    <Link
                      to="/admin"
                      className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors"
                    >
                      Cancel
                    </Link>
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {saving ? (
                        <>
                          <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                          Saving...
                        </>
                      ) : (
                        'Save Changes'
                      )}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
