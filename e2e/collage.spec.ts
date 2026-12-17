import fs from "node:fs";
import path from "node:path";
import { expect, test } from "playwright/test";

const sampleImages = [
  "public/hero-photo.webp",
  "public/web-app-manifest-192x192.png",
  "public/web-app-manifest-512x512.png",
].map((file) => path.join(process.cwd(), file));

test("collage editor: upload, layouts, remove/undo, export", async ({
  page,
}) => {
  const runtimeErrors: string[] = [];
  page.on("pageerror", (error) => runtimeErrors.push(error.message));

  await page.goto("/collage");

  const fileInputs = page.locator('input[type="file"]');
  await fileInputs.last().setInputFiles(sampleImages);

  const preview = page.getByAltText("Collage preview");
  await expect(preview).toBeVisible({ timeout: 20_000 });

  // Removing an image then undoing used to crash on a closed ImageBitmap.
  await page.locator('button[aria-label^="Remove image"]').first().click();
  await page.waitForTimeout(500);
  await page.getByRole("button", { name: "Undo" }).click();
  await page.waitForTimeout(500);
  await expect(preview).toBeVisible();

  // Step 2: choose a template
  await page.getByRole("button", { name: "Continue to layout →" }).click();
  await page.getByRole("button", { name: "Memory Wall" }).click();
  await page.waitForTimeout(700);
  await page.getByRole("button", { name: "Focus Layout" }).click();
  await page.waitForTimeout(700);
  await expect(preview).toBeVisible();

  // Step 3: customize
  await page.getByRole("button", { name: "Continue to customize →" }).click();
  await expect(page.getByText("Spacing", { exact: true })).toBeVisible();

  // Step 4: export
  await page.getByRole("button", { name: "Continue to export →" }).click();
  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 30_000 }),
    page.getByRole("button", { name: /Download Collage \(JPEG\)/ }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("photoweave-collage.jpg");

  const downloadPath = await download.path();
  expect(downloadPath).not.toBeNull();
  if (!downloadPath) throw new Error("Download did not produce a file");
  expect(fs.statSync(downloadPath).size).toBeGreaterThan(1000);
  const exportStatus = page.getByRole("status", { name: "Export success" });
  await expect(exportStatus).toContainText("Download complete");
  await expect(exportStatus).toContainText("photoweave-collage.jpg");

  expect(runtimeErrors).toEqual([]);
});

test("export presets, transparent PNG, estimated size and success feedback", async ({
  page,
}) => {
  const runtimeErrors: string[] = [];
  page.on("pageerror", (error) => runtimeErrors.push(error.message));

  await page.goto("/collage");
  await page.locator('input[type="file"]').last().setInputFiles(sampleImages);
  await expect(page.getByAltText("Collage preview")).toBeVisible({
    timeout: 20_000,
  });
  await page.getByRole("button", { name: "Continue to layout →" }).click();
  await page.getByRole("button", { name: "Continue to customize →" }).click();
  await page.getByRole("button", { name: "Continue to export →" }).click();

  // Preset buttons set actual output dimensions + DPI
  await page.getByRole("button", { name: /A4 printing/ }).click();
  await expect(page.getByText("2480 × 3508 px").first()).toBeVisible();
  await expect(page.getByText("300 DPI").first()).toBeVisible();

  await page.getByRole("button", { name: /4 × 6 photo/ }).click();
  await expect(page.getByText("1200 × 1800 px").first()).toBeVisible();

  // Transparent PNG controls
  await page.getByRole("button", { name: /^PNG/ }).click();
  const transparent = page.locator("#transparent-background-toggle");
  await expect(transparent).toBeVisible();
  await transparent.check();
  await expect(page.getByText(/100% lossless PNG/)).toBeVisible();
  await expect(page.getByText(/Estimated file size/)).toBeVisible();

  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 30_000 }),
    page.getByRole("button", { name: /Download Collage \(PNG\)/ }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("photoweave-collage.png");
  const filePath = await download.path();
  expect(filePath).not.toBeNull();
  if (!filePath) throw new Error("PNG download did not produce a file");
  expect(fs.statSync(filePath).size).toBeGreaterThan(1000);
  await expect(
    page.getByRole("status", { name: "Export success" }),
  ).toContainText("1200 × 1800 px");

  // JPEG quality slider
  await page.getByRole("button", { name: /^JPEG/ }).click();
  await page.locator("#export-quality-slider").fill("70");
  await expect(page.getByText(/70% JPEG/)).toBeVisible();

  expect(runtimeErrors).toEqual([]);
});

