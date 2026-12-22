import { expect, test } from "@playwright/test";

test.describe("language, layout and brand", () => {
  test("root redirects by Accept-Language and remembers the choice", async ({ browser }) => {
    const ctx = await browser.newContext({ locale: "ar-EG", extraHTTPHeaders: { "accept-language": "ar-EG,ar;q=0.9" } });
    const page = await ctx.newPage();
    await page.goto("/");
    await expect(page).toHaveURL(/\/ar$/);
    await ctx.close();
  });

  test("English is LTR with logo, nav, footer facts and no admin link", async ({ page }) => {
    await page.goto("/en/about");
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("banner").getByRole("img", { name: "ElectroNex" })).toBeVisible();
    const nav = page.getByRole("navigation", { name: "Primary" });
    for (const name of ["Home", "Products", "Products Categories", "About Us"]) await expect(nav.getByRole("link", { name, exact: true })).toBeVisible();
    await expect(page.getByRole("banner").getByRole("link", { name: /Shopping Cart/ })).toBeVisible();
    await expect(page.getByRole("banner").getByRole("link", { name: /Favorites/ })).toBeVisible();
    await expect(page.getByRole("banner").getByRole("link", { name: "Account" })).toBeVisible();
    const footer = page.getByRole("contentinfo");
    await expect(footer).toContainText("Your Electronics Projects Start Here!");
    await expect(footer).toContainText("Powered by Eng:MarkMedhat");
    await expect(footer.getByRole("link", { name: /\+20 109 729 0636/ })).toHaveAttribute("href", "https://wa.me/201097290636");
    const fb = footer.getByRole("link", { name: "ElectroNex", exact: true });
    await expect(fb).toHaveAttribute("href", "https://www.facebook.com/share/1Hn4EXp5Qg/");
    expect(await page.locator('a[href*="admin"]').count()).toBe(0);
  });

  test("Arabic is RTL and the switcher keeps the page and query", async ({ page }) => {
    await page.goto("/ar/about");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.locator("html")).toHaveAttribute("lang", "ar");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("ElectroNex");
    await page.goto("/ar/products?sort=price_desc");
    await page.getByRole("banner").getByRole("link", { name: "English" }).click();
    await expect(page).toHaveURL(/\/en\/products\?sort=price_desc/);
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  });

  test("security headers are present and admin is not indexable", async ({ request }) => {
    const r = await request.get("/en/about");
    expect(r.headers()["x-content-type-options"]).toBe("nosniff");
    expect(r.headers()["x-frame-options"]).toBe("DENY");
    expect(r.headers()["strict-transport-security"]).toContain("max-age");
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toContain("Disallow: /admin");
    const a = await request.get("/admin/login");
    expect(a.headers()["x-robots-tag"]).toContain("noindex");
    expect(await a.text()).toContain("noindex");
  });
});

test.describe("catalog and search", () => {
  test("homepage shows dynamic products, categories and sections", async ({ page }) => {
    await page.goto("/en");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your Electronics Projects Start Here!");
    await expect(page.getByRole("link", { name: "Shop Now" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Explore Products" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "New Arrivals" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Why choose ElectroNex?" })).toBeVisible();
    expect(await page.locator("article").count()).toBeGreaterThan(8);
  });

  test("instant suggestions find products by English name, SKU and Arabic name", async ({ page }) => {
    await page.goto("/en");
    const box = page.getByRole("banner").getByRole("searchbox");
    await box.fill("esp32");
    await expect(page.getByRole("banner").getByRole("link", { name: /ESP32 Development Board/ })).toBeVisible();
    await box.fill("ENX-MB-002");
    await expect(page.getByRole("banner").getByRole("link", { name: /Arduino Uno R3/ })).toBeVisible();
    await box.fill("أردوينو");
    await expect(page.getByRole("banner").getByRole("link", { name: /Arduino Uno R3/ })).toBeVisible();
    await box.press("Enter");
    await expect(page).toHaveURL(/products\?q=/);
    await expect(page.locator("article")).toHaveCount(1);
  });

  test("filters, sorting and pagination work", async ({ page }) => {
    await page.goto("/en/products?sort=price_desc");
    await expect(page.locator("article").first()).toContainText("Tiva C LaunchPad");
    await expect(page.getByText(/Page 1 of 4/)).toBeVisible();
    await page.getByRole("link", { name: "Next" }).click();
    await expect(page).toHaveURL(/page=2/);
    await page.goto("/en/products?category=sensors");
    await expect(page.locator("article")).toHaveCount(14);
    await page.goto("/en/products?q=zzzz-nothing");
    await expect(page.getByText("No products match your search.")).toBeVisible();
  });

  test("units and package prices are shown correctly", async ({ page }) => {
    await page.goto("/en/products?q=resistor");
    await expect(page.locator("article")).toContainText("1 EGP");
    await expect(page.locator("article")).toContainText("pack (10)");
    await page.goto("/en/products?q=3.75");
    await page.goto("/en/products?q=PHR-2");
    await expect(page.locator("article")).toContainText("3.75 EGP");
  });
});

