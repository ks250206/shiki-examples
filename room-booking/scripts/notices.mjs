// Check the notices that the receiver printed.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const received = readFileSync(process.argv[2], "utf8").trim().split("\n").map(line => JSON.parse(line));
const accepted = received.filter(item => item.status === 204);
assert.equal(received.length, 4);
assert.equal(new Set(accepted.map(item => item.key)).size, 3);
// The refused notice came again under the same key.
assert.equal(received[0].status, 503);
assert.equal(accepted.filter(item => item.key === received[0].key).length, 1);
assert.deepEqual(accepted.map(item => item.notice.event).sort(), ["booking.approved", "booking.approved", "booking.rejected"]);
for (const { key, notice } of accepted) {
  assert.equal(notice.id, key);
  assert.equal(notice.event, "booking." + notice.booking.status);
}
assert.ok(accepted.some(item => item.notice.booking.title === "読書会"));
console.log("再起動後のお知らせの送信・再試行 OK");
