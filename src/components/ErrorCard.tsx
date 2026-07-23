interface ErrorCardProps {
  message: string;
  onRetry?: () => void;
  className?: string;
}

export function ErrorCard({ message, onRetry, className = "" }: ErrorCardProps) {
  return (
    <div
      className={`bg-danger-light/50 border border-danger/20 rounded-xl p-5 text-center animate-fade-in ${className}`}
    >
      <span className="text-3xl block mb-3">⚠️</span>
      <p className="text-sm font-medium text-text-primary mb-1">
        Something went wrong
      </p>
      <p className="text-xs text-text-secondary mb-4">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary-600 hover:text-primary-700 bg-white border border-primary-200 rounded-lg px-4 py-2 hover:bg-primary-50 transition-colors"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Retry
        </button>
      )}
    </div>
  );
}
