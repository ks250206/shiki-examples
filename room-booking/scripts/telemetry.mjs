// Check what the collector received after the server stopped.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const received = readFileSync(process.argv[2], "utf8").trim().split("\n").map(line => JSON.parse(line));
const spans = received.filter(item => item.path === "/v1/traces")
  .flatMap(item => item.body.resourceSpans).flatMap(item => item.scopeSpans).flatMap(item => item.spans);
const named = name => spans.filter(span => span.name === name);
const list = named("GET /api/bookings");
assert.equal(list.length, 3);
for (const parent of list) {
  // The database work is a child of its request.
  const child = named("load bookings").find(span => span.parentSpanId === parent.spanId);
  assert.equal(child?.traceId, parent.traceId);
}
// The trace ID sent by the browser is ignored. The last request arrives just before the stop.
assert.ok(spans.every(span => span.traceId !== "4bf92f3577b34da6a3ce929d0e0e4736"));
assert.equal(named("GET /api/me").length, 2);
assert.equal(named("POST /api/logout").length, 1);
assert.ok(!JSON.stringify(received).includes("__Host-sekisho"));
const metrics = received.filter(item => item.path === "/v1/metrics").at(-1);
assert.ok(JSON.stringify(metrics.body).includes("http_server_request_duration_seconds"));
console.log("計測データの送信 OK");
