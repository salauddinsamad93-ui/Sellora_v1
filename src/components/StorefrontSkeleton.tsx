import React from "react";

/**
 * Strictly neutral white/zinc loading skeleton displayed ONLY when no cached
 * store theme exists in localStorage yet—prevents any default cyan color flash
 * before the seller's real primary_color resolves from Supabase.
 */
export default function StorefrontSkeleton() {
  return (
    <div
      aria-label="Loading storefront"
      className="min-h-screen w-full bg-[#f5f5f5] flex flex-col"
    >
      {/* Neutral Header Placeholder */}
      <div className="bg-white border-b border-zinc-200 h-14 sm:h-[60px] px-3 sm:px-5 flex items-center gap-3">
        <div className="max-w-7xl mx-auto w-full flex items-center gap-3">
          <div className="h-7 w-24 sm:w-32 rounded-md bg-zinc-200 animate-pulse shrink-0" />
          <div className="flex-1 h-9 sm:h-10 rounded-lg bg-zinc-100 border border-zinc-200 animate-pulse" />
          <div className="w-9 h-9 rounded-lg bg-zinc-200 animate-pulse shrink-0" />
        </div>
      </div>

      {/* Neutral Category Strip */}
      <div className="bg-white border-b border-zinc-200/80 py-2.5 px-3 sm:px-5">
        <div className="max-w-7xl mx-auto flex items-center gap-2 overflow-hidden">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-7 w-20 sm:w-24 rounded-md bg-zinc-100 animate-pulse shrink-0"
            />
          ))}
        </div>
      </div>

      {/* Neutral Body Grid */}
      <div className="max-w-7xl mx-auto w-full px-3 sm:px-5 pt-4 pb-20 space-y-4">
        <div className="h-[150px] sm:h-[220px] rounded-xl bg-zinc-200/80 animate-pulse" />

        <div className="bg-white rounded-xl border border-zinc-200/70 p-3 sm:p-4 space-y-3">
          <div className="h-5 w-32 rounded bg-zinc-200 animate-pulse" />
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-3.5">
            {Array.from({ length: 10 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-zinc-200/70 bg-white overflow-hidden"
              >
                <div className="aspect-[4/3] bg-zinc-200/75 animate-pulse" />
                <div className="p-2.5 space-y-2">
                  <div className="h-3.5 w-4/5 rounded bg-zinc-200 animate-pulse" />
                  <div className="h-4 w-1/2 rounded bg-zinc-200 animate-pulse" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
