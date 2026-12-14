import path from "path";
import { expect, test } from "@playwright/test";

const SHOULD_CAPTURE = process.env.CAPTURE_SCREENSHOTS === "1";
const SCREENSHOT_DIR = path.resolve(__dirname, "../../../docs/screenshots");

test.describe("CareerLens AI End-to-End", () => {
  test("clean landing page renders hero, role explorer, FAQ accordion, and AI bubble auto-detection", async ({
    page,
  }, testInfo) => {
    await page.goto("/");

    await expect(
      page.getByRole("heading", { name: /Understand Your Resume/i })
    ).toBeVisible();

    if (SHOULD_CAPTURE && testInfo.project.name === "desktop-1440x900") {
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, "landing-desktop.png"),
        fullPage: false,
      });
    }

    // Interactive Role Explorer switch
    await page.getByRole("button", { name: /Backend Developer/i }).click();
    await expect(
      page.getByRole("link", { name: /Analyze My Resume for Backend Developer/i })
    ).toBeVisible();

    // FAQ accordion toggle
    const scannedBtn = page.getByRole("button", {
      name: /Why aren't scanned image-only PDFs OCR'd/i,
    });
    await scannedBtn.click();
    await expect(
      page.getByText(/Bundling heavyweight OCR engines/i)
    ).toBeVisible();

    // Floating AI Assistant Bubble has consent checked by default and auto-detects keys
    await page.getByRole("button", { name: /Open AI Assistant/i }).click();
    await expect(
      page.getByRole("checkbox", { name: /Send redacted resume\/JD context/i })
    ).toBeChecked();
    const keyInput = page.locator("#bubble-api-key");
    await expect(keyInput).toBeVisible();

    await keyInput.fill("sk-ant-test-key");
    await expect(page.getByText("Detected: Anthropic Claude")).toBeVisible();
    await expect(page.getByLabel("Fast Model")).toHaveValue("claude-haiku-5-5");

    await keyInput.fill("sk-proj-test-key");
    await expect(page.getByText("Detected: OpenAI ChatGPT")).toBeVisible();
    await expect(page.getByLabel("Fast Model")).toHaveValue("gpt-5.4-mini");

    await keyInput.fill("AIzaTestGeminiKey");
    await expect(page.getByText("Detected: Google Gemini")).toBeVisible();
    await expect(page.getByLabel("Fast Model")).toHaveValue("gemini-2.5-flash");

    await page.getByRole("button", { name: /Close AI Assistant/i }).click();

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(hasOverflow).toBe(false);
  });

  test("sample analysis renders tabbed dashboard, domain filter, highlighter, and roadmap checklist", async ({
    page,
  }, testInfo) => {
    await page.goto("/analyze?sample=true");

    await expect(
      page.getByRole("heading", { name: /Gap Analysis: AI Engineer/i })
    ).toBeVisible({ timeout: 15000 });

    await expect(page.getByText("92.3%", { exact: true })).toBeVisible();
    await expect(page.getByText("(12 / 13) × 100 = 92.3%")).toBeVisible();

    if (SHOULD_CAPTURE) {
      const fileName =
        testInfo.project.name === "mobile-390x844"
          ? "results-mobile.png"
          : "results-desktop.png";
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, fileName),
        fullPage: false,
      });
    }

    // Domain filter pill interaction on Skills & Evidence tab
    await page.getByRole("button", { name: "DevOps", exact: true }).click();
    await expect(page.getByRole("cell", { name: "CI/CD" })).toBeVisible();
    await page.getByRole("button", { name: "All", exact: true }).click();

    // Switch to Action Plan & Roadmap tab -> verify interactive checklist + export button
    await page.getByRole("tab", { name: /Action Plan & Roadmap/i }).click();
    const week1Checkbox = page.getByRole("checkbox", {
      name: /Mark Week 1 complete/i,
    });
    await week1Checkbox.check();
    await expect(page.getByText(/1\/3 weeks completed/)).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Export roadmap\.md/i })
    ).toBeVisible();

    // Switch to Resume Highlighter tab -> verify inline <mark> highlights render immediately
    await page.getByRole("tab", { name: /Resume Highlighter/i }).click();
    await expect(page.locator("mark").first()).toBeVisible();

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(hasOverflow).toBe(false);
  });

  test("multi-role comparison compares roles and identifies high-leverage shared gaps", async ({
    page,
  }, testInfo) => {
    await page.goto("/analyze");

    await page.getByRole("button", { name: /Load Synthetic Sample/i }).click();
    await page.getByRole("tab", { name: /Multi-Role Comparison/i }).click();
    await page.getByRole("button", { name: /Compare Across Roles/i }).click();

    await expect(
      page.getByRole("heading", { name: /Cross-Role Skill Coverage & Shared Gaps/i })
    ).toBeVisible({ timeout: 15000 });

    await expect(page.getByText(/High-Leverage Missing Skills/i)).toBeVisible();
    await expect(page.getByText(/Unlocks \d+ roles/i).first()).toBeVisible();

    if (SHOULD_CAPTURE && testInfo.project.name === "desktop-1440x900") {
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, "multi-role-desktop.png"),
        fullPage: false,
      });
    }
  });

  test("preserves uploaded resume file when navigating between Workspace and Overview", async ({
    page,
  }) => {
    await page.goto("/analyze");

    const samplePdfPath = path.resolve(
      __dirname,
      "../../../samples/sample_resume_ai_engineer.pdf"
    );
    await page.locator('input[type="file"]').setInputFiles(samplePdfPath);

    await expect(page.getByText("sample_resume_ai_engineer.pdf").first()).toBeVisible({
      timeout: 15000,
    });
    await expect(page.getByText(/Extracted .* characters/i)).toBeVisible({
      timeout: 15000,
    });

    await page.getByRole("link", { name: "Overview", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: /Understand Your Resume/i })
    ).toBeVisible();

    await page.getByRole("link", { name: "Workspace", exact: true }).click();
    await expect(page.getByText("sample_resume_ai_engineer.pdf").first()).toBeVisible();
    await expect(page.getByText(/Extracted .* characters/i)).toBeVisible();
  });
});
