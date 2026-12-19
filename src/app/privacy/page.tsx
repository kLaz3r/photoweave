import type { Metadata } from "next";
import Link from "next/link";
import { siteMetadata } from "~/lib/seo";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How PhotoWeave handles your photos and data: everything is processed locally in your browser, with no uploads, accounts, analytics or advertising trackers.",
  alternates: { canonical: "/privacy" },
};

const SECTION_CLASS = "space-y-4";

export default function PrivacyPage() {
  return (
    <main
      id="main-content"
      className="text-text container mx-auto mt-28 mb-20 max-w-3xl px-4 sm:px-6"
    >
      <h1 className="font-display text-4xl sm:text-5xl">
        Privacy <span className="text-gradient">Policy</span>
      </h1>
      <p className="mt-3 text-sm opacity-60">
        Last updated: December 2026
      </p>

      <div className="mt-10 space-y-8 text-sm leading-relaxed opacity-85 sm:text-base">
        <section className={SECTION_CLASS}>
          <h2 className="font-display text-2xl">The short version</h2>
          <p>
            PhotoWeave is a browser-based photo collage editor. Your photos
            never leave your device. There is no account system, no server-side
            database, no analytics and no advertising trackers.
          </p>
        </section>

        <section className={SECTION_CLASS}>
          <h2 className="font-display text-2xl">Your photos</h2>
          <p>
            Images you select are decoded and processed entirely in your
            browser using HTML Canvas, Web Workers and WebAssembly. They are
            never uploaded to our servers or shared with third parties.
          </p>
          <p>
            Exported collages and project files are generated locally and saved
            directly to your device. When you close or refresh the page, the
            photos in the editor are discarded unless you explicitly saved the
            project.
          </p>
        </section>

        <section className={SECTION_CLASS}>
          <h2 className="font-display text-2xl">Local storage on your device</h2>
          <p>
            PhotoWeave uses browser storage solely to remember your own
            settings on your device:
          </p>
          <ul className="list-disc space-y-1 pl-6">
            <li>
              <strong>LocalStorage</strong> stores your theme preference,
              favourite templates, recent templates and saved style presets.
            </li>
            <li>
              <strong>IndexedDB</strong> stores a project when you choose
              &ldquo;Save project&rdquo;, so you can reopen it later in the
              same browser.
            </li>
            <li>
              <strong>Service worker cache</strong> stores the app shell and
              static assets so the editor can open offline.
            </li>
          </ul>
          <p>
            You can clear this data at any time through your browser&rsquo;s
            site data settings.
          </p>
        </section>

        <section className={SECTION_CLASS}>
          <h2 className="font-display text-2xl">Face detection</h2>
          <p>
            Optional face-aware cropping uses a self-hosted build of
            MediaPipe&rsquo;s face detector. The model and runtime are served
            from this website and run locally in your browser. No face images
            or detection results are transmitted anywhere.
          </p>
        </section>

        <section className={SECTION_CLASS}>
          <h2 className="font-display text-2xl">Cookies and analytics</h2>
          <p>
            We do not set advertising or tracking cookies and we do not use
            analytics services. Like most websites, our hosting provider may
            keep standard server logs (such as IP address, user agent and
            requested URL) for security and operational purposes when serving
            the site assets.
          </p>
        </section>

        <section className={SECTION_CLASS}>
          <h2 className="font-display text-2xl">External links</h2>
          <p>
            The site links to external profiles and resources (for example
            GitHub and LinkedIn). Those services are governed by their own
            privacy policies.
          </p>
        </section>

        <section className={SECTION_CLASS}>
          <h2 className="font-display text-2xl">Contact</h2>
          <p>
            Questions about this policy? Email{" "}
            <a
              href={`mailto:${siteMetadata.contactEmail}`}
              className="text-[color:var(--theme-accent)] hover:underline"
            >
              {siteMetadata.contactEmail}
            </a>{" "}
            or read our{" "}
            <Link
              href="/terms"
              className="text-[color:var(--theme-accent)] hover:underline"
            >
              Terms of Use
            </Link>
            .
          </p>
        </section>
      </div>
    </main>
  );
}
