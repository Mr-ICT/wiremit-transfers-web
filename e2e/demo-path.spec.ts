import { expect, test } from "@playwright/test";

function uniqueEmail(): string {
  return `e2e-${Date.now()}@test.wiremit.com`;
}

test("register → send 50.00 → see PENDING → see PAID", async ({ page }) => {
  const email = uniqueEmail();
  const password = "TestPassword123!";

  // Register
  await page.goto("/register");
  await page.getByLabel("Full name").fill("E2E Test User");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();

  // Should land on dashboard
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByText(/Good (morning|afternoon|evening)/)).toBeVisible();

  // Go to send money
  await page.getByRole("link", { name: /Send money/i }).first().click();
  await expect(page).toHaveURL(/\/send/);

  // Pick the first recipient
  await page.getByText("Choose a recipient").click();
  await page.locator("[role='button'], button").filter({ hasText: /^(?!Choose)/ }).first().click();

  // Enter amount
  await page.getByLabel("Amount").fill("50.00");

  // Wait for the quote to load
  await expect(page.getByText("Total debited")).toBeVisible({ timeout: 10_000 });

  // Click Review
  await page.getByRole("button", { name: "Review" }).click();

  // Confirm step
  await expect(page.getByText("Review transfer")).toBeVisible();
  await page.getByRole("button", { name: /Send/ }).click();

  // Should redirect to transfer detail
  await expect(page).toHaveURL(/\/transfers\//, { timeout: 15_000 });

  // Should see PENDING status
  await expect(page.getByText("Pending")).toBeVisible();

  // Wait for settlement (up to 60s for real API, ~20s for mock)
  await expect(page.getByText("Paid")).toBeVisible({ timeout: 60_000 });
});
