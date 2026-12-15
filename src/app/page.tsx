import Image from "next/image";
import Link from "next/link";
import { PiUserFill } from "react-icons/pi";
import HeroBackground from "~/components/HeroBackground";
import { Reveal } from "~/components/Reveal";
import {
  CollageIllustration,
  CreateShareIcon,
  ScreenToFrameIcon,
  SmartLayoutsIcon,
} from "~/components/icons";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "~/components/ui/accordion";

const HeroSection = () => {
  return (
    <section className="relative flex min-h-screen w-full items-center justify-center">
      <HeroBackground blur={100} width={960} height={540} opacity={0.2} />
      <div className="container mt-[100px] flex h-[calc(100vh-100px)] flex-col items-center justify-between md:flex-row">
        <div className="flex w-full flex-col gap-6 md:w-1/2">
          <Reveal delay={0.1} inView={false}>
            <h1 className="font-display text-5xl md:text-8xl">
              Turn your photo chaos into{" "}
              <span className="text-gradient">COLLAGE</span> magic.
            </h1>
          </Reveal>
          <Reveal delay={0.22} inView={false}>
            <p className="text-lg md:text-2xl">
              PhotoWeave intelligently arranges your best memories into a
              stunning collage, automatically. No fuss, just fun.
            </p>
          </Reveal>
          <Reveal
            delay={0.34}
            inView={false}
            className="flex flex-col items-center gap-4 md:flex-row"
          >
            <Link
              href="/collage"
              className="bg-accent inline-block rounded-full px-8 py-4 text-2xl font-bold text-white transition-transform hover:scale-[1.03] active:scale-[0.98]"
            >
              Start Weaving!
            </Link>
            <p className="text-lg">
              Free and private — <br /> all processing stays in your browser.
            </p>
          </Reveal>
        </div>
        <Reveal delay={0.2} inView={false}>
          <div className="animate-float">
            <Image
              className="w-full rotate-[10deg] md:w-auto"
              src="/hero-photo.webp"
              alt="PhotoWeave collage preview showing a beautifully arranged photo grid"
              width={600}
              height={734}
              priority
              sizes="(max-width: 768px) 100vw, 600px"
            />
          </div>
        </Reveal>
      </div>
    </section>
  );
};

const FeaturesSection = () => {
  return (
    <section className="py-20">
      <Reveal className="container mx-auto">
        <div className="grid grid-cols-1 gap-16 md:grid-cols-3">
          {/* Feature 1 */}
          <div className="flex flex-col gap-3">
            <div className="flex flex-row items-center gap-3">
              <SmartLayoutsIcon height={40} />
              <h3 className="font-display text-2xl text-[var(--theme-accent)]">
                Instant, Smart Layouts
              </h3>
            </div>
            <p className="text-lg leading-relaxed">
              Just select your photos and watch as our layout engine
              &apos;weaves&apos; them into the perfect layout in seconds. No
              more dragging, dropping, or resizing!
            </p>
          </div>

          {/* Feature 2 */}
          <div className="flex flex-col gap-3">
            <div className="flex flex-row items-center gap-3">
              <CreateShareIcon height={40} />
              <h3 className="font-display text-2xl text-[var(--theme-accent)]">
                Create &amp; Share Instantly
              </h3>
            </div>
            <p className="text-lg leading-relaxed">
              Skip the app stores. PhotoWeave works instantly in your browser on
              any device, letting you create and share a beautiful collage in
              just a few clicks.
            </p>
          </div>

          {/* Feature 3 */}
          <div className="flex flex-col gap-3">
            <div className="flex flex-row items-center gap-3">
              <ScreenToFrameIcon height={40} />
              <h3 className="font-display text-2xl text-[var(--theme-accent)]">
                From Screen to Frame
              </h3>
            </div>
            <p className="text-lg leading-relaxed">
              Download every collage in stunning high resolution, perfect for
              anything from a phone screen to a poster on your wall. No blur,
              just beauty.
            </p>
          </div>
        </div>
      </Reveal>
    </section>
  );
};

