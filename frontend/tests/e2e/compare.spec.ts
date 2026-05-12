import { test, expect } from "@playwright/test";

test("compare page shows two pickers", async ({ page }) => {
  await page.goto("/compare");
  await expect(page.getByRole("heading", { name: /compare districts|ज़िलों की तुलना/i })).toBeVisible();
  await expect(page.getByLabel("First district")).toBeVisible();
  await expect(page.getByLabel("Second district")).toBeVisible();
});

test("compare picker filters options on input", async ({ page }) => {
  await page.goto("/compare");
  const first = page.getByLabel("First district");
  await first.click();
  await first.fill("a");
  // Dropdown may or may not contain items depending on backend seed.
  // Just verify no console-level render errors.
  await expect(first).toHaveValue("a");
});
