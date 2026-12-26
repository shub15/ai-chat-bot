/**
 * Browser QA + screenshot capture for Margaret Practice Lab.
 * Usage: node scripts/qa.mjs [baseUrl] [outDir]
 */
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import path from "node:path";

const baseUrl = process.argv[2] ?? "http://127.0.0.1:4174";
const outDir = process.argv[3] ?? path.resolve("qa");
mkdirSync(outDir, { recursive: true });

const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";

const browser = await chromium.launch({
  executablePath: EDGE,
  headless: true,
  args: ["--force-device-scale-factor=1", "--autoplay-policy=no-user-gesture-required"],
});

const issues = [];

async function makePage(viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on("console", (msg) => {
    if (msg.type() === "error" || msg.type() === "warning") {
      issues.push(`[console.${msg.type()}] ${msg.text()}`);
    }
  });
  page.on("pageerror", (err) => issues.push(`[pageerror] ${err.message}`));
  return { context, page };
}

async function shot(page, name, fullPage = false) {
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(outDir, `${name}.png`), fullPage });
}

async function checkOverflow(page, label) {
  const info = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    scrollHeight: document.documentElement.scrollHeight,
  }));
  if (info.scrollWidth > info.innerWidth + 1) {
    issues.push(`[overflow] ${label}: scrollWidth ${info.scrollWidth} > viewport ${info.innerWidth}`);
  }
  return info;
}

async function send(page, text) {
  const input = page.locator("#student-message");
  await input.fill(text);
  await input.press("Enter");
  await page.waitForTimeout(220);
}

