export function AuthLoadingSpinner() {
  return (
    <div
      className="min-h-screen bg-slate-50 flex flex-col items-center justify-center px-6"
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-col items-center gap-4">
        <div
          className="h-9 w-9 rounded-full border-2 border-slate-200 border-t-teal-700 animate-spin"
          aria-hidden="true"
        />
        <p className="text-sm font-medium text-slate-600">
          Checking Google session…
        </p>
      </div>
    </div>
  );
}
