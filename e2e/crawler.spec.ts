import { readFileSync } from "node:fs";
import { test, expect } from "./fixtures";

/**
 * Pages as a crawler that is refused /api/ renders them. Google once saw "not
 * found" and noindex on hundreds of live course pages because their text came
 * from a request robots.txt blocked.
 */
const paths = [
  "/course/python-full-stack",
  "/locations/kerala/kochi-ernakulam/course/python-full-stack",
  "/locations/kerala/kochi-ernakulam/programming-courses",
  "/blog/python-vs-java",
  "/courses/programming",
  "/course-training/python-full-stack/python-course-in-kochi",
  "/course-training/Diploma-in-warehouse-Management/warehouse-course-in-kochi",
  "/ai-guides/rag",
  "/training/category/corporate",
  "/training/category/workshop",
  "/training/category/certification",
  "/course-training/data-science-ai",
  "/course-training/data-science-ai/best-data-science-course-in-kerala",
];

for (const path of paths) {
  test(`${path} keeps its content when /api/ is blocked`, async ({ page }) => {
    const requested: string[] = [];
    await page.route((url) => url.pathname.startsWith("/api/"), (route) => {
      if (route.request().method() === "GET") requested.push(route.request().url());
      return route.abort();
    });
    await page.goto(path);
    // React has taken over once the server-rendered shell is gone.
    await expect(page.locator("[data-server-rendered]")).toHaveCount(0);
    await expect(page.locator("h1")).not.toContainText(/not found|could not load/i);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "index, follow");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`${path}$`));
    expect(requested, "page data should be embedded, not fetched").toEqual([]);
  });
}

test("a training category shows the server's text after React loads", async ({ page, request }) => {
  const path = "/training/category/workshop";
  const html = await (await request.get(path)).text();
  await page.goto(path);
  await expect(page.locator("[data-server-rendered]")).toHaveCount(0);
  for (const id of ["corporate", "workshop", "certification"]) {
    const { sections } = JSON.parse(readFileSync("src/data/trainingCategories.json", "utf8"))[id];
    if (id === "workshop") for (const { heading } of sections) {
      expect(html).toContain(`<h2>${heading}</h2>`);
      await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
    }
    await expect(page.locator(`main a[href="/training/category/${id}"]`).first()).toBeVisible();
  }
  await expect(page.locator('main a[href="/training/category/bootcamp"]')).toHaveCount(0);
});

test("a failed request never marks a district course page noindex", async ({ page }) => {
  await page.route((url) => url.pathname.startsWith("/api/"), (route) => route.abort());
  await page.route("**/locations/kerala/thrissur/course/python-full-stack", async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()).replace(/<script type="application\/json" id="asb-page-data">[\s\S]*?<\/script>/, "") });
  });
  await page.goto("/locations/kerala/thrissur/course/python-full-stack");
  await expect(page.locator("h1")).toContainText("could not load", { timeout: 15000 });
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "index, follow");
});

test("robots.txt lets crawlers load page data but not private APIs", () => {
  const groups = readFileSync("public/robots.txt", "utf8").split(/\r?\n/).filter((line) => /^(Allow|Disallow): \/api/.test(line));
  expect(groups.filter((line) => line === "Disallow: /api/").length).toBe(5);
  expect(groups.filter((line) => line === "Allow: /api/courses").length).toBe(5);
  expect(groups.some((line) => /Allow: \/api\/(admin|analytics|$)/.test(line))).toBe(false);
});
