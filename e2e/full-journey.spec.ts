import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// 1x1 valid PNG base64 buffer for upload testing
const TINY_PNG_BUFFER = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64"
);

test.describe("Lost & Found Detective E2E & Accessibility", () => {
  test("passes axe-core accessibility checks & keyboard navigation on public pages", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /Lost Something\? Let AI Find It\./i })).toBeVisible();

    const homeScan = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa"])
      .analyze();
    expect(homeScan.violations).toEqual([]);

    // Keyboard navigation check: Tab moves focus to skip link / nav
    await page.keyboard.press("Tab");
    const focusedTag = await page.evaluate(() => document.activeElement?.tagName);
    expect(["A", "BUTTON"]).toContain(focusedTag);

    await page.goto("/auth");
    const authScan = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa"])
      .analyze();
    expect(authScan.violations).toEqual([]);
  });

  test("complete E2E journey: registration, lost+found with images, AI investigation, verification, and admin recovery", async ({
    page,
    request,
  }) => {
    test.setTimeout(90_000);
    // 1. Register a brand new student account
    const uniqueEmail = `e2e.student.${Date.now()}@university.edu`;
    await page.goto("/auth");
    await page.getByRole("button", { name: "Sign Up" }).click();
    await page.getByLabel("Full Name").fill("E2E Claimant");
    await page.getByLabel("University Email").fill(uniqueEmail);
    await page.getByLabel("Password").fill("E2EPassword!2026");
    await page.getByRole("button", { name: "Create Account" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    const dashScan = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(dashScan.violations).toEqual([]);

    // 2. Submit Lost Item with an uploaded PNG image
    await page.goto("/report/lost");
    const lostScan = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(lostScan.violations).toEqual([]);
    const itemTitle = `Silver Casio Watch E2E ${Date.now().toString().slice(-4)}`;
    await page.getByLabel("Item Name *").fill(itemTitle);
    await page.getByLabel("Category *").selectOption("watch");
    await page
      .getByLabel("Detailed Description *")
      .fill("Silver stainless steel Casio digital watch with a small scratch on the clasp.");
    await page.getByLabel("Last Known Specific Location *").fill("Main Quad Bench 4");
    await page.locator('input[type="file"]').setInputFiles({
      name: "watch-lost.png",
      mimeType: "image/png",
      buffer: TINY_PNG_BUFFER,
    });
    await page.getByRole("button", { name: /Submit Lost Report/i }).click();
    await expect(page).toHaveURL(/\/investigations/, { timeout: 25_000 });

    // Run axe-core on AI Investigation Center
    const invScan = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(invScan.violations).toEqual([]);

    // 3. Sign in as Finder via Demo Login & submit matching Found Item with private verification evidence
    await page.goto("/auth");
    await page.getByRole("button", { name: /Maya Patel/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto("/report/found");
    const foundScan = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(foundScan.violations).toEqual([]);
    await page.getByLabel("Item Name *").fill(itemTitle);
    await page.getByLabel("Category *").selectOption("watch");
    await page
      .getByLabel("Public Description *")
      .fill("Found silver Casio digital watch with clasp scratch near Main Quad.");
    await page.getByLabel("Specific Location Found *").fill("Main Quad Bench 4");
    await page.getByPlaceholder("Expected secret answer (never exposed)").fill("ENG-4402");
    await page.locator('input[type="file"]').setInputFiles({
      name: "watch-found.png",
      mimeType: "image/png",
      buffer: TINY_PNG_BUFFER,
    });
    await page.getByRole("button", { name: /Submit Found Report/i }).click();
    await expect(page).toHaveURL(/\/investigations/, { timeout: 25_000 });

    // 4. Verify unauthenticated GET is rejected (401), student on /api/admin is 403, and authenticated GET strips privateVerificationDetails
    const unauthFoundRes = await request.get("/api/reports/found");
    expect(unauthFoundRes.status()).toBe(401);

    const studentAdminRes = await page.request.get("/api/admin");
    expect(studentAdminRes.status()).toBe(403);

    const publicFoundRes = await page.request.get("/api/reports/found");
    expect(publicFoundRes.ok()).toBe(true);
    const publicFoundJson = await publicFoundRes.json();
    for (const rep of publicFoundJson.reports) {
      expect(rep.privateVerificationDetails).toBeUndefined();
    }

    // 5. Log back in as the Claimant and complete Ownership Verification
    await page.goto("/auth");
    await page.getByLabel("University Email").fill(uniqueEmail);
    await page.getByLabel("Password").fill("E2EPassword!2026");
    await page.getByRole("button", { name: "Sign In", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.getByRole("link", { name: /Verify Ownership/i }).first().click();
    await expect(page).toHaveURL(/\/verify\//);
    const verifyScan = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(verifyScan.violations).toEqual([]);
    const answerInputs = page.getByPlaceholder("Enter your exact answer...");
    await expect(answerInputs.first()).toBeVisible();
    await expect(answerInputs.nth(1)).toBeVisible();
    await answerInputs.nth(0).fill("ENG-4402");
    await answerInputs.nth(1).fill("Silver Casio digital watch");
    await page.getByRole("button", { name: /Submit Verification Answers/i }).click();
    await expect(page.getByText(/Verification Evaluated/i)).toBeVisible({ timeout: 25_000 });

    // 6. Log in as Campus Admin & approve + mark recovered
    await page.goto("/auth");
    await page.getByRole("button", { name: /Officer Vikram Rao/i }).click();
    await expect(page).toHaveURL(/\/admin/);
    await expect(page.getByText(itemTitle).first()).toBeVisible();

    const adminScan = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(adminScan.violations).toEqual([]);

    await page.getByRole("button", { name: /Mark Recovered/i }).first().click();
    await expect(page.getByText("RECOVERED").first()).toBeVisible();

    await page.goto("/notifications");
    const notifScan = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(notifScan.violations).toEqual([]);
  });
});
