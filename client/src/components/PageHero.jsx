'use client';

export default function PageHero({ badge, icon: Icon, title, subtitle, stats = [] }) {
  return (
    <div className="relative overflow-hidden border-b border-white/30 bg-gradient-to-br from-blue-600/90 via-blue-500/85 to-sky-400/85 backdrop-blur-xl">
      {/* Ambient glowing orbs behind the glass */}
      <div className="pointer-events-none absolute -left-20 -top-20 h-72 w-72 rounded-full bg-indigo-400/40 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 right-10 h-80 w-80 rounded-full bg-cyan-300/40 blur-3xl" />
      <div className="pointer-events-none absolute left-1/2 top-0 h-48 w-96 -translate-x-1/2 rounded-full bg-white/15 blur-2xl" />

      {/* Subtle frosted surface sheen */}
      <div className="relative border-t border-white/20 bg-white/5 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div>
              {badge && (
                <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-white/40 bg-white/20 px-3 py-1 text-xs font-medium text-white shadow-sm backdrop-blur-md">
                  {Icon && <Icon className="h-3.5 w-3.5 text-white" />}
                  {badge}
                </div>
              )}
              <h1 className="text-3xl font-semibold tracking-tight text-white drop-shadow-sm sm:text-4xl">
                {title}
              </h1>
              {subtitle && (
                <p className="mt-2 max-w-2xl text-sm text-blue-50/95 sm:text-base">
                  {subtitle}
                </p>
              )}
            </div>

            {stats.length > 0 && (
              <div className="flex flex-wrap gap-3">
                {stats.map((stat) => (
                  <div
                    key={stat.label}
                    className="min-w-[84px] rounded-2xl border border-white/35 bg-white/20 px-4 py-2.5 text-center shadow-lg shadow-blue-900/10 backdrop-blur-md"
                  >
                    <div className="text-xl font-semibold text-white">{stat.value}</div>
                    <div className="text-xs font-medium text-blue-50">{stat.label}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}