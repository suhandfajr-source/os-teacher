import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

// Exercise the real browser helper with an intercepted SDK. No request reaches Meta.
const helper = readFileSync("public/meta-pixel.js", "utf8")
  .replace("var host = window.location.hostname;", "var host = 'klassa-edutech.com';")
  .replace("window.location.protocol !== 'https:'", "false");
const sdk = `window.__metaCalls = window.__metaCalls || [];
window.fbq.callMethod = function () { window.__metaCalls.push(Array.from(arguments)); };
window.fbq.queue.forEach(function(args) { window.__metaCalls.push(Array.from(args)); });`;
const paid = {
  status: "PAID", live: true,
  tracking: { eventId: "klassa-purchase-INV-KLASSA-123456-TEST", params: { content_ids: ["semester"], content_name: "Paket Semester", value: 199000, currency: "IDR" } },
};

test.beforeEach(async ({ page }) => {
  await page.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.hostname === "connect.facebook.net") return route.fulfill({ contentType: "application/javascript", body: sdk });
    if (url.hostname !== "localhost" && url.hostname !== "127.0.0.1") return route.abort();
    if (url.pathname === "/meta-pixel.js") return route.fulfill({ contentType: "application/javascript", body: helper });
    if (url.pathname.startsWith("/api/payment/")) return route.abort();
    return route.continue();
  });
});

test("waits for verified payment, strips arbitrary parameters, and deduplicates refresh", async ({ page }) => {
  let polls = 0;
  await page.route("**/api/payment/status", route => route.fulfill({ json: ++polls === 1 ? { status: "PENDING", live: true, tracking: null } : paid }));
  await page.goto("/payment/success?mock_paid=true&token=not-a-real-token");
  await expect(page.getByRole("status")).toContainText("Menunggu konfirmasi");
  await expect(page).toHaveURL(/\/payment\/success$/);
  await expect(page.getByRole("status")).toContainText("Pembayaran berhasil dikonfirmasi");
  await expect.poll(() => page.evaluate("(window.__metaCalls || []).filter(c => c[2] === 'Purchase').length")).toBe(1);
  const calls = await page.evaluate("window.__metaCalls");
  expect(JSON.stringify(calls)).toContain("199000");
  expect(JSON.stringify(calls)).not.toContain("not-a-real-token");
  await page.reload();
  await expect(page.getByRole("status")).toContainText("Pembayaran berhasil dikonfirmasi");
  await expect.poll(() => page.evaluate("(window.__metaCalls || []).filter(c => c[2] === 'PageView').length")).toBe(1);
  expect(await page.evaluate("(window.__metaCalls || []).filter(c => c[2] === 'Purchase').length")).toBe(0);
});

test("unverified returns do not claim success or load Meta", async ({ page }) => {
  let sdkLoads = 0;
  page.on("request", request => { if (request.url().includes("connect.facebook.net")) sdkLoads++; });
  await page.route("**/api/payment/status", route => route.fulfill({ status: 401, json: { status: "UNVERIFIED" } }));
  await page.goto("/payment/success?mock_paid=true");
  await expect(page.getByRole("status")).toContainText("belum dapat diverifikasi");
  await expect(page.getByText("Terima Kasih Atas Kepercayaan Anda!")).toHaveCount(0);
  expect(sdkLoads).toBe(0);
});

test("supports retry after failed payment, without tracking sandbox paid state", async ({ page }) => {
  let attempts = 0;
  await page.route("**/api/payment/status", route => route.fulfill({ json: ++attempts === 1 ? { status: "FAILED", live: false } : { ...paid, live: false, tracking: null } }));
  await page.goto("/payment/success");
  await expect(page.getByRole("status")).toContainText("belum berhasil");
  await page.getByRole("button", { name: "Periksa Status Lagi" }).click();
  await expect(page.getByRole("status")).toContainText("Pembayaran berhasil dikonfirmasi");
  expect(await page.evaluate("window.__metaCalls || []")).toEqual([]);
});

test("existing opt-out prevents SDK requests but not the paid UI", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("klassa_marketing_opt_out", "1"));
  await page.route("**/api/payment/status", route => route.fulfill({ json: paid }));
  await page.goto("/payment/success");
  await expect(page.getByRole("status")).toContainText("Pembayaran berhasil dikonfirmasi");
  expect(await page.evaluate("window.__metaCalls || []")).toEqual([]);
  await expect(page.getByRole("link", { name: "Masuk ke Ruang Guru" })).toBeVisible();
});
