"use client";

interface StepIntroProps {
  number: string;
  title: string;
  description: string;
}

export function StepIntro({ number, title, description }: StepIntroProps) {
  return (
    <div className="mb-6 flex gap-4">
      <span
        className="font-mono text-3xl font-bold text-[color:var(--theme-accent)] opacity-80 sm:text-4xl"
        aria-hidden
      >
        {number}
      </span>
      <div>
        <h2 className="font-display text-2xl sm:text-3xl">{title}</h2>
        <p className="mt-1 max-w-2xl text-sm opacity-65 sm:text-base">
          {description}
        </p>
      </div>
    </div>
  );
}