test("preview workspace: select, rotate, crop, zoom, swap, remove", async ({
  page,
}) => {
  const runtimeErrors: string[] = [];
  page.on("pageerror", (error) => runtimeErrors.push(error.message));

  await page.goto("/collage");
  await page.locator('input[type="file"]').last().setInputFiles(sampleImages);
  const previewImage = page.getByAltText("Collage preview");
  await expect(previewImage).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(500);

  const blocks = page.locator('div[role="button"][aria-label^="Photo "]');
  await expect(blocks).toHaveCount(3);

  // Select + rotate
  await blocks.nth(0).click();
  await expect(page.getByText("Selected:")).toBeVisible();
  await page.getByRole("button", { name: "Rotate right" }).click();
  await expect(blocks.nth(0)).toContainText("90°");
  await page.waitForTimeout(400);

  // Adjust crop dialog
  await page.getByRole("button", { name: "Adjust crop" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.locator("#crop-zoom").fill("1.5");
  await page.getByRole("button", { name: "Apply crop" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.waitForTimeout(400);

  // Zoom + fit
  const zoomLabel = page.getByTitle("Zoom relative to fit-to-screen");
  await page.getByRole("button", { name: "Zoom in" }).click();
  await expect(zoomLabel).toHaveText("125%");
  await page.getByRole("button", { name: "Fit", exact: true }).click();
  await expect(zoomLabel).toHaveText("100%");

  // Drag to swap first two photos
  const box0 = await blocks.nth(0).boundingBox();
  const box1 = await blocks.nth(1).boundingBox();
  if (!box0 || !box1) throw new Error("Preview blocks are not visible");
  await page.mouse.move(box0.x + box0.width / 2, box0.y + box0.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    box1.x + box1.width / 2,
    box1.y + box1.height / 2,
    { steps: 10 },
  );
  await page.mouse.up();
  await expect
    .poll(() => blocks.nth(0).getAttribute("aria-label"))
    .toBe("Photo 1: web-app-manifest-192x192.png");

  // Remove selected photo + undo
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(blocks).toHaveCount(2);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(blocks).toHaveCount(3);

  expect(runtimeErrors).toEqual([]);
});

test("template library: layout templates and format presets apply", async ({
  page,
}) => {
  const runtimeErrors: string[] = [];
  page.on("pageerror", (error) => runtimeErrors.push(error.message));

  await page.goto("/collage");
  await page.locator('input[type="file"]').last().setInputFiles(sampleImages);
  await expect(page.getByAltText("Collage preview")).toBeVisible({
    timeout: 20_000,
  });

  await page.getByRole("button", { name: "Continue to layout →" }).click();
  const library = page.getByRole("region", {
    name: /Template library/i,
  });
  await expect(
    page.getByRole("heading", { name: /Template library/i }),
  ).toBeVisible();
  await expect(
    library.getByRole("button", { name: "Classic 2×2" }),
  ).toBeVisible();
  await expect(
    library.getByRole("button", { name: "Travel Memories" }),
  ).toBeVisible();

  await library.getByRole("button", { name: "Heart" }).click();
  await expect(library.getByRole("button", { name: "Heart" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.waitForTimeout(500);

  // Category filter + search
  await library.getByRole("button", { name: "Shape-Based" }).click();
  await expect(
    library.getByRole("button", { name: "Number Mosaic" }),
  ).toBeVisible();
  await expect(
    library.getByRole("button", { name: "Classic 2×2" }),
  ).toHaveCount(0);
  await library.getByRole("button", { name: "All", exact: true }).click();

  // Automatic suggestions are shown after upload
  await expect(
    page.getByRole("heading", { name: /Suggested for \d+ photos/ }),
  ).toBeVisible();

  await library
    .getByRole("searchbox", { name: "Search templates" })
    .fill("Polaroid");
  await expect(
    library.getByRole("button", { name: /^Polaroid —/ }),
  ).toBeVisible();
  await expect(
    library.getByRole("button", { name: "Classic 2×2" }),
  ).toHaveCount(0);
  await library
    .getByRole("searchbox", { name: "Search templates" })
    .fill("");
  await library.getByRole("button", { name: "All", exact: true }).click();

  await library.getByRole("button", { name: "Instagram Story" }).click();
  await expect(
    library.getByRole("button", { name: "Instagram Story" }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(500);
  await page.getByRole("button", { name: "Continue to customize →" }).click();
  await page.getByRole("button", { name: "Continue to export →" }).click();
  await expect(page.getByText(/1080 × 1920 px/).first()).toBeVisible();

  expect(runtimeErrors).toEqual([]);
});

test("shuffle rearranges photos and template-specific controls appear", async ({
  page,
}) => {
  const runtimeErrors: string[] = [];
  page.on("pageerror", (error) => runtimeErrors.push(error.message));

  await page.goto("/collage");
  await page.locator('input[type="file"]').last().setInputFiles(sampleImages);
  await expect(page.getByAltText("Collage preview")).toBeVisible({
    timeout: 20_000,
  });
  await page.getByRole("button", { name: "Continue to layout →" }).click();

  const library = page.getByRole("region", { name: /Template library/i });
  await library.getByRole("button", { name: /^Polaroid —/ }).click();
  await page.waitForTimeout(700);

  const blocks = page.locator('div[role="button"][aria-label^="Photo "]');
  const before = await blocks.evaluateAll((els) =>
    els.map((el) => el.getAttribute("aria-label")),
  );
  await page.getByRole("button", { name: "Shuffle", exact: true }).click();
  await expect
    .poll(async () => {
      const after = await blocks.evaluateAll((els) =>
        els.map((el) => el.getAttribute("aria-label")),
      );
      return JSON.stringify(after) !== JSON.stringify(before);
    })
    .toBe(true);
  await expect(library.getByRole("button", { name: /^Polaroid —/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await page.getByRole("button", { name: "Continue to customize →" }).click();
  await expect(page.locator("#border-width-slider")).toBeVisible();
  await expect(page.locator("#background-texture-select")).toBeVisible();
  await expect(page.locator("#template-headline")).toHaveCount(0);

  await page.getByRole("button", { name: "← Back" }).click();
  await library.getByRole("button", { name: /^Magazine —/ }).click();
  await page.waitForTimeout(500);
  await page.getByRole("button", { name: "Continue to customize →" }).click();
  await expect(page.locator("#template-headline")).toBeVisible();
  await expect(page.locator("#template-main-photo")).toBeVisible();
  await page.locator("#template-headline").fill("Summer Memories");
  await page.waitForTimeout(600);
  await expect(page.locator("#template-headline")).toHaveValue(
    "Summer Memories",
  );

  expect(runtimeErrors).toEqual([]);
});

test("formats and corrupted files are handled gracefully", async ({ page }) => {
  const runtimeErrors: string[] = [];
  page.on("pageerror", (error) => runtimeErrors.push(error.message));

  await page.goto("/collage");
  await page.locator('input[type="file"]').last().setInputFiles([
    {
      name: "photo.webp",
      mimeType: "image/webp",
      buffer: fs.readFileSync(
        path.join(process.cwd(), "public/samples/photo-1.webp"),
      ),
    },
    {
      name: "graphic.png",
      mimeType: "image/png",
      buffer: fs.readFileSync(
        path.join(process.cwd(), "public/web-app-manifest-192x192.png"),
      ),
    },
    {
      name: "large.jpg",
      mimeType: "image/jpeg",
      buffer: fs.readFileSync(
        path.join(process.cwd(), "public/hero-photo.jpg"),
      ),
    },
    {
      name: "corrupt.heic",
      mimeType: "image/heic",
      buffer: Buffer.from("this is not a real heic image"),
    },
    {
      name: "corrupt.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from("broken jpeg data"),
    },
  ]);

  await expect(page.getByAltText("Collage preview")).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByText("3 photos").first()).toBeVisible();
  await expect(page.getByText(/could not be read as images/i)).toBeVisible();
  // Valid images still work for export
  await page.getByRole("button", { name: "Continue to layout →" }).click();
  await expect(page.getByRole("region", { name: /Template library/i })).toBeVisible();

  expect(runtimeErrors).toEqual([]);
});

test("large upload batch of 50 photos stays usable", async ({ page }) => {
  test.setTimeout(120_000);
  const runtimeErrors: string[] = [];
  page.on("pageerror", (error) => runtimeErrors.push(error.message));

  await page.goto("/collage");
  const sample = path.join(process.cwd(), "public/samples/photo-1.webp");
  await page
    .locator('input[type="file"]')
    .last()
    .setInputFiles(Array.from({ length: 50 }, () => sample));

  await expect(page.getByAltText("Collage preview")).toBeVisible({
    timeout: 45_000,
  });
  await expect(page.getByText("50 photos").first()).toBeVisible();
  await page.getByRole("button", { name: "Continue to layout →" }).click();
  const library = page.getByRole("region", { name: /Template library/i });
  await library.getByRole("button", { name: /^Photo Wall —/ }).click();
  await page.waitForTimeout(1200);
  await expect(page.getByAltText("Collage preview")).toBeVisible();

  expect(runtimeErrors).toEqual([]);
});

test("mobile editor flow works on a small screen", async ({ page }) => {
  test.setTimeout(90_000);
  const runtimeErrors: string[] = [];
  page.on("pageerror", (error) => runtimeErrors.push(error.message));
  await page.setViewportSize({ width: 390, height: 844 });

  await page.goto("/collage");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  expect(overflow).toBe(false);

  await page.locator('input[type="file"]').last().setInputFiles(sampleImages);
  await expect(page.getByAltText("Collage preview")).toBeVisible({
    timeout: 20_000,
  });
  await page.getByRole("button", { name: "Continue to layout →" }).click();
  const library = page.getByRole("region", { name: /Template library/i });
  await library.getByRole("button", { name: /^Polaroid —/ }).click();
  await page.waitForTimeout(600);
  await page.getByRole("button", { name: "Continue to customize →" }).click();
  await expect(page.locator("#spacing-slider")).toBeVisible();
  await page.getByRole("button", { name: "Continue to export →" }).click();
  await page.getByRole("button", { name: /A4 printing/ }).scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: /A4 printing/ }).click();
  await expect(page.getByText("2480 × 3508 px").first()).toBeVisible();

  const mobileOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  expect(mobileOverflow).toBe(false);
  expect(runtimeErrors).toEqual([]);
});

test("keyboard accessibility: skip link, focus ring and crop dialog escape", async ({
  page,
}) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to content" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();

  await page.goto("/collage");
  await page.locator('input[type="file"]').last().setInputFiles(sampleImages);
  await expect(page.getByAltText("Collage preview")).toBeVisible({
    timeout: 20_000,
  });

  // Preview photo block is keyboard-selectable
  const firstBlock = page
    .locator('div[role="button"][aria-label^="Photo "]')
    .first();
  await firstBlock.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Selected:")).toBeVisible();
  await page.getByRole("button", { name: "Adjust crop" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
});

test("landing and about pages render with navigation", async ({ page }) => {
  const runtimeErrors: string[] = [];
  page.on("pageerror", (error) => runtimeErrors.push(error.message));

  await page.goto("/");
  await expect(
    page.getByRole("heading", {
      name: /Your memories\. One beautiful collage\./i,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("slider", {
      name: /Drag to compare individual photos/i,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /Three steps\. Zero design skills\./i }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /Your photos stay yours\./i }),
  ).toBeVisible();
  await expect(
    page.getByText(/Photos are processed locally in your browser\./i),
  ).toBeVisible();
  await expect(
    page.getByText(/What happens when I close or refresh the browser\?/i),
  ).toBeVisible();
  const heroCta = page.getByRole("link", { name: /Create your collage/i }).first();
  await expect(heroCta).toBeVisible();
  await heroCta.click();
  await expect(page).toHaveURL(/\/collage$/);

  await page.goto("/about");
  await expect(
    page.getByRole("heading", { name: /About PhotoWeave/i }),
  ).toBeVisible();

  expect(runtimeErrors).toEqual([]);
});

test("sample photos button loads a ready-made collage set", async ({ page }) => {
  const runtimeErrors: string[] = [];
  page.on("pageerror", (error) => runtimeErrors.push(error.message));

  await page.goto("/collage");
  await page.getByRole("button", { name: "Try sample photos" }).click();
  await expect(page.getByAltText("Collage preview")).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByText("6 photos").first()).toBeVisible();
  expect(runtimeErrors).toEqual([]);
});

test("arrow keys swap a focused photo in the preview", async ({ page }) => {
  const runtimeErrors: string[] = [];
  page.on("pageerror", (error) => runtimeErrors.push(error.message));

  await page.goto("/collage");
  await page.locator('input[type="file"]').last().setInputFiles(sampleImages);
  await expect(page.getByAltText("Collage preview")).toBeVisible({
    timeout: 20_000,
  });
  await page.waitForTimeout(500);

  const blocks = page.locator('div[role="button"][aria-label^="Photo "]');
  await expect(blocks).toHaveCount(3);
  await blocks.nth(0).focus();
  await page.keyboard.press("ArrowRight");
  await expect(blocks.nth(0)).toHaveAttribute(
    "aria-label",
    "Photo 1: web-app-manifest-192x192.png",
  );
  await expect(
    page.locator('[role="status"]').filter({ hasText: /Swapped photo 1/ }),
  ).toContainText(/Swapped photo 1/);

  await page.keyboard.press("ArrowLeft");
  await expect(blocks.nth(0)).toHaveAttribute(
    "aria-label",
    "Photo 1: hero-photo.webp",
  );
  expect(runtimeErrors).toEqual([]);
});

test("undo shortcut is ignored while typing in an input", async ({ page }) => {
  const runtimeErrors: string[] = [];
  page.on("pageerror", (error) => runtimeErrors.push(error.message));

  await page.goto("/collage");
  await page.locator('input[type="file"]').last().setInputFiles(sampleImages);
  await expect(page.getByAltText("Collage preview")).toBeVisible({
    timeout: 20_000,
  });
  await page.getByRole("button", { name: "Continue to layout →" }).click();
  await page
    .getByRole("region", { name: /Template library/i })
    .getByRole("button", { name: /^Magazine —/ })
    .click();
  await page.getByRole("button", { name: "Continue to customize →" }).click();
  const headline = page.locator("#template-headline");
  await expect(headline).toBeVisible();
  await headline.fill("Summer");
  await headline.focus();
  await page.keyboard.press("Control+z");
  await expect(page.getByText("Undid the last change.")).toHaveCount(0);

  await page.getByRole("heading", { name: "Customize", exact: true }).click();
  await page.keyboard.press("Control+z");
  await expect(page.getByText("Undid the last change.")).toHaveCount(1);
  expect(runtimeErrors).toEqual([]);
});

test("save project locally, clear, reopen, and round-trip project file", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const runtimeErrors: string[] = [];
  page.on("pageerror", (error) => runtimeErrors.push(error.message));

  await page.goto("/collage");
  await page.locator('input[type="file"]').last().setInputFiles(sampleImages);
  await expect(page.getByAltText("Collage preview")).toBeVisible({
    timeout: 20_000,
  });

  await page.getByRole("button", { name: "Save project" }).click();
  await expect(
    page.getByText("Project saved locally in this browser."),
  ).toBeVisible();

  await page.getByRole("button", { name: /Clear All/ }).click();
  await page.getByRole("button", { name: "Yes, Clear All" }).click();
  await expect(page.getByAltText("Collage preview")).toHaveCount(0);

  await page.getByRole("button", { name: "Open saved" }).click();
  await expect(page.getByAltText("Collage preview")).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByText("3 photos").first()).toBeVisible();

  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 30_000 }),
    page
      .getByRole("button", { name: "Export project file" })
      .click(),
  ]);
  expect(download.suggestedFilename()).toBe(
    "photoweave-collage-project.json",
  );
  const downloadPath = await download.path();
  expect(downloadPath).not.toBeNull();
  if (!downloadPath) throw new Error("Project download did not produce a file");

  page.once("dialog", (dialog) => void dialog.accept());
  await page
    .locator('input[type="file"][accept*=".json"]')
    .setInputFiles(downloadPath);
  await expect(page.getByText(/Imported project \(3 photos\)/)).toBeVisible();
  await expect(page.getByAltText("Collage preview")).toBeVisible({
    timeout: 20_000,
  });
  expect(runtimeErrors).toEqual([]);
});
