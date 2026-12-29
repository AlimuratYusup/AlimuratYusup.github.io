const { test, expect } = require("@playwright/test");
const { preparePage } = require("./helpers");

const mapPattern = "https://mapmyvisitors.com/map.png?*";
const mapFixture =
  '<svg xmlns="http://www.w3.org/2000/svg" width="347" height="195"><rect width="347" height="195" fill="white"/><path d="M25 65h90v55H70v25H40zM155 50h150v65h-90v45h-50z" fill="#d1d1d1"/><circle cx="83" cy="94" r="3" fill="#500000"/></svg>';
const homePath = process.env.SITE_URL ? new URL(process.env.SITE_URL).pathname : "/al-folio/";

test.beforeEach(async ({ page }, testInfo) => {
  await page.setViewportSize(testInfo.project.name === "mobile" ? { width: 390, height: 844 } : { width: 1280, height: 800 });
  await preparePage(page, "dark");
  // Keep the existing development server's live reload from interrupting assertions.
  await page.route(/\/livereload\.js(?:\?|$)/, (route) => route.fulfill({ contentType: "application/javascript", body: "" }));
  await page.emulateMedia({ colorScheme: "dark" });
});

test("site remains light and offers no theme settings", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route(mapPattern, (route) => route.fulfill({ contentType: "image/svg+xml", body: mapFixture }));
  await page.goto(homePath);
  await expect(page.locator("#light-toggle")).toHaveCount(0);
  await expect(page.locator('script[src*="/theme.js"], #highlight_theme_dark')).toHaveCount(0);
  await expect(page.locator("html")).not.toHaveAttribute("data-theme", "dark");
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(page.locator("#navbar .site-menu-link.is-active")).toHaveCSS("color", "rgb(80, 0, 0)");
  await expect(page.locator("#navbar .site-menu-link.is-active")).toHaveText("About");
  for (const name of ["About", "Publications", "Blog", "CV"]) {
    await expect(page.locator("#navbar").getByRole("link", { name, exact: true })).toBeVisible();
  }
  await expect(page.locator(".navbar-toggler")).toHaveCount(0);

  await page.getByRole("button", { name: "Open search" }).click();
  await expect(page.getByRole("textbox", { name: "Type to start searching" })).toBeVisible();
  for (const title of ["Change theme to light", "Change theme to dark", "Use system default theme"]) {
    await expect(page.getByText(title, { exact: true })).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});

