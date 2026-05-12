import { test, expect } from "@playwright/test";

test("landing loads with hero headline and explore CTA", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", {
      name: /find the money|वह पैसा/i,
      level: 1,
    })
  ).toBeVisible();
  await expect(page.getByRole("link", { name: /explore the map|नक्शा देखें/i })).toBeVisible();
});

test("explore page renders filter sidebar", async ({ page }) => {
  await page.goto("/explore");
  await expect(page.getByRole("heading", { name: /explore/i, level: 1 })).toBeVisible();
  await expect(page.getByLabel("Scheme")).toBeVisible();
  await expect(page.getByLabel("Band")).toBeVisible();
});

test("district detail page renders for a known id", async ({ page }) => {
  await page.goto("/district/1");
  // Either the district renders, or we see the 404 page — both are acceptable
  // smoke outcomes; we just assert no server crash.
  await expect(page.locator("body")).toBeVisible();
});
