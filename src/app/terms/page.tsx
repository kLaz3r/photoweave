import type { Metadata } from "next";
import Link from "next/link";
import { siteMetadata } from "~/lib/seo";

export const metadata: Metadata = {
  title: "Terms of Use",
  description:
    "Terms of Use for PhotoWeave, a free in-browser photo collage editor that processes images locally on your device.",
  alternates: { canonical: "/terms" },
};

const SECTION_CLASS = "space-y-4";

export default function TermsPage() {
  return (
    <main
      id="main-content"
      className="text-text container mx-auto mt-28 mb-20 max-w-3xl px-4 sm:px-6"
    >
      <h1 className="font-display text-4xl sm:text-5xl">
        Terms of <span className="text-gradient">Use</span>
      </h1>
      <p className="mt-3 text-sm opacity-60">
        Last updated: December 2026
      </p>

      <div className="mt-10 space-y-8 text-sm leading-relaxed opacity-85 sm:text-base">
        <section className={SECTION_CLASS}>
          <h2 className="font-display text-2xl">Using PhotoWeave</h2>
          <p>
            PhotoWeave is provided free of charge as a browser-based tool for
            creating photo collages. By using the site you agree to these
            terms. If you do not agree, please do not use the service.
          </p>
        </section>

        <section className={SECTION_CLASS}>
          <h2 className="font-display text-2xl">Your content</h2>
          <p>
            You retain all rights to the photos you use and the collages you
            create. Because processing happens locally in your browser, we
            never receive, store or claim any rights to your images. You are
            responsible for having the necessary rights to use the photos you
            edit and share.
          </p>
        </section>

        <section className={SECTION_CLASS}>
          <h2 className="font-display text-2xl">No warranty</h2>
          <p>
            PhotoWeave is provided &ldquo;as is&rdquo; and &ldquo;as
            available&rdquo;, without warranties of any kind. Rendering and
            exports depend on your browser and device capabilities, and output
            may vary between browsers. Keep backups of your original photos
            and exported work.
          </p>
        </section>

        <section className={SECTION_CLASS}>
          <h2 className="font-display text-2xl">Limitation of liability</h2>
          <p>
            To the fullest extent permitted by law, the maintainers of
            PhotoWeave are not liable for any indirect, incidental or
            consequential damages, or for any loss of data, arising from your
            use of the site.
          </p>
        </section>

        <section className={SECTION_CLASS}>
          <h2 className="font-display text-2xl">Acceptable use</h2>
          <p>
            Do not use PhotoWeave to create or distribute unlawful or
            infringing content, or attempt to disrupt the availability or
            integrity of the site.
          </p>
        </section>

        <section className={SECTION_CLASS}>
          <h2 className="font-display text-2xl">Changes and contact</h2>
          <p>
            These terms may be updated from time to time; the date above
            reflects the latest revision. Questions? Email{" "}
            <a
              href={`mailto:${siteMetadata.contactEmail}`}
              className="text-[color:var(--theme-accent)] hover:underline"
            >
              {siteMetadata.contactEmail}
            </a>
            . See also our{" "}
            <Link
              href="/privacy"
              className="text-[color:var(--theme-accent)] hover:underline"
            >
              Privacy Policy
            </Link>
            .
          </p>
        </section>
      </div>
    </main>
  );
}