test("portrait, real content, and footer fit desktop and mobile", async ({ page }, testInfo) => {
  await page.route(mapPattern, (route) => route.fulfill({ contentType: "image/svg+xml", body: mapFixture }));
  await page.goto(homePath);
  const portrait = page.getByRole("img", { name: "Ailimulati Yusupu", exact: true });
  await expect(portrait).toBeVisible();
  await expect.poll(() => portrait.evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true);
  await expect(page.locator("#experience .timeline-entry")).toHaveCount(3);
  await expect(page.locator("#education .timeline-entry")).toHaveCount(3);
  await expect(page.locator("#news, .latest-posts")).toHaveCount(0);
  await expect(page.locator("#publications ol.bibliography > li")).toHaveCount(1);
  await expect(page.locator("#publications")).toContainText("Medical QA dialogue datasets");
  const contacts = page.getByRole("navigation", { name: "Contact and profiles" });
  await expect(contacts.getByRole("link")).toHaveCount(4);
  await expect(contacts.getByRole("link", { name: "Email", exact: true })).toHaveAttribute("href", "mailto:alimuratysp@gmail.com");
  await expect(contacts.getByRole("link", { name: "LinkedIn", exact: true })).toHaveAttribute(
    "href",
    "https://www.linkedin.com/in/ailimulati-yusupu-637171358"
  );
  await expect(contacts.getByRole("link", { name: "Google Scholar", exact: true })).toHaveAttribute(
    "href",
    /scholar\.google\.com\/citations\?user=ZCXZldkAAAAJ/
  );
  const cv = contacts.getByRole("link", { name: "CV (PDF)", exact: true });
  await expect(cv).toHaveAttribute("href", `${homePath}assets/pdf/Alimurat_CV.pdf`);
  // Contact links use inline SVG icons, so the home page loads no icon fonts.
  await expect(contacts.locator("a > svg")).toHaveCount(4);
  await expect(page.locator('link[href*="fontawesome"], link[href*="academicons"]')).toHaveCount(0);
  const cvResponse = await page.request.get(await cv.getAttribute("href"));
  expect(cvResponse.ok()).toBe(true);
  expect((await cvResponse.body()).subarray(0, 5).toString()).toBe("%PDF-");
  await expect(page.locator(".homepage")).not.toContainText(/Einstein|555 your office|Affiliations|you@example.com/);

  const imageBox = await portrait.boundingBox();
  const biographyBox = await page.locator(".home-biography").boundingBox();
  // The portrait is an upright rectangle with the same corner radius as the other framed elements.
  expect(imageBox.height / imageBox.width).toBeCloseTo(221 / 160, 1);
  await expect(portrait).toHaveCSS("border-radius", "6px");
  if (testInfo.project.name === "mobile") {
    expect(imageBox.width).toBeLessThanOrEqual(150);
  } else {
    expect(imageBox.width).toBeLessThanOrEqual(170);
    // The portrait sits to the right of the name and biography, and starts above the biography.
    expect(imageBox.x).toBeGreaterThanOrEqual(biographyBox.x + biographyBox.width);
    expect(imageBox.y).toBeLessThan(biographyBox.y);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  const footer = page.getByRole("contentinfo");
  await expect(footer).toHaveText(/©\s*\d{4}\s+Alimurat\s+Yusup\s+Last updated [A-Z][a-z]{2} \d{1,2}, \d{4}\. Built with\s+al-folio\./);
  await expect(footer.getByRole("link", { name: "al-folio" })).toHaveAttribute("href", "https://github.com/alshedivat/al-folio");
  await expect(footer).toHaveCSS("position", "static");
  await expect(footer).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(footer).not.toBeInViewport();
  await footer.scrollIntoViewIfNeeded();
  await expect(footer).toBeInViewport();
  const mapBox = await page.locator("#visitor-map-section").boundingBox();
  expect((await footer.boundingBox()).y).toBeGreaterThanOrEqual(mapBox.y + mapBox.height);
  await page.screenshot({ path: testInfo.outputPath("homepage.png"), fullPage: true });
});

for (const outcome of ["loaded", "failed"]) {
  test(`visitor map reserves space while delayed and ${outcome}`, async ({ page }) => {
    let release;
    const pending = new Promise((resolve) => {
      release = resolve;
    });
    const requests = [];
    page.on("request", (request) => requests.push(request.url()));
    await page.route(mapPattern, async (route) => {
      await pending;
      if (outcome === "failed") await route.abort();
      else await route.fulfill({ contentType: "image/svg+xml", body: mapFixture });
    });
    await page.goto(homePath, { waitUntil: "domcontentloaded" });
    const map = page.locator("#visitor-map-section");
    await expect(map).toHaveCSS("max-width", "220px");
    // WebKit keeps document.fonts.ready pending until the delayed image finishes.
    // Load text fonts explicitly so unrelated font swaps cannot move the footer.
    await page.evaluate(() =>
      Promise.all(
        ["400 16px Hanken Grotesk", "500 16px Hanken Grotesk", "600 16px Hanken Grotesk", "400 16px Newsreader", "500 16px Newsreader"].map((font) =>
          document.fonts.load(font)
        )
      )
    );
    const before = await map.boundingBox();
    const footerBefore = await page.getByRole("contentinfo").boundingBox();
    expect(before.width).toBeLessThanOrEqual(220);
    expect(before.height).toBeCloseTo((before.width * 195) / 347, 1);
    release();
    if (outcome === "failed") {
      await expect(page.getByText("Visitor map is temporarily unavailable.")).toBeVisible();
      await expect(map.locator("img")).toBeHidden();
    } else {
      await expect.poll(() => map.locator("img").evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true);
    }
    expect(await map.boundingBox()).toEqual(before);
    expect((await page.getByRole("contentinfo").boundingBox()).y).toBeCloseTo(footerBefore.y, 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(requests.some((url) => url.includes("mapmyvisitors.com/map.js"))).toBe(false);
    await expect(page.locator("#mapmyvisitors-widget, .jvectormap-container")).toHaveCount(0);
  });
}

test("name appears in the top bar only after the heading scrolls away", async ({ page }) => {
  await page.route(mapPattern, (route) => route.fulfill({ contentType: "image/svg+xml", body: mapFixture }));
  await page.goto(homePath);
  const brand = page.locator("#navbar .site-brand");
  await expect(brand).toHaveClass(/is-concealed/);
  await page.locator("#experience").scrollIntoViewIfNeeded();
  await expect(brand).not.toHaveClass(/is-concealed/);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(brand).toHaveClass(/is-concealed/);
});

test("selected paper shows its preview figure and enlarges the full figure on click", async ({ page }) => {
  await page.route(mapPattern, (route) => route.fulfill({ contentType: "image/svg+xml", body: mapFixture }));
  await page.goto(homePath);
  const preview = page.locator("#publications .pub-preview img");
  await expect(preview).toBeVisible();
  await expect(preview).toHaveAttribute("data-zoom-src", /medicalqa_framework\.svg$/);
  const shape = await preview.evaluate((img) => {
    const box = img.getBoundingClientRect();
    return { natural: img.naturalWidth / img.naturalHeight, shown: box.width / box.height };
  });
  expect(shape.natural).toBeGreaterThan(0);
  expect(shape.shown).toBeCloseTo(shape.natural, 1);

  await preview.click();
  const opened = page.locator(".figure-viewer.is-open img");
  await expect(opened).toBeVisible();
  await expect.poll(() => opened.evaluate((img) => img.currentSrc)).toMatch(/medicalqa_framework\.svg$/);
  // The enlarged figure is laid out at the size it is shown: a transform-scaled image is blurred in Safari.
  const previewWidth = await preview.evaluate((img) => img.offsetWidth);
  // On a phone the preview already fills the width, so the enlarged figure is only a little wider.
  await expect.poll(() => opened.evaluate((img) => img.offsetWidth)).toBeGreaterThan(previewWidth);
  const size = await opened.evaluate((img) => ({ layout: img.offsetWidth, shown: img.getBoundingClientRect().width }));
  expect(size.shown).toBeCloseTo(size.layout, 0);

  await page.keyboard.press("Escape");
  await expect(page.locator(".figure-viewer")).toHaveCount(0);
});

test("selected paper links are BibTeX and HTML, and the BibTeX panel opens with a copy button", async ({ page }) => {
  await page.route(mapPattern, (route) => route.fulfill({ contentType: "image/svg+xml", body: mapFixture }));
  await page.goto(homePath);
  await expect(page.locator("#publications .pub-link")).toHaveText(["BibTeX", "HTML"]);
  const panel = page.locator("#publications .bibtex.hidden");
  await expect(panel).toBeHidden();
  await page.locator("#publications a.bibtex").click();
  await expect(panel).toBeVisible();
  await expect(panel.locator(".bib-line").first()).toHaveText(/^@article\{/);
  await expect(panel.locator(".bib-copy")).toBeVisible();
  // Long lines wrap inside the panel.
  const fits = await panel.locator(".bib-code").evaluate((pre) => pre.scrollWidth <= pre.clientWidth);
  expect(fits).toBe(true);
});

test("miscellany is the last section, after education", async ({ page }) => {
  await page.route(mapPattern, (route) => route.fulfill({ contentType: "image/svg+xml", body: mapFixture }));
  await page.goto(homePath);
  const titles = await page.locator(".home-section .section-title").allTextContents();
  expect(titles.slice(-2)).toEqual(["Education", "Miscellany"]);
  await expect(page.locator("#miscellany .section-prose")).toContainText("Tongji University");
});

test("blog page is open and shows an empty state until the first post", async ({ page }) => {
  await page.goto(`${homePath}blog/`);
  await expect(page.getByRole("heading", { level: 1, name: "Blog" })).toBeVisible();
  await expect(page.locator("#navbar .site-menu-link.is-active")).toHaveText("Blog");
  await expect(page.getByRole("link", { name: "RSS" })).toHaveAttribute("href", `${homePath}feed.xml`);
  const entries = await page.locator(".entry-list .entry").count();
  if (entries === 0) await expect(page.getByText("No posts yet. New writing will appear here.")).toBeVisible();
  else await expect(page.locator(".empty-state")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
