import { AttendanceStats } from '../utils/sheetsParser';

interface AttendanceCountersProps {
  stats: AttendanceStats;
  loading?: boolean;
}

export function AttendanceCounters({ stats, loading = false }: AttendanceCountersProps) {
  if (loading) {
    return (
      <section aria-label="Live attendance counters" className="border border-slate-200 bg-white rounded-xl">
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="p-5 animate-pulse">
              <div className="h-3 w-24 bg-slate-200 rounded" />
              <div className="mt-3 h-8 w-16 bg-slate-200 rounded" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Live attendance counters"
      className="border border-slate-200 bg-white rounded-xl overflow-hidden"
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Total Registered</p>
          <p
            data-testid="counter-total"
            className="mt-1.5 font-display text-3xl font-bold tracking-tight text-slate-900 tabular-nums"
          >
            {stats.total}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Checked In</p>
          <div className="mt-1.5 flex items-baseline gap-2.5">
            <p
              data-testid="counter-checked-in"
              className="font-display text-3xl font-bold tracking-tight text-emerald-700 tabular-nums"
            >
              {stats.checkedIn}
            </p>
            <span className="text-xs font-medium text-emerald-700">arrived</span>
          </div>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Remaining</p>
          <div className="mt-1.5 flex items-baseline gap-2.5">
            <p
              data-testid="counter-pending"
              className="font-display text-3xl font-bold tracking-tight text-slate-900 tabular-nums"
            >
              {stats.pending}
            </p>
            <span className="text-xs font-medium text-slate-500">expected</span>
          </div>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">Arrival Rate</p>
            <span
              data-testid="counter-rate"
              className="font-mono text-xs font-semibold text-slate-700 tabular-nums"
            >
              {stats.attendanceRate}%
            </span>
          </div>
          <div className="mt-3.5 h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-teal-700 transition-all duration-300"
              style={{ width: `${stats.attendanceRate}%` }}
              role="progressbar"
              aria-valuenow={stats.attendanceRate}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Event arrival rate"
            />
          </div>
          <p className="mt-2 text-xs text-slate-500 tabular-nums">
            {stats.checkedIn} of {stats.total} checked in
          </p>
        </div>
      </div>

      {stats.ticketBreakdown.length > 0 && (
        <div className="border-t border-slate-200 bg-slate-50/70 px-5 py-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
          <span className="font-medium text-slate-700">By Ticket Type:</span>
          {stats.ticketBreakdown.map((item, idx) => (
            <span key={item.ticketType} className="inline-flex items-center gap-1.5 tabular-nums">
              {idx > 0 && <span aria-hidden="true" className="text-slate-300">·</span>}
              <span className="font-medium text-slate-800">{item.ticketType}</span>
              <span className="font-mono text-slate-600">
                {item.checkedIn}/{item.total}
              </span>
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
