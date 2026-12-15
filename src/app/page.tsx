import Image from "next/image";
import Link from "next/link";
import {
  FiArrowRight,
  FiCheck,
  FiDownload,
  FiExternalLink,
  FiLayers,
  FiLock,
  FiShield,
  FiSliders,
  FiUploadCloud,
} from "react-icons/fi";
import { BeforeAfterDemo } from "~/components/home/BeforeAfterDemo";
import { HeroCollageAnimation } from "~/components/home/HeroCollageAnimation";
import { Reveal } from "~/components/Reveal";
import { TemplateThumbnail } from "~/components/collage/TemplateThumbnail";
import { getTemplate } from "~/lib/collage/templates";

const SAMPLE_PHOTOS = [
  "/samples/photo-1.webp",
  "/samples/photo-2.webp",
  "/samples/photo-3.webp",
  "/samples/photo-4.webp",
  "/samples/photo-5.webp",
  "/samples/photo-6.webp",
  "/samples/photo-7.webp",
  "/samples/photo-8.webp",
];

const HERO_PHOTOS = SAMPLE_PHOTOS.slice(0, 6);

const EXAMPLES = [
  {
    src: "/examples/classic-2x2.webp",
    title: "Classic 2×2",
    meta: "4 photos · balanced grid",
  },
  {
    src: "/examples/polaroid.webp",
    title: "Polaroid",
    meta: "6 photos · frames & tilt",
  },
  {
    src: "/examples/magazine.webp",
    title: "Magazine",
    meta: "6 photos · title & hero",
  },
  {
    src: "/examples/scrapbook.webp",
    title: "Scrapbook",
    meta: "8 photos · paper, tape & tilt",
  },
];

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-3 text-xs font-semibold tracking-[0.16em] text-[color:var(--theme-accent)] uppercase">
      {children}
    </p>
  );
}

