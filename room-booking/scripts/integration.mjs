import assert from "node:assert/strict";
import { chromium } from "playwright";
import { expect } from "playwright/test";

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const base = "http://localhost:4173";
const errors = [];

async function open(width) {
  const page = await browser.newPage({ viewport: { width, height: 850 } });
  page.setDefaultTimeout(8000);
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(base);
  await expect(page.locator(".booking")).toHaveCount(6);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  return page;
}

async function login(page, role) {
  await page.locator(".login").click();
  await page.locator(".persona").nth(role === "admin" ? 1 : 0).click();
  await expect(page.locator(".account")).toBeVisible();
}

async function request(page, path, data) {
  return page.evaluate(async ({path, data}) => {
    const response = await fetch("/api/bookings" + path, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
    });
    return response.status;
  }, { path, data });
}

try {
  const member = await open(390);
  const admin = await open(1280);
  const draft = { title: "校正会議", day: "2032-04-07", room: "Mori", hour: 10 };
  const missing = await member.request.get(base + "/api/not-found");
  assert.equal(missing.status(), 404);
  assert.deepEqual(await missing.json(), { message: "操作が見つかりません。" });
  assert.equal(await request(member, "", {}), 401);
  assert.equal(await request(member, "", draft), 401);
  await login(member, "member");
  await login(admin, "admin");
  // Without a photo storage the rooms are not shown and cannot be changed.
  await expect(admin.locator(".places")).toHaveCount(0);
  const photo = await admin.request.post(base + "/api/rooms/Sora/photo", { headers: { Origin: base }, data: { content_type: "image/png" } });
  assert.equal(photo.status(), 503);
  assert.equal(await request(member, "", { ...draft, day: "2032-02-31" }), 422);
  assert.equal(await request(member, "", { ...draft, hour: 22 }), 422);
  const results = await Promise.all([request(member, "", draft), request(member, "", draft)]);
  assert.deepEqual(results.sort(), [200, 409]);
  const rows = async () => (await member.request.get(base + "/api/bookings")).json();
  const created = (await rows()).find(r => r.title === draft.title);
  const find = async () => (await rows()).find(r => r.id === created.id);
  assert.equal(created.status, "pending");
  assert.equal(await request(member, "/" + created.id + "/approve"), 403);
  assert.equal(await request(admin, "/" + created.id + "/reject"), 200);
  assert.equal((await find()).status, "rejected");
  assert.equal(await request(admin, "/" + created.id + "/approve"), 404);
  assert.equal(await request(admin, "", { ...draft, title: "別の会議" }), 200);

  // The notices reach only the person who made the booking.
  await member.reload();
  const bell = page => page.getByRole("button", { name: "お知らせ" });
  await expect(bell(member)).toHaveAccessibleName("お知らせ（未読 2 件）");
  await expect(bell(admin)).toHaveAccessibleName("お知らせ");
  const list = async page => (await page.request.get(base + "/api/notices")).json();
  const newest = (await list(member)).items[0].id;
  assert.deepEqual(await list(admin), { unread: 0, items: [] });
  const read = page => page.request.post(base + "/api/notices/read", { headers: { Origin: base }, data: { id: newest } });
  assert.equal((await read(admin)).status(), 200);
  assert.equal((await list(member)).unread, 2);
  await bell(member).click();
  await expect(member.locator(".notices li")).toHaveCount(2);
  await expect(member.locator(".notices li").first()).toContainText("予約が却下されました");
  await expect(member.locator(".notices li").first()).toContainText("校正会議");
  await member.getByRole("button", { name: "閉じる" }).click();
  await expect(bell(member)).toHaveAccessibleName("お知らせ");
  assert.equal((await list(member)).unread, 0);

  await member.reload();
  await member.locator(".pager").last().click();
  await member.getByText("校正会議", { exact: true }).click();
  await member.getByText("編集", { exact: true }).click();
  await expect(member.locator("#title")).toBeFocused();
  await member.locator("#title").fill("編集後の会議");
  await member.locator("form button").click();
  await expect(member.locator(".ir-error")).toContainText("予約されています");
  await member.locator("#hour").selectOption("11");
  await member.locator("form button").click();
  await expect(member.locator("dialog")).toBeHidden();
  assert.equal((await find()).status, "pending");

  await admin.reload();
  await admin.getByRole("searchbox").fill("編集後");
  await admin.locator(".booking").click();
  await expect(admin.getByText("削除", { exact: true })).toHaveCount(0);
  await admin.getByText("承認", { exact: true }).click();
  await expect(admin.locator(".booking .badge")).toHaveText("承認済み");
  await member.reload();
  await member.locator('[aria-label="状態で絞り込み"]').selectOption("approved");
  await member.locator('[aria-label="会議室で絞り込み"]').selectOption("Mori");
  await member.getByText("編集後の会議").click();
  await member.getByText("削除", { exact: true }).click();
  await member.getByText("削除する").click();
  await expect(member.locator("dialog")).toBeHidden();
  assert.equal(await find(), undefined);
  // Left unread, to check it again after a restart.
  await expect(bell(member)).toHaveAccessibleName("お知らせ（未読 1 件）");
  await member.locator(".account").click();
  await member.getByText("ログアウト").click();
  await expect(member.locator(".login")).toBeVisible();
  assert.equal(await request(member, "", draft), 401);
  assert.equal((await member.request.get(base + "/api/notices")).status(), 401);
  // Logging in continues with the form that asked for it.
  await member.locator(".create").click();
  await member.locator(".persona").first().click();
  await expect(member.locator("#title")).toBeFocused();
  assert.deepEqual(errors, []);
  console.log("予約の重複・却下・再申請・権限・承認・削除・お知らせ・ログアウト OK");
} finally {
  await browser.close();
}