const FrameSection = () => {
  return (
    <section className="py-24">
      <Reveal
        className="container mx-auto grid grid-cols-1 items-center gap-12 md:grid-cols-2"
        amount={0.25}
      >
        <div className="flex flex-col gap-6">
          <h2 className="font-display text-5xl leading-12 md:text-6xl md:leading-tight">
            Bring your whole holiday adventure into a <br />{" "}
            <span className="text-gradient">single, beautiful</span> frame.
          </h2>
          <p className="text-xl md:text-2xl">
            Don&apos;t let your favorite moments get lost in your camera roll.
            Tell the whole story at a glance and relive the fun over and over
            again.
          </p>
          <ul className="list-disc space-y-3 pl-6 text-xl">
            <li>Showcase every highlight, from beach days to city nights</li>
            <li>Combine photos from multiple phones into one epic story</li>
            <li>Create the perfect &apos;thank you&apos; card for travel buddies</li>
            <li>Print it for a real-life photo frame that makes you smile</li>
          </ul>
        </div>

        <div className="flex w-full items-center justify-center">
          <div className="w-full max-w-[350px] md:max-w-[700px]">
            <CollageIllustration
              className="h-auto w-full"
              title="Collage frame illustration"
            />
          </div>
        </div>
      </Reveal>
    </section>
  );
};

const PhoneSection = () => {
  return (
    <section className="py-24">
      <Reveal
        className="container mx-auto grid grid-cols-1 items-center gap-12 md:grid-cols-2"
        amount={0.25}
      >
        <div className="flex items-center justify-center self-center">
          <Image
            src="/phone.webp"
            alt="PhotoWeave collage displayed on a mobile phone screen"
            width={520}
            height={565}
            sizes="(max-width: 768px) 280px, 520px"
          />
        </div>

        <div className="flex flex-col gap-6">
          <h2 className="font-display text-6xl leading-16 md:text-6xl">
            Your camera roll’s new
            <br />
            <span className="text-gradient">best friend.</span>
          </h2>
          <p className="text-xl md:text-2xl">
            PhotoWeave transforms that endless scroll of pictures into a
            collection of cherished memories you&apos;ll actually want to look
            at, share, and print.
          </p>
          <ul className="list-disc space-y-3 pl-6 text-xl">
            <li>Go from hundreds of pics to one masterpiece</li>
            <li>Rediscover forgotten gems from your gallery</li>
            <li>Perfect for birthdays, parties, and family events</li>
          </ul>
        </div>
      </Reveal>
    </section>
  );
};

type Testimonial = {
  quote: string;
  name: string;
  role: string;
};

const testimonials: Testimonial[] = [
  {
    quote:
      "I finally found a way to share our family vacation photos without sending 50 separate pictures! It took me two minutes. A lifesaver!",
    name: "Maria P.",
    role: "Mom & Weekend Adventurer",
  },
  {
    quote:
      "I used to spend hours in complicated apps. PhotoWeave just gets it. The automatic layouts are surprisingly brilliant. My travel pics have never looked better.",
    name: "Alex J.",
    role: "World Traveler",
  },
  {
    quote:
      "Made a collage for my friend's birthday and it looked SO good. Everyone asked what app I used. Super easy and fun, 10/10 would recommend.",
    name: "Chloe T.",
    role: "Student",
  },
];

