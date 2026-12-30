import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  ApiError,
  downloadLeadsCsv,
  fetchLeads,
  fetchLeadStats,
} from '../lib/api';
import {
  buildTelHref,
  buildWhatsAppHref,
  formatCurrency,
  formatDateTime,
  formatRelativeTime,
  STATUS_BADGE_CLASSES,
  STATUS_LABELS,
} from '../lib/format';
import {
  ALL_LEAD_STATUSES,
  type Lead,
  type LeadStatsResponse,
  type LeadStatus,
} from '../types/lead';
import {
  BellIcon,
  DownloadIcon,
  PhoneIcon,
  RefreshIcon,
  SheetIcon,
  WhatsAppIcon,
} from '../components/Icons';

const AUTO_REFRESH_SECONDS = 30;
const PAGE_SIZE = 20;

export default function AdminBackofficePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [leads, setLeads] = useState<Lead[]>([]);
  const [stats, setStats] = useState<LeadStatsResponse | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalCount, setTotalCount] = useState(0);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<LeadStatus | ''>('');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [secondsUntilRefresh, setSecondsUntilRefresh] = useState(AUTO_REFRESH_SECONDS);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);

  // Debounce search input
  useEffect(() => {
    const handle = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(handle);
  }, [searchInput]);

  const loadDashboard = useCallback(
    async (isBackground = false) => {
      if (isBackground) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const [leadsRes, statsRes] = await Promise.all([
          fetchLeads({
            status: statusFilter,
            search: debouncedSearch,
            page,
            pageSize: PAGE_SIZE,
          }),
          fetchLeadStats(),
        ]);

        setLeads(leadsRes.items);
        setTotalCount(leadsRes.totalCount);
        setTotalPages(leadsRes.totalPages);
        setStats(statsRes);
        setLastUpdatedAt(new Date());
        setSecondsUntilRefresh(AUTO_REFRESH_SECONDS);
      } catch (err) {
        setError(
          err instanceof ApiError
            ? err.message
            : 'Unable to load leads. Please check your connection.',
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [statusFilter, debouncedSearch, page],
  );

  // Initial & filter-driven load
  useEffect(() => {
    void loadDashboard(false);
  }, [loadDashboard]);

  // 30-second auto-refresh countdown timer
  useEffect(() => {
    const interval = window.setInterval(() => {
      setSecondsUntilRefresh((prev) => {
        if (prev <= 1) {
          void loadDashboard(true);
          return AUTO_REFRESH_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [loadDashboard]);

  async function handleExport() {
    setExporting(true);
    setError(null);
    try {
      await downloadLeadsCsv({
        status: statusFilter,
        search: debouncedSearch,
      });
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to export leads CSV.',
      );
    } finally {
      setExporting(false);
    }
  }

  function handleLogout() {
    logout();
    navigate('/admin/login', { replace: true });
  }

  const newUncontactedCount = stats?.countsByStatus?.New ?? 0;

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      {/* Top Navigation */}
      <header className="bg-slate-900 text-white sticky top-0 z-20 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500 text-white font-bold text-sm">
              N
            </span>
            <div className="min-w-0">
              <span className="font-semibold text-sm sm:text-base block truncate">
                Project NTFY Backoffice
              </span>
              {user && (
                <span className="text-xs text-slate-400 block truncate">
                  {user.fullName} &middot; {user.email}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Subtle live auto-refresh indicator */}
            <div
              className="hidden md:flex items-center gap-2 rounded-lg bg-slate-800 px-3 py-1.5 text-xs text-slate-300"
              title={
                lastUpdatedAt
                  ? `Last refreshed at ${lastUpdatedAt.toLocaleTimeString()}`
                  : undefined
              }
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  refreshing ? 'bg-indigo-400 animate-ping' : 'bg-emerald-400'
                }`}
              />
              <span>Auto-refresh in {secondsUntilRefresh}s</span>
            </div>

            <button
              type="button"
              onClick={() => void loadDashboard(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors cursor-pointer disabled:opacity-60"
              title="Refresh leads now"
            >
              <RefreshIcon className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <Link
              to="/"
              className="hidden sm:inline-block text-xs font-medium text-slate-300 hover:text-white px-2 py-1"
            >
              Public Form
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg border border-slate-700 hover:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {error && (
          <div
            role="alert"
            className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800 flex items-center justify-between gap-4"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void loadDashboard(true)}
              className="text-xs font-semibold text-rose-900 underline cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* Top KPI Cards */}
        <section aria-label="Key Performance Indicators" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Total Leads
            </p>
            <p className="mt-2 text-3xl font-bold text-slate-900 tabular-nums">
              {stats ? stats.totalLeads.toLocaleString() : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {stats ? `${stats.leadsToday} received today` : 'Loading...'}
            </p>
          </div>

          <div
            className={`rounded-2xl border p-5 shadow-xs transition-colors ${
              newUncontactedCount > 0
                ? 'bg-amber-50/70 border-amber-300'
                : 'bg-white border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium uppercase tracking-wider text-amber-900/80">
                New (Uncontacted)
              </p>
              {newUncontactedCount > 0 && (
                <span className="inline-flex h-2.5 w-2.5 rounded-full bg-amber-500 animate-pulse" />
              )}
            </div>
            <p className="mt-2 text-3xl font-bold text-amber-950 tabular-nums">
              {stats ? newUncontactedCount.toLocaleString() : '—'}
            </p>
            <p className="mt-1 text-xs text-amber-800/80">
              {newUncontactedCount > 0
                ? 'Requires immediate follow-up'
                : 'All caught up'}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Contacted Today
            </p>
            <p className="mt-2 text-3xl font-bold text-slate-900 tabular-nums">
              {stats ? stats.contactedToday.toLocaleString() : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {stats?.averageResponseTimeMinutes != null
                ? `Avg response: ${stats.averageResponseTimeMinutes} min`
                : 'Updated leads today'}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Total Requested Value
            </p>
            <p className="mt-2 text-3xl font-bold text-indigo-700 tabular-nums">
              {stats ? formatCurrency(stats.totalRequestedValue) : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Across all captured inquiries
            </p>
          </div>
        </section>

        {/* Filter Bar & Table Container */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          {/* Filter Bar */}
          <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
            <div className="flex flex-col sm:flex-row gap-3 flex-1">
              <div className="relative flex-1 max-w-md">
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search by name, phone, or email..."
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as LeadStatus | '');
                  setPage(1);
                }}
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="">All Statuses</option>
                {ALL_LEAD_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExport}
                disabled={exporting}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 text-sm font-medium text-slate-700 transition-colors cursor-pointer disabled:opacity-60"
              >
                <DownloadIcon className="h-4 w-4" />
                {exporting ? 'Exporting...' : 'Export CSV'}
              </button>
            </div>
          </div>

          {/* Leads Table */}
          {loading ? (
            <div className="p-12 text-center text-sm text-slate-500">
              Loading leads...
            </div>
          ) : leads.length === 0 ? (
            <div className="p-12 text-center">
              <p className="text-sm font-medium text-slate-900">No leads found</p>
              <p className="mt-1 text-xs text-slate-500">
                {debouncedSearch || statusFilter
                  ? 'Try clearing your search or status filter.'
                  : 'New submissions from the public loan form will appear here automatically.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Reference</th>
                    <th className="px-4 py-3">Submitted</th>
                    <th className="px-4 py-3">Applicant</th>
                    <th className="px-4 py-3">Phone &amp; Quick Contact</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-center">Sync</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {leads.map((lead) => {
                    const isNew = lead.status === 'New';
                    const waGreeting = `Hi ${lead.fullName}, regarding your loan inquiry (${lead.referenceId}) for ${formatCurrency(lead.requestedAmount)}.`;

                    return (
                      <tr
                        key={lead.id}
                        className={`transition-colors hover:bg-slate-50/90 ${
                          isNew
                            ? 'bg-amber-50/45 border-l-4 border-l-amber-500'
                            : 'border-l-4 border-l-transparent'
                        }`}
                      >
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <Link
                            to={`/admin/leads/${lead.id}`}
                            className="font-mono text-xs font-semibold text-indigo-700 hover:text-indigo-500"
                          >
                            {lead.referenceId}
                          </Link>
                        </td>

                        <td
                          className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-600"
                          title={formatDateTime(lead.createdAt)}
                        >
                          {formatRelativeTime(lead.createdAt)}
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="font-medium text-slate-900">
                            {lead.fullName}
                          </div>
                          <div className="text-xs text-slate-500 truncate max-w-[200px]">
                            {lead.email}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span className="text-slate-800 font-medium text-xs sm:text-sm">
                              {lead.phone}
                            </span>
                            <a
                              href={buildTelHref(lead.phone)}
                              title={`Call ${lead.fullName}`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-700 hover:bg-indigo-100 hover:text-indigo-700 transition-colors"
                            >
                              <PhoneIcon className="h-3.5 w-3.5" />
                            </a>
                            <a
                              href={buildWhatsAppHref(lead.phone, waGreeting)}
                              target="_blank"
                              rel="noreferrer"
                              title={`WhatsApp ${lead.fullName}`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors"
                            >
                              <WhatsAppIcon className="h-3.5 w-3.5" />
                            </a>
                          </div>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap text-right font-semibold text-slate-900 tabular-nums">
                          {formatCurrency(lead.requestedAmount)}
                          <div className="text-xs font-normal text-slate-500">
                            {lead.purpose}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_BADGE_CLASSES[lead.status]}`}
                          >
                            {isNew && (
                              <span className="h-1.5 w-1.5 rounded-full bg-amber-600 animate-pulse" />
                            )}
                            {STATUS_LABELS[lead.status]}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1.5">
                            <span
                              title={
                                lead.ntfySent
                                  ? 'ntfy push alert sent'
                                  : 'ntfy push alert not sent'
                              }
                              className={`inline-flex h-7 w-7 items-center justify-center rounded-lg ${
                                lead.ntfySent
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-rose-50 text-rose-600'
                              }`}
                            >
                              <BellIcon className="h-3.5 w-3.5" />
                            </span>
                            <span
                              title={
                                lead.sheetSynced
                                  ? 'Synced to Google Sheets'
                                  : 'Not synced to Google Sheets'
                              }
                              className={`inline-flex h-7 w-7 items-center justify-center rounded-lg ${
                                lead.sheetSynced
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-amber-50 text-amber-700'
                              }`}
                            >
                              <SheetIcon className="h-3.5 w-3.5" />
                            </span>
                          </div>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap text-right">
                          <Link
                            to={`/admin/leads/${lead.id}`}
                            className="inline-flex items-center rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors"
                          >
                            View
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Footer */}
          {totalCount > 0 && (
            <div className="px-4 sm:px-5 py-3.5 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between text-xs text-slate-600">
              <span>
                Showing <span className="font-semibold text-slate-900">{leads.length}</span> of{' '}
                <span className="font-semibold text-slate-900">{totalCount}</span> leads
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  Previous
                </button>
                <span className="px-1">
                  Page {page} of {Math.max(1, totalPages)}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
