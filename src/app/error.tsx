"use client";

import { useEffect } from "react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main
      id="main-content"
      className="text-text container mx-auto mt-32 mb-24 flex min-h-[50vh] max-w-xl flex-col items-center justify-center px-4 text-center"
    >
      <h1 className="font-display text-4xl sm:text-5xl">
        Something went <span className="text-gradient">wrong</span>
      </h1>
      <p className="mt-4 text-sm opacity-70 sm:text-base">
        An unexpected error occurred while rendering this page. Your photos are
        still on your device and nothing was uploaded.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={reset}
          className="rounded-full bg-[color:var(--theme-accent)] px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
        >
          Try again
        </button>
        <a
          href="/collage"
          className="rounded-full border border-current/20 px-5 py-2.5 text-sm transition hover:bg-white/5"
        >
          Back to collage editor
        </a>
      </div>
    </main>
  );
}
