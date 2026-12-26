const { test, expect } = require("@playwright/test");
const { preparePage, stabilizeVisuals } = require("./helpers");

// This personal site publishes the home, publications and blog pages only.
// The al-folio demo posts and pages live in docs/example_posts and are not built.
const base = process.env.SITE_URL ? new URL(process.env.SITE_URL).pathname : "/al-folio/";

test("publications BibTeX toggle opens and closes", async ({ page }) => {
  await preparePage(page, "light");
  await page.goto(`${base}publications/`, { waitUntil: "networkidle" });
  await stabilizeVisuals(page);

  const toggle = page.locator(".publications a.bibtex").first();
  await expect(toggle).toBeVisible();

  const panel = page.locator(".publications .bibtex.hidden").first();
  await toggle.click();
  await expect(panel).toHaveClass(/open/);

  await toggle.click();
  await expect(panel).not.toHaveClass(/open/);
});

test("publication popover works without bootstrap compat runtime", async ({ page }) => {
  await preparePage(page, "light");
  await page.goto(`${base}publications/`, { waitUntil: "networkidle" });
  await stabilizeVisuals(page);

  const popoverTrigger = page.locator('[data-toggle="popover"]').first();
  test.skip((await popoverTrigger.count()) === 0, "no popover trigger found in fixture data");

  await popoverTrigger.hover();
  await expect(page.locator(".af-popover")).toBeVisible();
});

test("top bar menu is fully visible without a toggle", async ({ page }) => {
  await preparePage(page, "light");
  await page.goto(base, { waitUntil: "networkidle" });
  await stabilizeVisuals(page);

  await expect(page.locator(".navbar-toggler")).toHaveCount(0);
  const boxes = await page.locator("#navbar .site-menu > li").evaluateAll((items) =>
    items.map((item) => {
      const box = item.getBoundingClientRect();
      return { left: box.left, right: box.right, top: box.top, bottom: box.bottom };
    })
  );
  expect(boxes.length).toBeGreaterThanOrEqual(4);
  const viewportWidth = await page.evaluate(() => innerWidth);
  for (const box of boxes) {
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(viewportWidth);
  }
  // All items share one row.
  expect(Math.max(...boxes.map((box) => box.bottom)) - Math.min(...boxes.map((box) => box.top))).toBeLessThanOrEqual(48);
});

test("top bar menu stays right-aligned on desktop pages", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile", "desktop-only alignment contract");

  await preparePage(page, "light");
  await page.goto(base, { waitUntil: "networkidle" });
  await stabilizeVisuals(page);

  const alignment = await page.evaluate(() => {
    const container = document.querySelector("#navbar");
    const menu = document.querySelector("#navbar .site-menu");
    if (!container || !menu) {
      return null;
    }
    const style = window.getComputedStyle(container);
    return {
      containerRight: container.getBoundingClientRect().right - Number.parseFloat(style.paddingRight),
      menuRight: menu.getBoundingClientRect().right,
    };
  });

  expect(alignment).not.toBeNull();
  expect(Math.abs(alignment.menuRight - alignment.containerRight)).toBeLessThanOrEqual(24);
});

test("search button opens modal and theme controls are absent", async ({ page }) => {
  await preparePage(page, "light");
  await page.goto(base, { waitUntil: "networkidle" });
  await stabilizeVisuals(page);

  await page.evaluate(() => {
    const ninjaKeys = document.querySelector("ninja-keys");
    if (!ninjaKeys || typeof ninjaKeys.open !== "function") {
      return;
    }
    ninjaKeys.__openCalled = false;
    const originalOpen = ninjaKeys.open.bind(ninjaKeys);
    ninjaKeys.open = () => {
      ninjaKeys.__openCalled = true;
      return originalOpen();
    };
  });

  await page.click("#search-toggle");
  const modalOpened = await page.evaluate(() => Boolean(document.querySelector("ninja-keys")?.__openCalled));
  expect(modalOpened).toBeTruthy();

  const searchCursor = await page.locator("#search-toggle").evaluate((el) => window.getComputedStyle(el).cursor);
  expect(searchCursor).toBe("pointer");
  await expect(page.locator("#light-toggle")).toHaveCount(0);
  await expect(page.getByText("Change theme to dark", { exact: true })).toHaveCount(0);
});

test("core pages emit no runtime errors", async ({ page }) => {
  const failures = [];
  page.on("pageerror", (error) => failures.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") {
      failures.push(message.text());
    }
  });

  await preparePage(page, "light");
  for (const target of [base, `${base}publications/`, `${base}blog/`]) {
    await page.goto(target, { waitUntil: "networkidle" });
    await stabilizeVisuals(page);
  }

  const scriptFailures = failures.filter((message) => /is not defined|is not a function|Cannot read|lightbox/i.test(message));
  expect(scriptFailures).toEqual([]);
});
