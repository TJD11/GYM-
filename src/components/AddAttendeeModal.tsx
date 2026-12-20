import { FormEvent, useEffect, useRef, useState } from 'react';
import { AlertCircle, UserPlus, X } from 'lucide-react';

export interface AddAttendeeFormValues {
  fullName: string;
  email: string;
  company: string;
  ticketType: string;
  notes: string;
  checkInImmediately: boolean;
}

interface AddAttendeeModalProps {
  open: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (values: AddAttendeeFormValues) => Promise<void>;
}

export function AddAttendeeModal({
  open,
  isSubmitting,
  onClose,
  onSubmit,
}: AddAttendeeModalProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [ticketType, setTicketType] = useState('Walk-In');
  const [notes, setNotes] = useState('');
  const [checkInImmediately, setCheckInImmediately] = useState(true);
  const [validationError, setValidationError] = useState<string | null>(null);

  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setFullName('');
    setEmail('');
    setCompany('');
    setTicketType('Walk-In');
    setNotes('');
    setCheckInImmediately(true);
    setValidationError(null);
    setTimeout(() => nameInputRef.current?.focus(), 20);

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, isSubmitting, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setValidationError('Full Name is required to add an attendee.');
      nameInputRef.current?.focus();
      return;
    }
    setValidationError(null);
    await onSubmit({
      fullName: fullName.trim(),
      email: email.trim(),
      company: company.trim(),
      ticketType: ticketType.trim() || 'Walk-In',
      notes: notes.trim(),
      checkInImmediately,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-attendee-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <UserPlus className="h-5 w-5 text-teal-700" aria-hidden="true" />
            <h2
              id="add-attendee-title"
              className="font-display text-lg font-semibold text-slate-900"
            >
              Add Walk-In Attendee
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close add attendee dialog"
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-1 text-xs text-slate-500">
          Appends a new guest row directly to your connected Google Sheet.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="walkin-name"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Full Name <span className="text-red-600">*</span>
            </label>
            <input
              ref={nameInputRef}
              id="walkin-name"
              type="text"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                setValidationError(null);
              }}
              placeholder="e.g. Jordan Rivera"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="walkin-email"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Email
              </label>
              <input
                id="walkin-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="jordan@company.com"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
              />
            </div>

            <div>
              <label
                htmlFor="walkin-company"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Company / Organization
              </label>
              <input
                id="walkin-company"
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="Northstar Labs"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="walkin-ticket"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Ticket Type
              </label>
              <input
                id="walkin-ticket"
                type="text"
                value={ticketType}
                onChange={(e) => setTicketType(e.target.value)}
                placeholder="Walk-In, VIP, Speaker..."
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
              />
            </div>

            <div>
              <label
                htmlFor="walkin-notes"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Notes
              </label>
              <input
                id="walkin-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional desk note"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 pt-1 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={checkInImmediately}
              onChange={(e) => setCheckInImmediately(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
            />
            <span className="text-sm text-slate-700">
              Record arrival check-in timestamp immediately
            </span>
          </label>

          {validationError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-800"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{validationError}</span>
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {isSubmitting ? 'Adding to Sheet…' : 'Add Attendee'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
