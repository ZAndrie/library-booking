import React from 'react';

export function SkeletonBar({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded bg-slate-200/80 ${className}`}
    />
  );
}

export function KpiRowSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading summary metrics"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-3"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-2 flex-1">
              <SkeletonBar className="h-3 w-24" />
              <SkeletonBar className="h-7 w-16" />
            </div>
            <SkeletonBar className="w-9 h-9 rounded-lg shrink-0" />
          </div>
          <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
            <SkeletonBar className="h-2.5 w-20" />
            <SkeletonBar className="h-2.5 w-16" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function CardGridSkeleton({
  count = 3,
  columns = 3,
  showActions = true,
  compact = false,
}: {
  count?: number;
  columns?: 2 | 3;
  showActions?: boolean;
  compact?: boolean;
}) {
  const gridCols =
    columns === 2
      ? 'grid-cols-1 md:grid-cols-2 gap-4'
      : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4';

  return (
    <div aria-busy="true" aria-label="Loading items" className={`grid ${gridCols}`}>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className={`bg-white border border-slate-200/90 rounded-xl ${
            compact ? 'p-4' : 'p-5'
          } shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-4`}
        >
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1.5 flex-1">
                <div className="flex items-center gap-2">
                  <SkeletonBar className="h-4 w-36" />
                  <SkeletonBar className="h-4 w-12" />
                </div>
                <SkeletonBar className="h-3 w-28 bg-slate-100" />
              </div>
              <SkeletonBar className="h-5 w-16 rounded-md shrink-0" />
            </div>

            <div className="space-y-2 pt-1">
              <SkeletonBar className="h-3 w-40 bg-slate-100" />
              <div className="flex gap-1.5">
                <SkeletonBar className="h-5 w-14 bg-slate-100" />
                <SkeletonBar className="h-5 w-16 bg-slate-100" />
                <SkeletonBar className="h-5 w-12 bg-slate-100" />
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
            {showActions ? (
              <>
                <SkeletonBar className="h-8 flex-1 rounded-lg" />
                <SkeletonBar className="h-8 w-20 rounded-lg bg-slate-100" />
              </>
            ) : (
              <>
                <SkeletonBar className="h-3.5 w-24" />
                <SkeletonBar className="h-3.5 w-28 bg-slate-100" />
              </>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

export function ListRowsSkeleton({
  rows = 4,
  compact = false,
}: {
  rows?: number;
  compact?: boolean;
}) {
  if (compact) {
    return (
      <div aria-busy="true" aria-label="Loading records" className="divide-y divide-slate-100">
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} className="py-2.5 flex items-center justify-between gap-3">
            <div className="space-y-1.5 flex-1 min-w-0">
              <SkeletonBar className="h-3.5 w-44 max-w-full" />
              <SkeletonBar className="h-3 w-32 bg-slate-100" />
            </div>
            <SkeletonBar className="h-5 w-16 rounded-md shrink-0" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div aria-busy="true" aria-label="Loading records" className="space-y-2.5">
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="space-y-2 flex-1">
            <div className="flex items-center gap-2">
              <SkeletonBar className="h-4 w-32" />
              <SkeletonBar className="h-4 w-12" />
              <SkeletonBar className="h-5 w-20 rounded-md" />
            </div>
            <div className="flex flex-wrap gap-3">
              <SkeletonBar className="h-3 w-28 bg-slate-100" />
              <SkeletonBar className="h-3 w-24 bg-slate-100" />
              <SkeletonBar className="h-3 w-36 bg-slate-100" />
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <SkeletonBar className="h-8 w-24 rounded-lg" />
            <SkeletonBar className="h-8 w-20 rounded-lg bg-slate-100" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({
  rows = 5,
  columns = 5,
  embedded = false,
}: {
  rows?: number;
  columns?: number;
  embedded?: boolean;
}) {
  const inner = (
    <div aria-busy="true" aria-label="Loading table" className="overflow-x-auto">
      <div className="bg-slate-50 border-b border-slate-200 px-4 py-3 flex items-center gap-4">
        {Array.from({ length: columns }).map((_, idx) => (
          <SkeletonBar key={idx} className="h-3 flex-1 max-w-[140px]" />
        ))}
      </div>
      <div className="divide-y divide-slate-100">
        {Array.from({ length: rows }).map((_, rowIdx) => (
          <div key={rowIdx} className="px-4 py-3.5 flex items-center gap-4">
            {Array.from({ length: columns }).map((_, colIdx) => (
              <div key={colIdx} className="flex-1 space-y-1.5">
                <SkeletonBar
                  className={`h-3.5 ${colIdx === 0 ? 'w-28' : 'w-24'} max-w-full`}
                />
                {colIdx < 2 && <SkeletonBar className="h-2.5 w-16 bg-slate-100" />}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );

  if (embedded) return inner;

  return (
    <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      {inner}
    </div>
  );
}

export function BarBreakdownSkeleton({ rows = 4 }: { rows?: number }) {
  const widths = ['w-4/5', 'w-3/5', 'w-2/5', 'w-1/3', 'w-1/4'];
  return (
    <div aria-busy="true" className="space-y-3.5">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <SkeletonBar className="h-3.5 w-28" />
            <SkeletonBar className="h-3 w-24 bg-slate-100" />
          </div>
          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
            <SkeletonBar className={`h-full rounded-full ${widths[idx % widths.length]}`} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ChartBarsSkeleton() {
  const heights = ['h-16', 'h-24', 'h-20', 'h-32', 'h-28', 'h-14', 'h-24'];
  return (
    <div aria-busy="true" className="pt-2">
      <div className="h-44 flex items-end justify-between gap-3 px-2 border-b border-slate-200">
        {heights.map((h, idx) => (
          <div key={idx} className="flex-1 flex items-end justify-center gap-1 pb-0.5">
            <SkeletonBar className={`w-full max-w-[18px] rounded-t ${h}`} />
            <SkeletonBar className="w-full max-w-[18px] rounded-t h-10 bg-slate-100" />
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between gap-3 px-2 pt-2.5">
        {heights.map((_, idx) => (
          <div key={idx} className="flex-1 flex flex-col items-center gap-1">
            <SkeletonBar className="h-2.5 w-7" />
            <SkeletonBar className="h-2 w-9 bg-slate-100" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ReportsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading reports" className="space-y-6">
      <KpiRowSkeleton count={4} />

      <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="space-y-1.5">
            <SkeletonBar className="h-4 w-44" />
            <SkeletonBar className="h-3 w-56 bg-slate-100" />
          </div>
          <SkeletonBar className="h-3.5 w-32" />
        </div>
        <ChartBarsSkeleton />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4">
          <SkeletonBar className="h-4 w-40" />
          <BarBreakdownSkeleton rows={4} />
        </div>
        <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4">
          <SkeletonBar className="h-4 w-44" />
          <BarBreakdownSkeleton rows={4} />
        </div>
      </div>

      <TableSkeleton rows={5} columns={5} />
    </div>
  );
}

export function AnalyticsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading analytics" className="space-y-6">
      <KpiRowSkeleton count={4} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-slate-200/90 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="space-y-1.5">
              <SkeletonBar className="h-4 w-40" />
              <SkeletonBar className="h-3 w-52 bg-slate-100" />
            </div>
            <SkeletonBar className="h-3 w-28" />
          </div>
          <ChartBarsSkeleton />
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200/90 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4">
          <div className="space-y-1.5 pb-3 border-b border-slate-100">
            <SkeletonBar className="h-4 w-36" />
            <SkeletonBar className="h-3 w-48 bg-slate-100" />
          </div>
          <BarBreakdownSkeleton rows={5} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4">
          <SkeletonBar className="h-4 w-40" />
          <BarBreakdownSkeleton rows={3} />
        </div>
        <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4">
          <SkeletonBar className="h-4 w-40" />
          <BarBreakdownSkeleton rows={4} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {Array.from({ length: 3 }).map((_, idx) => (
          <div
            key={idx}
            className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4"
          >
            <SkeletonBar className="h-4 w-36" />
            <BarBreakdownSkeleton rows={4} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function SettingsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading settings" className="space-y-5">
      <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4">
        <div className="space-y-1.5 pb-3 border-b border-slate-100">
          <SkeletonBar className="h-4 w-44" />
          <SkeletonBar className="h-3 w-72 bg-slate-100" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="space-y-2">
              <SkeletonBar className="h-3 w-28" />
              <SkeletonBar className="h-9 w-full rounded-lg bg-slate-100" />
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4">
        <div className="space-y-1.5 pb-3 border-b border-slate-100">
          <SkeletonBar className="h-4 w-48" />
          <SkeletonBar className="h-3 w-64 bg-slate-100" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="border border-slate-200 rounded-xl p-4 space-y-3">
              <SkeletonBar className="h-4 w-28" />
              <SkeletonBar className="h-8 w-full rounded-lg bg-slate-100" />
              <div className="flex flex-wrap gap-1.5">
                <SkeletonBar className="h-6 w-16 rounded-md" />
                <SkeletonBar className="h-6 w-20 rounded-md" />
                <SkeletonBar className="h-6 w-14 rounded-md" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function DeskPageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading page" className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <SkeletonBar className="h-7 w-52" />
          <SkeletonBar className="h-3.5 w-72 bg-slate-100" />
        </div>
        <div className="flex items-center gap-2">
          <SkeletonBar className="h-9 w-28 rounded-lg" />
          <SkeletonBar className="h-9 w-28 rounded-lg bg-slate-100" />
        </div>
      </div>

      <KpiRowSkeleton count={4} />
      <CardGridSkeleton count={3} columns={3} compact />
      <TableSkeleton rows={4} columns={5} />
    </div>
  );
}

export function PublicLandingSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading library availability" className="min-h-screen bg-[#F8F9FA]">
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <SkeletonBar className="w-9 h-9 rounded-full" />
            <div className="space-y-1.5">
              <SkeletonBar className="h-4 w-40" />
              <SkeletonBar className="h-2.5 w-28 bg-slate-100" />
            </div>
          </div>
          <div className="flex items-center gap-4">
            <SkeletonBar className="h-3.5 w-24 hidden sm:block bg-slate-100" />
            <SkeletonBar className="h-3.5 w-16 hidden sm:block bg-slate-100" />
            <SkeletonBar className="h-9 w-28 rounded-lg" />
          </div>
        </div>
      </div>

      <div className="bg-[#7F1212] py-14 px-4">
        <div className="max-w-3xl mx-auto flex flex-col items-center gap-3">
          <SkeletonBar className="h-3 w-48 bg-white/20" />
          <SkeletonBar className="h-10 w-80 max-w-full bg-white/25" />
          <SkeletonBar className="h-4 w-96 max-w-full bg-white/15" />
          <SkeletonBar className="h-9 w-72 rounded-full bg-white/20 mt-2" />
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-12">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <SkeletonBar className="h-6 w-44" />
            <SkeletonBar className="h-4 w-32 bg-slate-100" />
          </div>
          <CardGridSkeleton count={3} columns={3} showActions={false} />
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <SkeletonBar className="h-6 w-32" />
            <SkeletonBar className="h-4 w-32 bg-slate-100" />
          </div>
          <CardGridSkeleton count={3} columns={3} showActions={false} />
        </div>
      </div>
    </div>
  );
}
