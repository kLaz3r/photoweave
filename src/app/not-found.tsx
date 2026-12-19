import Link from "next/link";

export default function NotFound() {
  return (
    <main
      id="main-content"
      className="text-text container mx-auto mt-32 mb-24 flex min-h-[50vh] max-w-xl flex-col items-center justify-center px-4 text-center"
    >
      <p className="font-display text-gradient text-6xl">404</p>
      <h1 className="font-display mt-4 text-4xl sm:text-5xl">
        Page not found
      </h1>
      <p className="mt-4 text-sm opacity-70 sm:text-base">
        The page you were looking for doesn&apos;t exist or has moved.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/"
          className="rounded-full bg-[color:var(--theme-accent)] px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
        >
          Go home
        </Link>
        <Link
          href="/collage"
          className="rounded-full border border-current/20 px-5 py-2.5 text-sm transition hover:bg-white/5"
        >
          Open collage editor
        </Link>
      </div>
    </main>
  );
}
