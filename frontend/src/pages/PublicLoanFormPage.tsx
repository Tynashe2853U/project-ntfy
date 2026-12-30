import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, submitLead } from '../lib/api';
import { formatCurrency } from '../lib/format';
import type { CreateLeadResponse } from '../types/lead';
import { CheckCircleIcon, ShieldIcon } from '../components/Icons';

const LOAN_PURPOSES = [
  'Personal Loan',
  'Debt Consolidation',
  'Home Renovation',
  'Vehicle Finance',
  'Business Working Capital',
  'Medical / Emergency',
  'Education',
  'Other',
];

const QUICK_AMOUNTS = [5000, 15000, 50000, 100000];

interface FormValues {
  fullName: string;
  phone: string;
  email: string;
  requestedAmount: string;
  purpose: string;
  notes: string;
  website: string; // Honeypot field
}

type FormErrors = Partial<Record<keyof FormValues, string>>;

const INITIAL_VALUES: FormValues = {
  fullName: '',
  phone: '',
  email: '',
  requestedAmount: '15000',
  purpose: 'Personal Loan',
  notes: '',
  website: '',
};

function validateField(name: keyof FormValues, value: string): string | undefined {
  switch (name) {
    case 'fullName': {
      const trimmed = value.trim();
      if (!trimmed) return 'Please enter your full name.';
      if (trimmed.length < 2) return 'Name must be at least 2 characters.';
      return undefined;
    }
    case 'phone': {
      const digits = value.replace(/\D/g, '');
      if (!value.trim()) return 'Please enter your phone number.';
      if (digits.length < 7 || digits.length > 15) {
        return 'Enter a valid phone number (7–15 digits).';
      }
      return undefined;
    }
    case 'email': {
      const trimmed = value.trim();
      if (!trimmed) return 'Please enter your email address.';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
        return 'Please enter a valid email address.';
      }
      return undefined;
    }
    case 'requestedAmount': {
      const num = Number(value);
      if (!value.trim() || Number.isNaN(num)) return 'Please enter a loan amount.';
      if (num < 100 || num > 100_000_000) {
        return 'Amount must be between R 100 and R 100,000,000.';
      }
      return undefined;
    }
    case 'purpose': {
      if (!value.trim()) return 'Please select a loan purpose.';
      return undefined;
    }
    default:
      return undefined;
  }
}

