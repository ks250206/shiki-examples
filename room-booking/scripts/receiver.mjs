// Print each notice as one line of JSON. Usage: receiver.mjs PORT [FAILURES]
// The first FAILURES requests are refused, to see the retries.
import { createServer } from "node:http";
const [port, failures = "0"] = process.argv.slice(2);
let refuse = Number(failures);
createServer(async (request, response) => {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const status = refuse-- > 0 ? 503 : 204;
  const notice = JSON.parse(Buffer.concat(chunks));
  console.log(JSON.stringify({ status, key: request.headers["idempotency-key"], notice }));
  response.writeHead(status).end();
}).listen(Number(port), "127.0.0.1", () => console.error("ready"));
