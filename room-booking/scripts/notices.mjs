// Check the notices that the receiver printed.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const received = readFileSync(process.argv[2], "utf8").trim().split("\n").map(line => JSON.parse(line));
for (const [channel, refused, ok] of [["webhook", 503, 204], ["email", 451, 250]]) {
  const all = received.filter(item => item.channel === channel);
  const accepted = all.filter(item => item.status === ok);
  assert.equal(all.length, 4);
  assert.equal(new Set(accepted.map(item => item.id)).size, 3);
  // The refused notice came again under the same ID.
  assert.equal(all[0].status, refused);
  assert.equal(accepted.filter(item => item.id === all[0].id).length, 1);
}
const events = received.filter(item => item.status === 204).map(item => item.event);
assert.deepEqual(events.map(event => event.type).sort(), ["booking.approved", "booking.approved", "booking.rejected"]);
assert.ok(events.every(event => event.type === "booking." + event.data.status));
assert.ok(events.some(event => event.data.title === "読書会"));
const mails = received.filter(item => item.status === 250);
assert.ok(mails.every(mail => mail.to === "hana.aoki@example.com"));
assert.deepEqual(mails.map(mail => mail.subject).sort(), ["予約が却下されました", "予約が承認されました", "予約が承認されました"]);
assert.ok(mails.some(mail => mail.body.startsWith("「校正会議」 Mori、2032-04-07 10:00 – 11:00")));
console.log("再起動後の Webhook とメールの送信・再試行 OK");
