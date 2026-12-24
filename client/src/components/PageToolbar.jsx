'use client';

import { Search } from 'lucide-react';

export default function PageToolbar({
  searchValue = '',
  onSearchChange,
  searchPlaceholder = 'Search...',
  tabs = [],
  activeTab,
  onTabChange,
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-white/70 bg-white/75 p-3 shadow-sm shadow-blue-100/60 backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between">
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-blue-500" />
        <input
          type="text"
          value={searchValue}
          onChange={(e) => onSearchChange?.(e.target.value)}
          placeholder={searchPlaceholder}
          className="w-full rounded-xl border border-blue-100/80 bg-white/80 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
        />
      </div>

      {tabs.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => onTabChange?.(tab.id)}
              className={`rounded-xl px-3.5 py-2 text-sm font-medium transition ${
                activeTab === tab.id
                  ? 'bg-blue-600/90 text-white shadow-sm backdrop-blur-sm'
                  : 'text-slate-600 hover:bg-blue-50/80 hover:text-blue-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}