export default function PublicLoanFormPage() {
  const [values, setValues] = useState<FormValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<CreateLeadResponse | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);

  const numericAmount = Number(values.requestedAmount) || 0;
  const sliderValue = Math.min(250000, Math.max(1000, numericAmount || 1000));

  function handleChange(field: keyof FormValues, value: string) {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: validateField(field, value) }));
    }
  }

  function handleBlur(field: keyof FormValues) {
    const error = validateField(field, values[field]);
    setErrors((prev) => ({ ...prev, [field]: error }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitError(null);

    const fieldsToValidate: (keyof FormValues)[] = [
      'fullName',
      'phone',
      'email',
      'requestedAmount',
      'purpose',
    ];

    const nextErrors: FormErrors = {};
    for (const field of fieldsToValidate) {
      const err = validateField(field, values[field]);
      if (err) nextErrors[field] = err;
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      const response = await submitLead({
        fullName: values.fullName.trim(),
        phone: values.phone.trim(),
        email: values.email.trim(),
        requestedAmount: Number(values.requestedAmount),
        purpose: values.purpose,
        notes: values.notes.trim() || undefined,
        website: values.website || undefined,
      });
      setConfirmation(response);
    } catch (err) {
      setSubmitError(
        err instanceof ApiError
          ? err.message
          : 'Unable to submit your inquiry right now. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopyReference() {
    if (!confirmation) return;
    try {
      await navigator.clipboard.writeText(confirmation.referenceId);
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 2000);
    } catch {
      // Clipboard API may be unavailable on non-HTTPS origins
    }
  }

  function handleReset() {
    setValues(INITIAL_VALUES);
    setErrors({});
    setSubmitError(null);
    setConfirmation(null);
    setCopiedRef(false);
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white/95 backdrop-blur border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white font-bold text-sm tracking-tight shadow-sm">
              N
            </span>
            <div>
              <span className="font-semibold text-slate-900 block leading-tight">
                Project NTFY
              </span>
              <span className="text-xs text-slate-500 block leading-tight">
                Fast-Response Lending
              </span>
            </div>
          </div>

          <Link
            to="/admin"
            className="text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors"
          >
            Agent Portal &rarr;
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12">
        {confirmation ? (
          <div className="max-w-lg mx-auto bg-white rounded-2xl shadow-sm border border-slate-200 p-6 sm:p-8 text-center">
            <div className="mx-auto mb-4 inline-flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircleIcon className="h-8 w-8" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900">
              Inquiry Received
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              {confirmation.message}
            </p>

            <div className="mt-6 rounded-xl bg-slate-50 border border-slate-200 p-4">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Your Reference ID
              </p>
              <div className="mt-1.5 flex items-center justify-center gap-3">
                <span className="font-mono text-2xl font-bold tracking-wide text-slate-900">
                  {confirmation.referenceId}
                </span>
                <button
                  type="button"
                  onClick={handleCopyReference}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  {copiedRef ? 'Copied!' : 'Copy'}
                </button>
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Requested: <span className="font-semibold text-slate-700">{formatCurrency(numericAmount)}</span> &middot; {values.purpose}
              </p>
            </div>

            <div className="mt-6 rounded-xl bg-emerald-50/70 border border-emerald-200/80 px-4 py-3 text-xs text-emerald-900 text-left">
              A lending specialist has been alerted in real time and will contact you on{' '}
              <span className="font-semibold">{values.phone}</span> shortly.
            </div>

            <button
              type="button"
              onClick={handleReset}
              className="mt-6 w-full sm:w-auto inline-flex items-center justify-center rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Submit Another Inquiry
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left value proposition column */}
            <div className="lg:col-span-5 space-y-5 lg:pt-4">
              <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-800">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Live specialist callback
              </div>

              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
                Fast, transparent loan inquiries.
              </h1>

              <p className="text-slate-600 text-base leading-relaxed">
                Tell us how much you need and how to reach you. Your request goes
                straight to an available lending agent — no waiting days for an email reply.
              </p>

              <dl className="grid grid-cols-2 gap-4 pt-2">
                <div className="rounded-xl bg-white border border-slate-200 p-4">
                  <dt className="text-xs font-medium text-slate-500">Response Target</dt>
                  <dd className="mt-1 text-lg font-bold text-slate-900">&lt; 10 mins</dd>
                </div>
                <div className="rounded-xl bg-white border border-slate-200 p-4">
                  <dt className="text-xs font-medium text-slate-500">Obligation</dt>
                  <dd className="mt-1 text-lg font-bold text-slate-900">100% Free</dd>
                </div>
              </dl>

              <div className="flex items-start gap-2.5 text-xs text-slate-500 pt-1">
                <ShieldIcon className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                <p>
                  Your details are transmitted securely and used solely to process your
                  loan inquiry. Submitting this form does not affect your credit score.
                </p>
              </div>
            </div>

            {/* Right form card */}
            <div className="lg:col-span-7">
              <form
                onSubmit={handleSubmit}
                noValidate
                className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 sm:p-8 space-y-5"
              >
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    Request a Loan Quote
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Takes less than 60 seconds. Receive your reference ID immediately.
                  </p>
                </div>

                {submitError && (
                  <div
                    role="alert"
                    className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800"
                  >
                    {submitError}
                  </div>
                )}

                {/* Honeypot anti-spam field — hidden from real users */}
                <div className="hidden" aria-hidden="true">
                  <label htmlFor="website">Website</label>
                  <input
                    id="website"
                    name="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={values.website}
                    onChange={(e) => handleChange('website', e.target.value)}
                  />
                </div>

                {/* Requested Amount: slider + manual input */}
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="requestedAmount"
                      className="text-sm font-medium text-slate-800"
                    >
                      Requested Amount
                    </label>
                    <span className="text-lg font-bold text-indigo-700 tabular-nums">
                      {formatCurrency(numericAmount)}
                    </span>
                  </div>

                  <input
                    type="range"
                    aria-label="Requested Amount Slider"
                    min={1000}
                    max={250000}
                    step={1000}
                    value={sliderValue}
                    onChange={(e) => handleChange('requestedAmount', e.target.value)}
                    className="w-full accent-indigo-600 cursor-pointer"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_AMOUNTS.map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => handleChange('requestedAmount', String(amt))}
                          className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                            numericAmount === amt
                              ? 'bg-indigo-600 text-white'
                              : 'bg-white border border-slate-200 text-slate-700 hover:border-indigo-300'
                          }`}
                        >
                          {formatCurrency(amt)}
                        </button>
                      ))}
                    </div>

                    <div className="relative w-36">
                      <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm font-medium text-slate-500">
                        R
                      </span>
                      <input
                        id="requestedAmount"
                        name="requestedAmount"
                        type="number"
                        min={100}
                        max={100000000}
                        step={100}
                        required
                        value={values.requestedAmount}
                        onChange={(e) => handleChange('requestedAmount', e.target.value)}
                        onBlur={() => handleBlur('requestedAmount')}
                        className="w-full rounded-lg border border-slate-300 bg-white pl-7 pr-3 py-1.5 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                      />
                    </div>
                  </div>
                  {errors.requestedAmount && (
                    <p className="text-xs text-rose-600">{errors.requestedAmount}</p>
                  )}
                </div>

                {/* Full Name */}
                <div>
                  <label htmlFor="fullName" className="block text-sm font-medium text-slate-800">
                    Full Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="fullName"
                    name="fullName"
                    type="text"
                    autoComplete="name"
                    required
                    placeholder="e.g. Thabo Mokoena"
                    value={values.fullName}
                    onChange={(e) => handleChange('fullName', e.target.value)}
                    onBlur={() => handleBlur('fullName')}
                    className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                      errors.fullName
                        ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                        : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-500/20'
                    }`}
                  />
                  {errors.fullName && (
                    <p className="mt-1 text-xs text-rose-600">{errors.fullName}</p>
                  )}
                </div>

                {/* Phone & Email */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="phone" className="block text-sm font-medium text-slate-800">
                      Phone Number <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="phone"
                      name="phone"
                      type="tel"
                      autoComplete="tel"
                      required
                      placeholder="e.g. 082 123 4567"
                      value={values.phone}
                      onChange={(e) => handleChange('phone', e.target.value)}
                      onBlur={() => handleBlur('phone')}
                      className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                        errors.phone
                          ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                          : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-500/20'
                      }`}
                    />
                    {errors.phone && (
                      <p className="mt-1 text-xs text-rose-600">{errors.phone}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="email" className="block text-sm font-medium text-slate-800">
                      Email Address <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      placeholder="thabo@example.com"
                      value={values.email}
                      onChange={(e) => handleChange('email', e.target.value)}
                      onBlur={() => handleBlur('email')}
                      className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                        errors.email
                          ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                          : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-500/20'
                      }`}
                    />
                    {errors.email && (
                      <p className="mt-1 text-xs text-rose-600">{errors.email}</p>
                    )}
                  </div>
                </div>

                {/* Loan Purpose */}
                <div>
                  <label htmlFor="purpose" className="block text-sm font-medium text-slate-800">
                    Loan Purpose <span className="text-rose-500">*</span>
                  </label>
                  <select
                    id="purpose"
                    name="purpose"
                    value={values.purpose}
                    onChange={(e) => handleChange('purpose', e.target.value)}
                    onBlur={() => handleBlur('purpose')}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  >
                    {LOAN_PURPOSES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                  {errors.purpose && (
                    <p className="mt-1 text-xs text-rose-600">{errors.purpose}</p>
                  )}
                </div>

                {/* Optional Message / Notes */}
                <div>
                  <label htmlFor="notes" className="block text-sm font-medium text-slate-800">
                    Additional Details <span className="text-slate-400 font-normal">(optional)</span>
                  </label>
                  <textarea
                    id="notes"
                    name="notes"
                    rows={3}
                    maxLength={2000}
                    placeholder="Preferred callback time, repayment term, or any helpful context..."
                    value={values.notes}
                    onChange={(e) => handleChange('notes', e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                      Submitting Inquiry...
                    </>
                  ) : (
                    'Submit Loan Inquiry'
                  )}
                </button>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
