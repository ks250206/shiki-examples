// Upload and show room photos through a real S3-compatible server.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { expect } from "playwright/test";

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const base = "http://localhost:4173";
const errors = [];
const limit = 5 * 1024 * 1024;

async function open(role) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 850 } });
  page.setDefaultTimeout(8000);
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(base);
  await page.locator(".login").click();
  await page.locator(".persona").nth(role === "admin" ? 1 : 0).click();
  await expect(page.locator(".account")).toBeVisible();
  return page;
}

function call(page, method, path, data) {
  return page.evaluate(async ({ method, path, data }) => {
    const response = await fetch("/api/rooms" + path, {
      method, headers: { "Content-Type": "application/json" }, body: data && JSON.stringify(data),
    });
    return { status: response.status, body: await response.json() };
  }, { method, path, data });
}

// Send bytes to a signed URL from the page, as the app does.
function put(page, url, type, size) {
  return page.evaluate(async ({ url, type, size }) =>
    (await fetch(url, { method: "PUT", headers: { "Content-Type": type }, body: new Uint8Array(size) })).status,
  { url, type, size });
}

async function picture(page, color) {
  return Buffer.from((await page.evaluate(color => {
    const canvas = Object.assign(document.createElement("canvas"), { width: 460, height: 320 });
    const context = canvas.getContext("2d");
    context.fillStyle = color;
    context.fillRect(0, 0, 460, 320);
    return canvas.toDataURL("image/png");
  }, color)).split(",")[1], "base64");
}

try {
  const admin = await open("admin");
  const member = await open("member");
  const png = { content_type: "image/png" };
  assert.equal((await call(member, "POST", "/Sora/photo", png)).status, 403);
  await expect(member.locator(".places")).toHaveCount(0);
  await expect(admin.locator(".place")).toHaveCount(3);
  assert.equal((await call(admin, "POST", "/Yama/photo", png)).status, 404);
  assert.equal((await call(admin, "POST", "/Sora/photo", { content_type: "image/svg+xml" })).status, 422);

  const input = admin.getByLabel("Soraの写真を変更");
  const photo = page => page.getByAltText("Soraの写真");
  const loaded = page => expect.poll(() => photo(page).evaluate(image => image.naturalWidth)).toBe(460);
  await input.setInputFiles({ name: "note.txt", mimeType: "text/plain", buffer: Buffer.from("x") });
  await expect(admin.locator(".toast")).toContainText("JPEG、PNG、WebP");
  await input.setInputFiles({ name: "sora.png", mimeType: "image/png", buffer: await picture(admin, "#397bad") });
  await expect(admin.locator(".toast")).toContainText("Sora の写真を変更しました");
  await loaded(admin);
  await member.reload();
  await loaded(member);
  await expect(member.locator(".upload")).toHaveCount(0);

  // Only a finished upload for the same room, of the signed type and within the limit, is saved.
  const begin = async () => (await call(admin, "POST", "/Mori/photo", png)).body;
  const save = async (room, key) => (await call(admin, "PUT", "/" + room + "/photo", { key })).status;
  const missing = await begin();
  assert.equal(await save("Mori", missing.key), 422);
  assert.equal(await put(admin, missing.url, "text/html", 10), 403);
  const large = await begin();
  assert.equal(await put(admin, large.url, "image/png", limit + 1), 200);
  assert.equal(await save("Mori", large.key), 422);
  const good = await begin();
  assert.equal(await put(admin, good.url, "image/png", limit), 200);
  assert.equal(await save("Umi", good.key), 422);
  assert.equal(await save("Mori", "rooms/Mori/../../secret"), 422);

  // Replacing changes the object. The unused files wait for the cleanup job.
  const before = await photo(admin).getAttribute("src");
  await input.setInputFiles({ name: "sora.png", mimeType: "image/png", buffer: await picture(admin, "#338060") });
  await expect(photo(admin)).not.toHaveAttribute("src", before);
  await loaded(admin);
  assert.deepEqual(errors, []);
  console.log("写真の登録・表示・権限・形式と大きさの確認・差し替え OK");
} finally {
  await browser.close();
}