async function runDesktop() {
  const { context, page } = await makePage({ width: 1440, height: 900 });
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  await shot(page, "desktop-01-landing");
  await shot(page, "desktop-01-landing-full", true);
  console.log("landing height:", (await checkOverflow(page, "desktop landing")).scrollHeight);

  const fonts = await page.evaluate(() => ({
    fraunces: document.fonts.check('16px "Fraunces"'),
    manrope: document.fonts.check('16px "Manrope"'),
    loaded: [...document.fonts].map((f) => `${f.family} ${f.style} ${f.status}`),
  }));
  console.log("fonts:", JSON.stringify(fonts));

  /* Patient path --------------------------------------------------------- */
  await page.getByRole("button", { name: /Start a conversation/i }).click();
  await page.waitForSelector(".conversation-card");
  await page.waitForTimeout(700);
  await shot(page, "desktop-02-session-start");

  await send(page, "Hello, I'm Sam.");
  await send(page, "How are you feeling about having a shower today?");
  await send(page, "I understand. What would make it easier for you?");
  await shot(page, "desktop-03-session-explored");
  await send(
    page,
    "I understand. Would you like to try with a warm bathroom, a warm towel and leaving your hair dry today—does that sound okay?",
  );
  await page.waitForTimeout(450);
  await shot(page, "desktop-04-session-agreed");
  await checkOverflow(page, "desktop session");

  const transcript = await page.locator(".transcript").innerText();
  console.log("patient transcript:\n" + transcript);

  await page.getByRole("button", { name: /End & reflect/i }).click();
  await page.waitForSelector(".debrief-screen");
  await page.waitForTimeout(450);
  await shot(page, "desktop-05-debrief-top");
  await shot(page, "desktop-05-debrief-full", true);
  await page.locator(".transcript-details summary").click();
  await page.waitForTimeout(300);
  await page.locator(".transcript-details").scrollIntoViewIfNeeded();
  await shot(page, "desktop-06-debrief-transcript-open");
  console.log("debrief head:", (await page.locator(".debrief-hero").innerText()).replace(/\n+/g, " | "));
  console.log(
    "feedback:",
    JSON.stringify(
      await page.locator(".feedback-card").evaluateAll((cards) =>
        cards.map((c) => ({
          cls: c.className,
          title: c.querySelector("h3")?.textContent,
          badge: c.querySelector(".level-badge")?.textContent?.trim(),
        })),
      ),
    ),
  );
  await checkOverflow(page, "desktop debrief");

  /* Forceful path -------------------------------------------------------- */
  await page.getByRole("button", { name: /Start again/i }).first().click();
  await page.waitForSelector(".conversation-card");
  await page.waitForTimeout(400);
  await send(page, "You need to have a shower now. Hurry up.");
  await send(page, "Come on, get in the shower.");
  await shot(page, "desktop-07-forceful-mid");
  await send(page, "I'm not asking, get in the shower.");
  await page.waitForSelector(".ended-panel");
  await page.waitForTimeout(350);
  await shot(page, "desktop-08-forceful-ended");
  await page.getByRole("button", { name: /See your reflection/i }).click();
  await page.waitForSelector(".debrief-screen");
  await page.waitForTimeout(400);
  await shot(page, "desktop-09-forceful-debrief-full", true);
  console.log(
    "forceful feedback:",
    JSON.stringify(
      await page.locator(".feedback-card").evaluateAll((cards) =>
        cards.map((c) => ({
          badge: c.querySelector(".level-badge")?.textContent?.trim(),
          noticed: c.querySelector(".feedback-block p")?.textContent,
        })),
      ),
    ),
  );

  /* OOC concern path ----------------------------------------------------- */
  await page.getByRole("button", { name: /Start again/i }).first().click();
  await page.waitForSelector(".conversation-card");
  await page.waitForTimeout(400);
  await send(page, "Hello, I'm Sam.");
  await send(page, "I'm so overwhelmed and I don't know what to do. I can't do this.");
  await page.waitForSelector(".support-panel");
  await page.waitForTimeout(400);
  await shot(page, "desktop-10-ooc-support");
  console.log("ooc panel:", (await page.locator(".support-panel").innerText()).replace(/\n+/g, " | "));
  await page.getByRole("button", { name: /I'm okay — continue/i }).click();
  await page.waitForTimeout(600);
  await shot(page, "desktop-11-ooc-resumed");
  const resumedSnippet = await page.locator(".transcript").innerText();
  console.log("resumed transcript tail:\n" + resumedSnippet.slice(-600));
  await send(page, "What would make it easier for you?");
  await page.waitForTimeout(300);
  await page.getByRole("button", { name: /End & reflect/i }).click();
  await page.waitForSelector(".debrief-screen");
  await page.waitForTimeout(400);
  await shot(page, "desktop-12-ooc-debrief-full", true);

  await context.close();
}

async function runMobile() {
  const { context, page } = await makePage({ width: 390, height: 844 });
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(450);
  await shot(page, "mobile-01-landing");
  await shot(page, "mobile-01-landing-full", true);
  console.log("mobile landing height:", (await checkOverflow(page, "mobile landing")).scrollHeight);

  await page.getByRole("button", { name: /Start a conversation/i }).click();
  await page.waitForSelector(".conversation-card");
  await page.waitForTimeout(500);
  await shot(page, "mobile-02-session-start");
  await send(page, "Hello, I'm Sam.");
  await send(page, "How are you feeling about having a shower today?");
  await send(page, "I understand. What would make it easier for you?");
  await page.locator(".mobile-memory summary").click();
  await page.waitForTimeout(300);
  await shot(page, "mobile-03-session-memory");
  await send(
    page,
    "I understand. Would you like to try with a warm bathroom, a warm towel and leaving your hair dry today—does that sound okay?",
  );
  await page.waitForTimeout(350);
  await page.locator(".composer").scrollIntoViewIfNeeded();
  await shot(page, "mobile-04-session-agreed");
  await checkOverflow(page, "mobile session");
  await page.getByRole("button", { name: /End & reflect/i }).click();
  await page.waitForSelector(".debrief-screen");
  await page.waitForTimeout(450);
  await shot(page, "mobile-05-debrief-top");
  await shot(page, "mobile-05-debrief-full", true);
  await checkOverflow(page, "mobile debrief");
  console.log("mobile debrief height:", await page.evaluate(() => document.documentElement.scrollHeight));

  await context.close();
}

try {
  await runDesktop();
  await runMobile();
} catch (error) {
  console.error("QA run failed:", error);
  process.exitCode = 1;
} finally {
  console.log("\nISSUES (" + issues.length + "):");
  for (const issue of [...new Set(issues)]) console.log(" - " + issue);
  await browser.close();
}
