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
