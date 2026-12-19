import Link from "next/link";
import { FaGithub, FaGlobe, FaLinkedin } from "react-icons/fa";

const CONTACT_CARD_CLASS =
  "bg-background/50 hover:border-accent/30 rounded-2xl border border-white/10 p-8 backdrop-blur-sm transition-all duration-300 hover:-translate-y-1 hover:scale-[1.03]";

export default function AboutPage() {
  return (
    <main
      id="main-content"
      className="text-text relative flex min-h-screen w-screen max-w-screen flex-col items-center justify-center"
    >
      <div className="container mx-auto mt-[100px] px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-4xl">
          {/* Page Title */}
          <h1 className="font-display animate-fade-up mb-8 text-center text-5xl md:text-7xl">
            About <span className="text-gradient">PhotoWeave</span>
          </h1>

          {/* About the Application Section */}
          <section className="mb-16">
            <h2 className="font-display text-primary mb-6 text-3xl md:text-4xl">
              The application
            </h2>
            <div className="prose prose-lg text-text max-w-none space-y-6">
              <p className="text-lg leading-relaxed md:text-xl">
                PhotoWeave is a free, browser-based photo collage generator.
                Pick your photos, choose a layout — Masonry, Grid, Scattered,
                Centered or Spiral — and customize the canvas size, spacing,
                background, shadows, borders and text overlays. Photos can be
                reordered, shuffled or sorted by date, and changes can be undone
                or redone at any time.
              </p>
              <p className="text-lg leading-relaxed md:text-xl">
                Everything is processed locally in your browser — your photos
                are never uploaded to a server. Collages can be exported at full
                resolution as JPEG, PNG or WebP, in pixel dimensions or print
                sizes in millimetres at up to 300 DPI. The live preview is
                rendered at a lower resolution for speed, so layout positions
                may differ slightly from the final export due to rounding.
                After the first visit the app can also work offline.
              </p>
              <p className="text-lg leading-relaxed md:text-xl">
                Face-aware cropping is optional. When enabled, it uses
                MediaPipe&apos;s face detector to center faces when fitting
                photos into the layout, falling back to standard center cropping
                if no faces are found. The self-hosted detector runtime is
                loaded from this site only on first use, so no third-party
                requests are made.
              </p>
              <p className="text-lg leading-relaxed md:text-xl">
                Very large canvases above 60 megapixels are blocked from export
                to avoid exceeding browser canvas and memory limits; lower the
                DPI or choose a smaller print size for very large projects.
              </p>
            </div>
          </section>

          {/* Contact Section */}
          <section>
            <h2 className="font-display text-primary mb-6 text-3xl md:text-4xl">
              Contact
            </h2>
            <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
              <div className={CONTACT_CARD_CLASS}>
                <Link
                  href="https://www.linkedin.com/in/stefan-nasturas/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex flex-col items-center gap-4 text-center"
                >
                  <div className="bg-accent/10 group-hover:bg-accent/20 rounded-full p-6 transition-colors duration-300">
                    <FaLinkedin className="text-accent text-4xl" />
                  </div>
                  <h3 className="font-display text-primary text-xl">
                    LinkedIn
                  </h3>
                  <p className="text-accent text-sm opacity-80">
                    stefan-nasturas
                  </p>
                </Link>
              </div>

              <div className={CONTACT_CARD_CLASS}>
                <Link
                  href="https://github.com/kLaz3r"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex flex-col items-center gap-4 text-center"
                >
                  <div className="bg-accent/10 group-hover:bg-accent/20 rounded-full p-6 transition-colors duration-300">
                    <FaGithub className="text-accent text-4xl" />
                  </div>
                  <h3 className="font-display text-primary text-xl">GitHub</h3>
                  <p className="text-accent text-sm opacity-80">kLaz3r</p>
                </Link>
              </div>

              <div className={CONTACT_CARD_CLASS}>
                <Link
                  href="https://www.stefannasturas.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex flex-col items-center gap-4 text-center"
                >
                  <div className="bg-accent/10 group-hover:bg-accent/20 rounded-full p-6 transition-colors duration-300">
                    <FaGlobe className="text-accent text-4xl" />
                  </div>
                  <h3 className="font-display text-primary text-xl">
                    Portfolio
                  </h3>
                  <p className="text-accent text-sm opacity-80">
                    stefannasturas.com
                  </p>
                </Link>
              </div>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
