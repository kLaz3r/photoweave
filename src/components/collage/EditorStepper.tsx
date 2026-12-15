"use client";

export type EditorStep = 1 | 2 | 3 | 4;

const STEPS: ReadonlyArray<{
  step: EditorStep;
  number: string;
  label: string;
  hint: string;
}> = [
  { step: 1, number: "01", label: "Upload photos", hint: "Add your photos" },
  {
    step: 2,
    number: "02",
    label: "Choose a layout",
    hint: "Pick how they fit",
  },
  { step: 3, number: "03", label: "Customize", hint: "Style your collage" },
  { step: 4, number: "04", label: "Export", hint: "Save your creation" },
];

interface EditorStepperProps {
  currentStep: EditorStep;
  onStepChange: (step: EditorStep) => void;
  hasEnoughImages: boolean;
}

export function EditorStepper({
  currentStep,
  onStepChange,
  hasEnoughImages,
}: EditorStepperProps) {
  return (
    <nav aria-label="Collage editor steps">
      <ol className="grid grid-cols-2 gap-2 md:grid-cols-4 md:gap-3">
        {STEPS.map((s) => {
          const active = s.step === currentStep;
          const completed =
            s.step < currentStep || (s.step === 1 && hasEnoughImages);
          return (
            <li key={s.step}>
              <button
                type="button"
                aria-current={active ? "step" : undefined}
                aria-label={`Step ${s.number}: ${s.label}`}
                onClick={() => onStepChange(s.step)}
                className={[
                  "flex h-full w-full flex-col gap-1 rounded-2xl border p-3 text-left transition-colors sm:p-4",
                  active
                    ? "border-[color:var(--theme-accent)] bg-[color:var(--theme-accent)]/10"
                    : "border-[color:color-mix(in_oklch,var(--theme-text)_15%,transparent)] hover:border-[color:color-mix(in_oklch,var(--theme-accent)_50%,transparent)] hover:bg-white/5",
                ].join(" ")}
              >
                <span className="flex items-center gap-2 font-mono text-xs opacity-60">
                  {s.number}
                  {completed && !active && (
                    <span
                      className="text-emerald-500"
                      aria-label="Completed"
                    >
                      ✓
                    </span>
                  )}
                </span>
                <span className="font-display text-base leading-tight sm:text-lg">
                  {s.label}
                </span>
                <span className="hidden text-xs opacity-50 sm:block">
                  {s.hint}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