function HeroSection() {
  return (
    <section className="relative overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute top-10 -right-24 -z-10 h-[420px] w-[420px] rounded-full bg-[color:var(--theme-accent)]/20 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-20 -left-24 -z-10 h-[360px] w-[360px] rounded-full bg-[color:var(--theme-primary)]/15 blur-3xl"
      />
      <div className="container mx-auto px-4 pt-28 pb-16 sm:pt-32 lg:pt-36 lg:pb-24">
        <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,1fr)] lg:gap-14">
          <div>
            <Reveal inView={false}>
              <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-current/15 bg-[color:color-mix(in_oklch,var(--theme-background)_70%,transparent)] px-3.5 py-1.5 text-sm backdrop-blur-sm">
                <span className="font-display font-bold">PhotoWeave.</span>
                <span className="opacity-60">Free collage maker</span>
              </p>
            </Reveal>
            <Reveal delay={0.08} inView={false}>
              <h1 className="font-display text-5xl leading-[1.02] sm:text-6xl lg:text-7xl">
                Your memories.{" "}
                <span className="text-gradient">One beautiful collage.</span>
              </h1>
            </Reveal>
            <Reveal delay={0.16} inView={false}>
              <p className="mt-5 max-w-xl text-lg leading-relaxed opacity-70 sm:text-xl">
                Turn your favorite photos into beautiful collages in seconds. No
                complicated editing required.
              </p>
            </Reveal>
            <Reveal
              delay={0.24}
              inView={false}
              className="mt-7 flex flex-wrap items-center gap-3"
            >
              <Link
                href="/collage"
                className="bg-accent inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-lg font-bold text-white shadow-lg shadow-[color:var(--theme-accent)]/25 transition-all hover:scale-[1.02] hover:opacity-95 active:scale-[0.98] sm:px-8 sm:py-4 sm:text-xl"
              >
                Create your collage
                <FiArrowRight aria-hidden />
              </Link>
              <Link
                href="#how-it-works"
                className="inline-flex items-center rounded-full border border-current/20 px-5 py-3.5 text-sm transition hover:bg-white/5 sm:text-base"
              >
                See how it works
              </Link>
            </Reveal>
            <Reveal delay={0.32} inView={false}>
              <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm opacity-65">
                <li className="flex items-center gap-1.5">
                  <a
                    href="#privacy"
                    className="inline-flex items-center gap-1.5 underline-offset-4 transition-colors hover:text-[color:var(--theme-accent)] hover:underline"
                  >
                    <FiLock
                      aria-hidden
                      className="text-[color:var(--theme-accent)]"
                    />
                    Private by design
                  </a>
                </li>
                <li className="flex items-center gap-1.5">
                  <FiCheck aria-hidden className="text-[color:var(--theme-accent)]" />
                  No installation
                </li>
                <li className="flex items-center gap-1.5">
                  <FiCheck aria-hidden className="text-[color:var(--theme-accent)]" />
                  Easy export
                </li>
              </ul>
            </Reveal>
          </div>

          <Reveal delay={0.14} inView={false}>
            <HeroCollageAnimation photos={HERO_PHOTOS} />
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function BeforeAfterSection() {
  return (
    <section className="py-14 sm:py-20">
      <div className="container mx-auto px-4">
        <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:gap-12">
          <Reveal>
            <Eyebrow>Before → After</Eyebrow>
            <h2 className="font-display text-4xl leading-tight sm:text-5xl">
              From camera roll chaos to one polished collage.
            </h2>
            <p className="mt-4 text-lg leading-relaxed opacity-65">
              Drag the slider to watch separate photos snap together into a
              finished collage. PhotoWeave handles the layout, spacing and
              cropping for you.
            </p>
            <ul className="mt-6 space-y-2.5 text-sm sm:text-base">
              <li className="flex items-center gap-2.5">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[color:var(--theme-accent)]/12 text-[color:var(--theme-accent)]">
                  <FiCheck size={12} aria-hidden />
                </span>
                No manual alignment or resizing
              </li>
              <li className="flex items-center gap-2.5">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[color:var(--theme-accent)]/12 text-[color:var(--theme-accent)]">
                  <FiCheck size={12} aria-hidden />
                </span>
                Smart cropping keeps the important parts in frame
              </li>
              <li className="flex items-center gap-2.5">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[color:var(--theme-accent)]/12 text-[color:var(--theme-accent)]">
                  <FiCheck size={12} aria-hidden />
                </span>
                Swap photos and restyle in one click
              </li>
            </ul>
          </Reveal>
          <Reveal delay={0.1}>
            <BeforeAfterDemo
              photos={HERO_PHOTOS}
              collageSrc="/examples/magazine.webp"
              photoCount={6}
            />
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function StepOneVisual() {
  return (
    <div className="preview-checkerboard relative flex h-44 items-center justify-center overflow-hidden rounded-2xl border border-current/10">
      <div className="relative flex items-center justify-center">
        <div className="relative aspect-[4/3] w-24 -translate-x-8 -rotate-6 overflow-hidden rounded-lg border-[3px] border-white bg-white shadow-lg sm:w-28">
          <Image
            src="/samples/photo-1.webp"
            alt=""
            fill
            sizes="120px"
            className="object-cover"
          />
        </div>
        <div className="relative z-10 aspect-[4/3] w-28 overflow-hidden rounded-lg border-[3px] border-white bg-white shadow-xl sm:w-32">
          <Image
            src="/samples/photo-4.webp"
            alt=""
            fill
            sizes="140px"
            className="object-cover"
          />
        </div>
        <div className="relative aspect-[4/3] w-24 translate-x-8 rotate-6 overflow-hidden rounded-lg border-[3px] border-white bg-white shadow-lg sm:w-28">
          <Image
            src="/samples/photo-9.webp"
            alt=""
            fill
            sizes="120px"
            className="object-cover"
          />
        </div>
      </div>
      <span className="absolute right-4 bottom-4 flex h-9 w-9 items-center justify-center rounded-full bg-[color:var(--theme-accent)] text-white shadow-lg">
        <FiUploadCloud size={17} aria-hidden />
      </span>
    </div>
  );
}

function StepTwoVisual() {
  const templates = [
    getTemplate("classic-2x2"),
    getTemplate("polaroid"),
    getTemplate("magazine"),
  ];
  return (
    <div className="preview-checkerboard flex h-44 items-center justify-center gap-2 rounded-2xl border border-current/10 p-3">
      {templates.map((template, index) => (
        <div
          key={template.id}
          className={[
            "flex h-full flex-1 items-center justify-center rounded-xl border bg-[color:color-mix(in_oklch,var(--theme-background)_85%,transparent)] p-1.5 shadow-sm",
            index === 1
              ? "border-[color:var(--theme-accent)] ring-1 ring-[color:var(--theme-accent)]"
              : "border-current/10",
          ].join(" ")}
        >
          <TemplateThumbnail
            template={template}
            imageCount={6}
            aspect={4 / 3}
          />
        </div>
      ))}
    </div>
  );
}

function StepThreeVisual() {
  return (
    <div className="relative h-44 overflow-hidden rounded-2xl border border-current/10 bg-white">
      <Image
        src="/examples/magazine.webp"
        alt="Exported magazine collage example"
        fill
        sizes="(max-width: 768px) 100vw, 360px"
        className="object-cover"
      />
      <span className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full bg-black/70 px-3 py-1.5 text-[11px] font-medium text-white backdrop-blur-sm">
        <FiDownload size={12} aria-hidden />
        PNG · JPEG · Print-ready
      </span>
    </div>
  );
}

function HowItWorksSection() {
  const steps = [
    {
      number: "01",
      title: "Add your photos",
      text: "Drop in a handful of favourites — or a whole camera roll. They stay on your device the whole time.",
      visual: <StepOneVisual />,
    },
    {
      number: "02",
      title: "Pick a template",
      text: "Choose from ready-made layouts, polaroids, mosaics and occasion presets. PhotoWeave arranges every photo for you.",
      visual: <StepTwoVisual />,
    },
    {
      number: "03",
      title: "Download & share",
      text: "Fine-tune spacing, colours, frames or captions, then export a high-resolution image for social or print.",
      visual: <StepThreeVisual />,
    },
  ];

  return (
    <section id="how-it-works" className="scroll-mt-24 py-14 sm:py-20">
      <div className="container mx-auto px-4">
        <Reveal className="mx-auto mb-10 max-w-2xl text-center">
          <Eyebrow>How it works</Eyebrow>
          <h2 className="font-display text-4xl leading-tight sm:text-5xl">
            Three steps. Zero design skills.
          </h2>
          <p className="mt-3 text-lg opacity-65">
            Upload, choose a look, and download. That&apos;s the whole process.
          </p>
        </Reveal>
        <div className="grid gap-5 md:grid-cols-3">
          {steps.map((step, index) => (
            <Reveal key={step.number} delay={index * 0.08}>
              <div className="flex h-full flex-col gap-4 rounded-3xl border border-[color:color-mix(in_oklch,var(--theme-text)_12%,transparent)] bg-[color:color-mix(in_oklch,var(--theme-background)_65%,transparent)] p-5 shadow-sm backdrop-blur-sm">
                {step.visual}
                <div>
                  <p className="font-mono text-xs font-semibold text-[color:var(--theme-accent)]">
                    {step.number}
                  </p>
                  <h3 className="font-display mt-1 text-2xl">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed opacity-65">
                    {step.text}
                  </p>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

const PRIVACY_FAQS = [
  {
    question: "What happens to my photos?",
    answer:
      "When you add photos, they are decoded, cropped and rendered entirely inside your browser. They are never uploaded to PhotoWeave or any third-party server, and no account is required.",
  },
  {
    question: "What happens when I close or refresh the browser?",
    answer:
      "Your selected photos and edits live only in temporary browser memory while the tab is open. Refreshing, closing the tab or leaving the page discards them — there is no cloud project or photo history to delete.",
  },
  {
    question: "Is anything stored locally?",
    answer:
      "PhotoWeave does not save your photos, collages or editing history in browser storage. The only local data is your light/dark theme preference. There are no tracking scripts or advertising cookies.",
  },
  {
    question: "Does face-aware cropping send my photos anywhere?",
    answer:
      "No. The MediaPipe face detector runtime and model are downloaded from a CDN the first time you enable face-aware cropping, then detection runs locally on your device. That feature needs an internet connection and WebGL; the rest of the editor works without it.",
  },
];

function PrivacySection() {
  return (
    <section id="privacy" className="scroll-mt-24 py-14 sm:py-20">
      <div className="container mx-auto px-4">
        <Reveal>
          <div className="relative overflow-hidden rounded-[32px] border border-[color:color-mix(in_oklch,var(--theme-text)_12%,transparent)] bg-[linear-gradient(135deg,color-mix(in_oklch,var(--theme-primary)_15%,transparent),color-mix(in_oklch,var(--theme-accent)_12%,transparent))] p-5 shadow-xl backdrop-blur-sm sm:p-10">
            <div
              aria-hidden
              className="pointer-events-none absolute -top-24 -right-16 -z-10 h-72 w-72 rounded-full bg-[color:var(--theme-primary)]/20 blur-3xl"
            />
            <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:gap-12">
              <div>
                <Eyebrow>Privacy by design</Eyebrow>
                <h2 className="font-display text-4xl leading-tight sm:text-5xl">
                  Your photos stay{" "}
                  <span className="text-gradient">yours.</span>
                </h2>
                <p className="mt-4 text-lg leading-relaxed opacity-75">
                  Photos are processed locally in your browser. You don&apos;t
                  need to upload your personal memories to a server.
                </p>
                <ul className="mt-6 space-y-2.5 text-sm sm:text-base">
                  <li className="flex items-center gap-2.5">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[color:var(--theme-accent)]/12 text-[color:var(--theme-accent)]">
                      <FiCheck size={12} aria-hidden />
                    </span>
                    No photo uploads
                  </li>
                  <li className="flex items-center gap-2.5">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[color:var(--theme-accent)]/12 text-[color:var(--theme-accent)]">
                      <FiCheck size={12} aria-hidden />
                    </span>
                    No account required
                  </li>
                  <li className="flex items-center gap-2.5">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[color:var(--theme-accent)]/12 text-[color:var(--theme-accent)]">
                      <FiCheck size={12} aria-hidden />
                    </span>
                    No photo history stored
                  </li>
                </ul>
                <a
                  href="#privacy-faq"
                  className="mt-6 inline-flex items-center gap-2 rounded-full border border-current/20 px-4 py-2 text-sm transition hover:bg-white/5"
                >
                  How your photos are handled
                  <FiArrowRight aria-hidden />
                </a>
              </div>

              <div className="preview-checkerboard flex items-center justify-center overflow-hidden rounded-[28px] border border-current/10 p-4 shadow-lg sm:p-6">
                <div className="w-full rounded-2xl border border-current/10 bg-[color:color-mix(in_oklch,var(--theme-background)_90%,transparent)] p-4 shadow-xl backdrop-blur-sm sm:p-5">
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5" aria-hidden>
                      <span className="h-2.5 w-2.5 rounded-full bg-red-400/80" />
                      <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-current/10 px-2.5 py-1 text-[10px] font-medium opacity-75">
                      <FiLock size={11} aria-hidden />
                      On-device workspace
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex shrink-0 -space-x-3">
                      {[
                        "/samples/photo-2.webp",
                        "/samples/photo-5.webp",
                        "/samples/photo-8.webp",
                      ].map((src) => (
                        <span
                          key={src}
                          className="relative h-16 w-16 overflow-hidden rounded-xl border-2 border-white bg-white shadow sm:h-20 sm:w-20"
                        >
                          <Image
                            src={src}
                            alt=""
                            fill
                            sizes="80px"
                            className="object-cover"
                          />
                        </span>
                      ))}
                    </div>
                    <div className="flex shrink-0 flex-col items-center gap-1 text-[color:var(--theme-accent)]">
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[color:var(--theme-accent)]/12">
                        <FiShield size={19} aria-hidden />
                      </span>
                      <span className="text-[9px] font-semibold tracking-wide uppercase">
                        Local
                      </span>
                    </div>
                    <div className="relative aspect-[4/3] min-w-0 flex-1 overflow-hidden rounded-xl border border-current/10 bg-white shadow">
                      <Image
                        src="/examples/magazine.webp"
                        alt="Collage rendered locally in the browser"
                        fill
                        sizes="(max-width: 1024px) 40vw, 280px"
                        className="object-cover"
                      />
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2 text-[10px] opacity-55">
                    <span>Your photos</span>
                    <span>Processed in your browser</span>
                    <span>Your download</span>
                  </div>
                </div>
              </div>
            </div>

            <div
              id="privacy-faq"
              className="mt-8 grid scroll-mt-24 gap-3 border-t border-current/10 pt-6 md:grid-cols-2"
            >
              {PRIVACY_FAQS.map((item, index) => (
                <details
                  key={item.question}
                  open={index === 0}
                  className="group rounded-2xl border border-[color:color-mix(in_oklch,var(--theme-text)_12%,transparent)] bg-[color:color-mix(in_oklch,var(--theme-background)_68%,transparent)] p-4 backdrop-blur-sm [&_summary::-webkit-details-marker]:hidden"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium">
                    {item.question}
                    <span
                      className="text-lg leading-none opacity-50 transition-transform group-open:rotate-45"
                      aria-hidden
                    >
                      +
                    </span>
                  </summary>
                  <p className="mt-2 text-sm leading-relaxed opacity-65">
                    {item.answer}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function TemplatesFeatureVisual() {
  const templates = [
    getTemplate("classic-2x2"),
    getTemplate("polaroid"),
    getTemplate("heart"),
    getTemplate("scrapbook"),
  ];
  return (
    <div className="preview-checkerboard grid h-44 min-h-0 grid-cols-4 grid-rows-1 gap-2 overflow-hidden rounded-2xl border border-current/10 p-3">
      {templates.map((template) => (
        <div
          key={template.id}
          className="flex h-full min-h-0 min-w-0 items-center justify-center overflow-hidden rounded-xl border border-current/10 bg-[color:color-mix(in_oklch,var(--theme-background)_85%,transparent)] p-2"
        >
          <TemplateThumbnail
            template={template}
            imageCount={template.recommendedPhotos}
            aspect={1}
          />
        </div>
      ))}
    </div>
  );
}

function CustomizeFeatureVisual() {
  return (
    <div className="preview-checkerboard relative flex h-44 items-center justify-center overflow-hidden rounded-2xl border border-current/10">
      <div className="relative aspect-[4/3] w-40 -rotate-2 overflow-hidden rounded-sm border-[7px] border-white bg-white pb-5 shadow-xl sm:w-48">
        <div className="relative h-full w-full overflow-hidden">
          <Image
            src="/samples/photo-6.webp"
            alt=""
            fill
            sizes="200px"
            className="object-cover"
          />
        </div>
        <span className="absolute bottom-1 left-0 w-full text-center font-serif text-[10px] text-neutral-700">
          Summer days
        </span>
      </div>
      <div className="absolute top-4 right-4 flex flex-col gap-2">
        <div className="flex items-center gap-1.5 rounded-full border border-current/10 bg-[color:color-mix(in_oklch,var(--theme-background)_85%,transparent)] px-2.5 py-1.5 shadow-sm">
          {["#ffffff", "#f4a261", "#2a9d8f", "#1e293b"].map((color) => (
            <span
              key={color}
              className="h-3.5 w-3.5 rounded-full border border-black/10"
              style={{ backgroundColor: color }}
            />
          ))}
        </div>
        <span className="inline-flex items-center gap-1.5 self-end rounded-full border border-current/10 bg-[color:color-mix(in_oklch,var(--theme-background)_85%,transparent)] px-2.5 py-1.5 text-[10px] shadow-sm">
          <FiSliders size={11} aria-hidden />
          Border · Shadow · Caption
        </span>
      </div>
    </div>
  );
}

function PrivacyFeatureVisual() {
  return (
    <div className="preview-checkerboard relative flex h-44 items-center justify-center overflow-hidden rounded-2xl border border-current/10 p-4">
      <div className="relative flex w-full max-w-xs items-center gap-3 rounded-2xl border border-current/10 bg-[color:color-mix(in_oklch,var(--theme-background)_88%,transparent)] p-3 shadow-lg backdrop-blur-sm">
        <div className="flex -space-x-3">
          {["/samples/photo-2.webp", "/samples/photo-5.webp", "/samples/photo-8.webp"].map(
            (src) => (
              <span
                key={src}
                className="relative h-14 w-14 overflow-hidden rounded-xl border-2 border-white bg-white shadow"
              >
                <Image
                  src={src}
                  alt=""
                  fill
                  sizes="64px"
                  className="object-cover"
                />
              </span>
            ),
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-xs font-semibold">
            <FiShield
              size={13}
              aria-hidden
              className="text-[color:var(--theme-accent)]"
            />
            Stays on this device
          </p>
          <p className="mt-1 text-[11px] opacity-55">
            No uploads. No accounts.
          </p>
        </div>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[color:var(--theme-accent)]/10 text-[color:var(--theme-accent)]">
          <FiLock size={16} aria-hidden />
        </span>
      </div>
    </div>
  );
}

function ExportFeatureVisual() {
  return (
    <div className="preview-checkerboard flex h-44 items-center justify-center gap-3 overflow-hidden rounded-2xl border border-current/10 p-3">
      <div className="relative aspect-[4/3] w-36 overflow-hidden rounded-xl border border-black/5 bg-white shadow-lg sm:w-44">
        <Image
          src="/examples/classic-2x2.webp"
          alt=""
          fill
          sizes="200px"
          className="object-cover"
        />
      </div>
      <div className="flex flex-col gap-2">
        {["PNG", "JPEG", "Print 300 DPI"].map((label) => (
          <span
            key={label}
            className="inline-flex items-center gap-1.5 rounded-full border border-current/10 bg-[color:color-mix(in_oklch,var(--theme-background)_88%,transparent)] px-3 py-1.5 text-[11px] font-medium shadow-sm"
          >
            <FiDownload size={11} aria-hidden />
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}

function FeaturesSection() {
  const features = [
    {
      icon: <FiLayers aria-hidden />,
      title: "25 ready-made templates",
      text: "Grids, polaroids, scrapbook pages, mosaics, heart shapes, social formats and occasion presets — switch anytime.",
      visual: <TemplatesFeatureVisual />,
    },
    {
      icon: <FiSliders aria-hidden />,
      title: "Make it yours",
      text: "Adjust spacing, colours, frames, corners, shadows, captions, text overlays and cropping with live preview.",
      visual: <CustomizeFeatureVisual />,
    },
    {
      icon: <FiLock aria-hidden />,
      title: "Private by design",
      text: "All image processing happens locally in your browser. Your photos are never uploaded to a server.",
      visual: <PrivacyFeatureVisual />,
    },
    {
      icon: <FiDownload aria-hidden />,
      title: "Export anywhere",
      text: "Download high-resolution JPEG or PNG files for stories, posts, gifts or print-ready projects.",
      visual: <ExportFeatureVisual />,
    },
  ];

  return (
    <section className="py-14 sm:py-20">
      <div className="container mx-auto px-4">
        <Reveal className="mx-auto mb-10 max-w-2xl text-center">
          <Eyebrow>Made for real memories</Eyebrow>
          <h2 className="font-display text-4xl leading-tight sm:text-5xl">
            Visual control, without the learning curve.
          </h2>
          <p className="mt-3 text-lg opacity-65">
            Everything you need to turn photos into something worth sharing.
          </p>
        </Reveal>
        <div className="grid gap-5 md:grid-cols-2">
          {features.map((feature, index) => (
            <Reveal key={feature.title} delay={(index % 2) * 0.08}>
              <div className="flex h-full flex-col gap-4 rounded-3xl border border-[color:color-mix(in_oklch,var(--theme-text)_12%,transparent)] bg-[color:color-mix(in_oklch,var(--theme-background)_65%,transparent)] p-5 shadow-sm backdrop-blur-sm sm:p-6">
                {feature.visual}
                <div>
                  <h3 className="font-display flex items-center gap-2 text-2xl">
                    <span className="text-[color:var(--theme-accent)]">
                      {feature.icon}
                    </span>
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed opacity-65">
                    {feature.text}
                  </p>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function ExamplesSection() {
  return (
    <section className="py-14 sm:py-20">
      <div className="container mx-auto px-4">
        <Reveal className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Eyebrow>Made with PhotoWeave</Eyebrow>
            <h2 className="font-display text-4xl leading-tight sm:text-5xl">
              Real collages, made in seconds.
            </h2>
          </div>
          <p className="max-w-md text-sm opacity-60 sm:text-right">
            Every example below was exported straight from the editor using the
            built-in templates.
          </p>
        </Reveal>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {EXAMPLES.map((example, index) => (
            <Reveal key={example.title} delay={index * 0.06}>
              <figure className="group flex h-full flex-col gap-2">
                <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-[color:color-mix(in_oklch,var(--theme-text)_12%,transparent)] bg-white shadow-md transition-transform duration-300 group-hover:-translate-y-1">
                  <Image
                    src={example.src}
                    alt={`${example.title} collage example`}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 300px"
                    className="object-cover"
                  />
                </div>
                <figcaption className="flex items-center justify-between gap-2 px-1 text-sm">
                  <span className="font-display text-base">{example.title}</span>
                  <span className="text-xs opacity-50">{example.meta}</span>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>

        <Reveal className="mt-8 flex flex-col items-center justify-between gap-4 rounded-2xl border border-[color:color-mix(in_oklch,var(--theme-text)_12%,transparent)] bg-[color:color-mix(in_oklch,var(--theme-background)_65%,transparent)] p-5 backdrop-blur-sm sm:flex-row sm:p-6">
          <div>
            <p className="font-display text-xl">
              Tried it? Tell us what you think.
            </p>
            <p className="mt-1 text-sm opacity-60">
              PhotoWeave is built in the open — feedback, ideas and bug reports
              are welcome on GitHub.
            </p>
          </div>
          <Link
            href="https://github.com/kLaz3r/photoweave/issues"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-2 rounded-full border border-current/20 px-4 py-2 text-sm transition hover:bg-white/5"
          >
            Share feedback
            <FiExternalLink size={13} aria-hidden />
          </Link>
        </Reveal>
      </div>
    </section>
  );
}

function FinalCTASection() {
  return (
    <section className="py-16 sm:py-24">
      <div className="container mx-auto px-4">
        <Reveal>
          <div className="relative overflow-hidden rounded-[32px] border border-[color:color-mix(in_oklch,var(--theme-text)_12%,transparent)] bg-[linear-gradient(135deg,color-mix(in_oklch,var(--theme-accent)_18%,transparent),color-mix(in_oklch,var(--theme-primary)_14%,transparent))] px-6 py-12 text-center shadow-xl backdrop-blur-sm sm:px-12 sm:py-16">
            <div
              aria-hidden
              className="pointer-events-none absolute -top-24 left-1/2 -z-10 h-64 w-[520px] -translate-x-1/2 rounded-full bg-[color:var(--theme-accent)]/20 blur-3xl"
            />
            <Eyebrow>Ready when you are</Eyebrow>
            <h2 className="font-display mx-auto max-w-3xl text-4xl leading-tight sm:text-6xl">
              Turn your favorite photos into your next{" "}
              <span className="text-gradient">favorite thing.</span>
            </h2>
            <div className="mt-8 flex justify-center">
              <Link
                href="/collage"
                className="bg-accent inline-flex items-center gap-2 rounded-full px-8 py-4 text-lg font-bold text-white shadow-lg shadow-[color:var(--theme-accent)]/25 transition-all hover:scale-[1.02] hover:opacity-95 active:scale-[0.98] sm:px-10 sm:text-xl"
              >
                Create your collage
                <FiArrowRight aria-hidden />
              </Link>
            </div>
            <p className="mt-4 text-xs opacity-55 sm:text-sm">
              Free · Private by design · No installation
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export default function HomePage() {
  return (
    <main className="text-text relative flex min-h-screen w-full flex-col">
      <HeroSection />
      <BeforeAfterSection />
      <HowItWorksSection />
      <PrivacySection />
      <FeaturesSection />
      <ExamplesSection />
      <FinalCTASection />
    </main>
  );
}