const TestimonialsSection = () => {
  return (
    <section className="py-24">
      <div className="container mx-auto">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-3 md:gap-12 xl:gap-16">
          {testimonials.map((t, index) => (
            <Reveal
              key={t.name}
              delay={index * 0.08}
              y={16}
              className="rounded-3xl p-[1px] drop-shadow-lg transition-transform hover:-translate-y-0.5 hover:scale-[1.01]"
              style={{
                background:
                  "linear-gradient(180deg, var(--theme-accent), var(--theme-primary))",
              }}
            >
              <div className="bg-background flex h-full flex-col justify-between rounded-3xl p-8 md:p-10">
                <p className="text-lg leading-relaxed md:text-xl">
                  “{t.quote}”
                </p>
                <div className="mt-10 flex items-center gap-4">
                  <div className="bg-primary flex h-14 w-14 items-center justify-center rounded-full">
                    <PiUserFill
                      className="text-[var(--theme-illustration-dark)]"
                      size={28}
                    />
                  </div>
                  <div className="flex flex-col">
                    <span className="font-display text-2xl font-bold">
                      {t.name}
                    </span>
                    <span className="text-sm opacity-80 md:text-base">
                      {t.role}
                    </span>
                  </div>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
};

const FAQSection = () => {
  return (
    <section className="py-24">
      <Reveal
        className="container mx-auto grid grid-cols-1 gap-8 md:grid-cols-2"
        amount={0.25}
      >
        <div className="flex flex-col gap-4">
          <h2 className="font-display text-center text-6xl leading-tight md:text-left md:text-6xl">
            Spend less time editing, more time remembering.
          </h2>
          <p className="text-xl md:text-2xl">
            PhotoWeave is the simplest, most cheerful way to gather your
            memories. Just pick your photos, and our smart tech handles the
            rest, creating something beautiful you&apos;ll be excited to share.
          </p>
        </div>

        <div>
          <Accordion
            type="single"
            collapsible
            className="divide-y divide-[color:rgba(0,0,0,0.08)] dark:divide-[color:rgba(255,255,255,0.1)]"
          >
            <AccordionItem value="q1">
              <AccordionTrigger className="text-2xl">
                Is PhotoWeave free to use?
              </AccordionTrigger>
              <AccordionContent>
                Yes. You can create collages for free. Premium export options
                may be offered later, but the core experience will remain free.
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="q2">
              <AccordionTrigger className="text-2xl">
                How many photos can I add to one collage?
              </AccordionTrigger>
              <AccordionContent>
                Add as many as you like—our smart layout adapts. For best
                results, we recommend 10–50 photos.
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="q3">
              <AccordionTrigger className="text-2xl">
                Does this work on my phone?
              </AccordionTrigger>
              <AccordionContent>
                Absolutely. PhotoWeave is a web app that works on modern
                browsers across iOS, Android, and desktop.
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="q4">
              <AccordionTrigger className="text-2xl">
                Can I make adjustments to the final collage?
              </AccordionTrigger>
              <AccordionContent>
                Yes—you can shuffle layouts, swap photos, and fine‑tune the
                arrangement before exporting.
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="q5">
              <AccordionTrigger className="text-2xl">
                What happens to my photos? Are they private?
              </AccordionTrigger>
              <AccordionContent>
                Your photos never leave your device. Everything is processed
                locally in your browser and nothing is uploaded or shared.
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      </Reveal>
    </section>
  );
};

const FinalCTASection = () => {
  return (
    <section className="py-28">
      <Reveal
        className="container mx-auto flex flex-col items-center justify-center gap-6 text-center"
        amount={0.3}
      >
        <p className="text-2xl opacity-80 md:text-xl">
          You pick the pics. <br /> We do the magic.
        </p>
        <h2 className="font-display text-6xl leading-16 md:text-7xl">
          Ready to weave your
          <br />
          <span className="text-gradient">own story?</span>
        </h2>
        <Link
          href="/collage"
          className="bg-accent inline-block rounded-full px-10 py-5 text-2xl font-bold text-white shadow-lg transition-all hover:scale-[1.03] hover:opacity-90 active:scale-[0.98]"
        >
          Start Weaving!
        </Link>
      </Reveal>
    </section>
  );
};

export default function HomePage() {
  return (
    <main className="text-text relative flex min-h-screen w-screen max-w-screen flex-col items-center justify-center">
      <div className="relative z-10 flex w-screen max-w-screen flex-col items-center justify-center px-4">
        <HeroSection />
        <FeaturesSection />
        <FrameSection />
        <PhoneSection />
        <TestimonialsSection />
        <FAQSection />
        <FinalCTASection />
      </div>
    </main>
  );
}
