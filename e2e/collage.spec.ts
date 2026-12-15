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

  // Step 2: choose a layout
  await page.getByRole("button", { name: "Continue to layout →" }).click();
  await page.getByRole("button", { name: "Scattered" }).click();
  await page.waitForTimeout(700);
  await page.getByRole("button", { name: "Centered" }).click();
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

test("landing and about pages render with navigation", async ({ page }) => {
  const runtimeErrors: string[] = [];
  page.on("pageerror", (error) => runtimeErrors.push(error.message));

  await page.goto("/");
  await expect(page.getByRole("link", { name: "Start Weaving!" }).first()).toBeVisible();
  await page.getByRole("link", { name: "Start Weaving!" }).first().click();
  await expect(page).toHaveURL(/\/collage$/);

  await page.goto("/about");
  await expect(
    page.getByRole("heading", { name: /About PhotoWeave/i }),
  ).toBeVisible();

  expect(runtimeErrors).toEqual([]);
});
