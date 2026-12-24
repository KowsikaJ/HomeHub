'use client';

import { Loader2, ChevronDown } from 'lucide-react';

export default function LoadMoreButton({
  hasMore,
  loadingMore,
  onClick,
  loadedCount,
  totalCount,
}) {
  if (!hasMore) return null;

  return (
    <div className="mt-8 flex flex-col items-center gap-2">
      <button
        type="button"
        onClick={onClick}
        disabled={loadingMore}
        className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-white px-6 py-2.5 text-sm font-semibold text-blue-700 shadow-sm transition hover:border-blue-300 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loadingMore ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading more...
          </>
        ) : (
          <>
            <ChevronDown className="h-4 w-4" />
            Load More
          </>
        )}
      </button>

      {typeof totalCount === 'number' && typeof loadedCount === 'number' && (
        <p className="text-xs text-slate-400">
          Showing {loadedCount} of {totalCount}
        </p>
      )}
    </div>
  );
}