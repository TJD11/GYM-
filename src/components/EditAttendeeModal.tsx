import { FormEvent, useEffect, useRef, useState } from 'react';
import { AlertCircle, Pencil, X } from 'lucide-react';
import { Attendee } from '../utils/sheetsParser';

export interface EditAttendeeValues {
  fullName: string;
  email: string;
  company: string;
  ticketType: string;
  notes: string;
}

interface EditAttendeeModalProps {
  attendee: Attendee | null;
  onClose: () => void;
  onRequestSave: (attendee: Attendee, values: EditAttendeeValues) => void;
}

export function EditAttendeeModal({
  attendee,
  onClose,
  onRequestSave,
}: EditAttendeeModalProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [ticketType, setTicketType] = useState('');
  const [notes, setNotes] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!attendee) return;
    setFullName(attendee.fullName);
    setEmail(attendee.email);
    setCompany(attendee.company);
    setTicketType(attendee.ticketType);
    setNotes(attendee.notes);
    setValidationError(null);
    setTimeout(() => nameRef.current?.focus(), 20);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [attendee, onClose]);

  if (!attendee) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setValidationError('Full Name cannot be blank.');
      nameRef.current?.focus();
      return;
    }
    onRequestSave(attendee, {
      fullName: fullName.trim(),
      email: email.trim(),
      company: company.trim(),
      ticketType: ticketType.trim() || 'General',
      notes: notes.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/45 px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-attendee-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Pencil className="h-4 w-4 text-slate-700" aria-hidden="true" />
            <h2
              id="edit-attendee-title"
              className="font-display text-lg font-semibold text-slate-900"
            >
              Edit Attendee (Row {attendee.rowNumber})
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close edit attendee dialog"
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="edit-name"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Full Name <span className="text-red-600">*</span>
            </label>
            <input
              ref={nameRef}
              id="edit-name"
              type="text"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                setValidationError(null);
              }}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="edit-email"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Email
              </label>
              <input
                id="edit-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
              />
            </div>

            <div>
              <label
                htmlFor="edit-company"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Company
              </label>
              <input
                id="edit-company"
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="edit-ticket"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Ticket Type
              </label>
              <input
                id="edit-ticket"
                type="text"
                value={ticketType}
                onChange={(e) => setTicketType(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
              />
            </div>

            <div>
              <label
                htmlFor="edit-notes"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Notes
              </label>
              <input
                id="edit-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
              />
            </div>
          </div>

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
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              Review Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
