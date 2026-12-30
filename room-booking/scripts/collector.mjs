// A stand-in for the OpenTelemetry Collector. It appends each request body to a file.
import { appendFileSync } from "node:fs";
import { createServer } from "node:http";
const [port, file] = process.argv.slice(2);
createServer(async (request, response) => {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  appendFileSync(file, JSON.stringify({ path: request.url, body: JSON.parse(Buffer.concat(chunks)) }) + "\n");
  response.setHeader("Content-Type", "application/json").end("{}");
}).listen(Number(port), "127.0.0.1", () => console.log("ready"));
