import fs from "node:fs";
import path from "node:path";
import { expect, test } from "playwright/test";

const sampleImages = [
  "public/hero-photo.webp",
  "public/web-app-manifest-192x192.png",
  "public/web-app-manifest-512x512.png",
].map((file) => path.join(process.cwd(), file));

test("falls back to main-thread rendering when OffscreenCanvas is unavailable", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const runtimeErrors: string[] = [];
  page.on("pageerror", (error) => runtimeErrors.push(error.message));

  await page.addInitScript(() => {
    try {
      // Simulate an older browser without OffscreenCanvas support.
      delete (globalThis as Record<string, unknown>).OffscreenCanvas;
    } catch {
      Object.defineProperty(globalThis, "OffscreenCanvas", {
        value: undefined,
        configurable: true,
      });
    }
  });

  await page.goto("/collage");
  await page.locator('input[type="file"]').last().setInputFiles(sampleImages);
  await expect(page.getByAltText("Collage preview")).toBeVisible({
    timeout: 30_000,
  });

  await page.getByRole("button", { name: "Continue to layout →" }).click();
  await page.getByRole("button", { name: "Continue to customize →" }).click();
  await page.getByRole("button", { name: "Continue to export →" }).click();

  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 45_000 }),
    page.getByRole("button", { name: /Download Collage \(JPEG\)/ }).click(),
  ]);
  const downloadPath = await download.path();
  expect(downloadPath).not.toBeNull();
  if (downloadPath) {
    expect(fs.statSync(downloadPath).size).toBeGreaterThan(1000);
  }
  expect(runtimeErrors).toEqual([]);
});

test("face-aware cropping degrades gracefully when the detector cannot load", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const runtimeErrors: string[] = [];
  page.on("pageerror", (error) => runtimeErrors.push(error.message));

  await page.route("**/mediapipe/**", (route) => route.abort());

  await page.goto("/collage");
  await page.locator('input[type="file"]').last().setInputFiles(sampleImages);
  await expect(page.getByAltText("Collage preview")).toBeVisible({
    timeout: 20_000,
  });

  await page.getByRole("button", { name: "Continue to layout →" }).click();
  await page.getByRole("button", { name: "Continue to customize →" }).click();

  await page
    .getByRole("checkbox", { name: /Face-Aware Cropping/ })
    .check();
  await expect(page.getByText(/Face detector error:/)).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByAltText("Collage preview")).toBeVisible();

  await page.getByRole("button", { name: "Continue to export →" }).click();
  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 45_000 }),
    page.getByRole("button", { name: /Download Collage \(JPEG\)/ }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("photoweave-collage.jpg");
  expect(runtimeErrors).toEqual([]);
});

test("oversized exports are blocked with guidance before rendering", async ({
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

  await page.getByRole("button", { name: "Pixels (Digital)" }).click();
  const width = page.locator("#num-width");
  const height = page.locator("#num-height");
  await width.fill("8000");
  await width.press("Enter");
  await height.fill("8000");
  await height.press("Enter");

  await expect(page.getByText(/exceeds 60 MP/).first()).toBeVisible();

  let downloaded = false;
  page.on("download", () => {
    downloaded = true;
  });
  await page.getByRole("button", { name: /Download Collage \(JPEG\)/ }).click();
  await expect(
    page.getByText(/too large for the browser canvas/i),
  ).toBeVisible();
  await page.waitForTimeout(500);
  expect(downloaded).toBe(false);
  expect(runtimeErrors).toEqual([]);
});

test("privacy, terms, offline worker script and 404 page are available", async ({
  page,
  request,
}) => {
  const sw = await request.get("/sw.js");
  expect(sw.ok()).toBeTruthy();
  expect(await sw.text()).toContain("photoweave-");

  await page.goto("/privacy");
  await expect(
    page.getByRole("heading", { name: /Privacy Policy/i }),
  ).toBeVisible();

  await page.goto("/terms");
  await expect(
    page.getByRole("heading", { name: /Terms of Use/i }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Privacy" }).first()).toBeVisible();

  await page.goto("/does-not-exist");
  await expect(
    page.getByRole("heading", { name: "Page not found" }),
  ).toBeVisible();
});