test.describe("cart, favorites, kit", () => {
  test("cart persists across reloads and totals are priced by the server", async ({ page }) => {
    await page.goto("/en/products/esp32-development-board");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("ESP32 Development Board");
    await expect(page.getByText("300 EGP").first()).toBeVisible();
    await page.getByRole("button", { name: "Add to cart" }).first().click(); // first = main buy box (related products follow)
    await expect(page.getByRole("banner").getByRole("link", { name: /Shopping Cart \(1\)/ })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("banner").getByRole("link", { name: /Shopping Cart \(1\)/ })).toBeVisible();
    await page.goto("/en/cart");
    await expect(page.getByText("ESP32 Development Board")).toBeVisible();
    await expect(page.getByRole("complementary").getByText("300 EGP")).toBeVisible();
    await page.getByRole("button", { name: "+" }).click();
    await expect(page.getByRole("complementary").getByText("600 EGP")).toBeVisible();
    await page.getByRole("button", { name: "Remove" }).click();
    await expect(page.getByText("Your cart is empty.")).toBeVisible();
  });

  test("a tampered cart price in localStorage is ignored (server prices win)", async ({ page }) => {
    await page.goto("/en/about");
    await page.evaluate(() => localStorage.setItem("enx.cart.v1", JSON.stringify([{ id: "00000000-0000-4000-8000-000000000000", qty: 2, price: 1 }])));
    await page.goto("/en/cart");
    await expect(page.getByText("Unavailable")).toBeVisible();
    await expect(page.getByRole("complementary").getByText("0 EGP")).toBeVisible();
  });

  test("favorites toggle and persist", async ({ page }) => {
    await page.goto("/en/products?category=power-supply");
    await page.getByRole("button", { name: "Add to favorites" }).first().click();
    await expect(page.getByRole("banner").getByRole("link", { name: /Favorites \(1\)/ })).toBeVisible();
    await page.goto("/en/favorites");
    await expect(page.locator("article")).toHaveCount(1);
    await page.getByRole("button", { name: "Remove from favorites" }).click();
    await expect(page.getByText("You have no favorite products yet.")).toBeVisible();
  });

  test("Build Your Own Kit computes totals and adds everything to the cart", async ({ page }) => {
    await page.goto("/en/kit");
    const search = page.getByRole("textbox", { name: "Search components to add" });
    const addFrom = async (term: string, name: string) => {
      await search.fill(term);
      const row = page.getByRole("listitem").filter({ hasText: name }).first(); // waits for the debounced results
      await row.getByRole("button", { name: "Add", exact: true }).click();
    };
    await addFrom("esp32", "ESP32 Development Board");
    await addFrom("PH Sensor", "PH Sensor");
    await expect(page.getByText("304 EGP")).toBeVisible();
    await page.getByRole("button", { name: "Add entire kit to cart" }).click();
    await expect(page.getByRole("banner").getByRole("link", { name: /Shopping Cart \(2\)/ })).toBeVisible();
  });
});

test.describe("accounts, checkout and admin gate", () => {
  test("checkout requires sign-in and shows the empty state first", async ({ page }) => {
    await page.goto("/en/checkout");
    await expect(page.getByText("Your cart is empty.")).toBeVisible();
    await page.goto("/en/products/esp32-development-board");
    await page.getByRole("button", { name: "Add to cart" }).first().click();
    await expect(page.getByRole("banner").getByRole("link", { name: /Shopping Cart \(1\)/ })).toBeVisible();
    await page.goto("/en/checkout");
    await expect(page.getByText("Please sign in to place your order.").first()).toBeVisible();
  });

  test("account pages redirect guests to login; login and register forms render", async ({ page }) => {
    await page.goto("/en/account");
    await expect(page).toHaveURL(/\/en\/account\/login/);
    await expect(page.getByLabel("Email")).toBeVisible();
    await page.goto("/ar/account/register");
    await expect(page.getByLabel("الاسم الكامل")).toBeVisible();
  });

  test("admin routes are protected on the server", async ({ page }) => {
    for (const path of ["/admin", "/admin/orders", "/admin/products", "/admin/settings", "/admin/audit"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/admin\/login$/);
    }
    await expect(page.getByRole("heading", { name: "Admin sign in" })).toBeVisible();
  });

  test("admin APIs reject anonymous callers", async ({ request }) => {
    expect((await request.get("/api/admin/export")).status()).toBe(403);
    expect((await request.get("/api/orders/11111111-1111-4111-8111-111111111111/invoice")).status()).toBe(401);
    const noOrigin = await request.post("/api/orders/11111111-1111-4111-8111-111111111111/proof", { multipart: { file: { name: "a.png", mimeType: "image/png", buffer: Buffer.from("x") } } });
    expect(noOrigin.status()).toBe(403);
  });

  test("Buy & Sell forms render with both tabs", async ({ page }) => {
    await page.goto("/en/buy-sell");
    await expect(page.getByLabel("Product / component name")).toBeVisible();
    await page.getByRole("tab", { name: "Sell request" }).click();
    await expect(page.getByLabel("Asking price (EGP)")).toBeVisible();
  });
});

test.describe("responsive @mobile", () => {
  for (const lang of ["en", "ar"]) {
    test(`no horizontal scroll and drawer works (${lang})`, async ({ page }) => {
      for (const path of ["", "/products", "/categories", "/about", "/kit", "/cart"]) {
        await page.goto(`/${lang}${path}`);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `${lang}${path} overflow`).toBeLessThanOrEqual(0);
      }
      await page.goto(`/${lang}`);
      await page.getByRole("button", { name: lang === "ar" ? "القائمة" : "Menu" }).click();
      await expect(page.getByRole("dialog").getByRole("link", { name: lang === "ar" ? "المنتجات" : "Products", exact: true })).toBeVisible();
    });
  }
});
