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
  await page.getByRole("textbox", { name: "Password" }).fill(password);
  await page.getByRole("button", { name: "Create account" }).click();

  // Should land on dashboard
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 60_000 });
  await expect(page.getByRole("heading", { name: /Good (morning|afternoon|evening)/ })).toBeVisible({ timeout: 60_000 });

  // Go to send money
  await page.getByRole("link", { name: /Send money/i }).first().click();
  await expect(page).toHaveURL(/\/send/);

  // Pick the first recipient from the dropdown
  await page.getByText("Choose a recipient").click();
  // Wait for the dropdown to open and pick the first recipient entry
  const recipientItem = page.locator("[class*='popover'] button, [class*='absolute'] button").first();
  await recipientItem.waitFor({ timeout: 30_000 });
  await recipientItem.click();

  // Enter amount
  await page.getByLabel("Amount").fill("50.00");

  // Wait for the quote to load
  await expect(page.getByText("Total debited")).toBeVisible({ timeout: 30_000 });

  // Click Review
  await page.getByRole("button", { name: "Review" }).click();

  // Confirm step — look for the "Review transfer" heading
  await expect(page.getByText("Review transfer")).toBeVisible({ timeout: 15_000 });

  // Click the Send button in the confirmation (it shows "Send USD ...")
  await page.getByRole("button", { name: /^Send USD/ }).click();

  // Should redirect to transfer detail
  await expect(page).toHaveURL(/\/transfers\/[a-f0-9-]+/, { timeout: 60_000 });

  // Should see PENDING status badge
  await expect(page.locator("[data-slot='badge']", { hasText: "Pending" })).toBeVisible();

  // Wait for settlement (5s mock settlement + polling interval)
  await expect(page.locator("[data-slot='badge']", { hasText: "Paid" })).toBeVisible({ timeout: 120_000 });
});
