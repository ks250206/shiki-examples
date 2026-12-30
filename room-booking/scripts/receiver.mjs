// Print each webhook and mail as one line of JSON.
// Usage: receiver.mjs WEBHOOK_PORT MAIL_PORT [FAILURES]
// The first FAILURES webhooks and mails are refused, to see the retries.
import { createHmac, timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";
import { createServer as createMailServer } from "node:net";
const [webhookPort, mailPort, failures = "0"] = process.argv.slice(2);
const secret = Buffer.from((process.env.NOTIFY_SECRET ?? "").replace("whsec_", ""), "base64");
if (secret.length < 24) throw new Error("NOTIFY_SECRET must be base64 of at least 24 bytes");
const print = item => console.log(JSON.stringify(item));

// https://www.standardwebhooks.com/
function trusted(headers, body) {
  const { "webhook-id": id, "webhook-timestamp": at, "webhook-signature": given = "" } = headers;
  const expected = Buffer.from("v1," + createHmac("sha256", secret).update(id + "." + at + "." + body).digest("base64"));
  const fresh = Math.abs(Date.now() / 1000 - Number(at)) < 300;
  return fresh && given.split(" ").some(item => item.length === expected.length && timingSafeEqual(Buffer.from(item), expected));
}

let refuseWebhooks = Number(failures);
const webhooks = createServer(async (request, response) => {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const body = Buffer.concat(chunks).toString();
  const status = !trusted(request.headers, body) ? 401 : refuseWebhooks-- > 0 ? 503 : 204;
  print({ channel: "webhook", status, id: request.headers["webhook-id"], event: status === 401 ? null : JSON.parse(body) });
  response.writeHead(status).end();
});

function text(mail, name) {
  const value = mail.match(new RegExp("^" + name + ": (.*(?:\r\n[ \t].*)*)", "im"))?.[1].replace(/\r\n[ \t]/g, " ") ?? "";
  return value.replace(/\?=\s+=\?/g, "?==?").replace(/=\?utf-8\?b\?([^?]*)\?=/gi, (_, data) => Buffer.from(data, "base64").toString());
}

function decode(body, encoding) {
  if (encoding === "base64") return Buffer.from(body, "base64").toString();
  if (encoding !== "quoted-printable") return body;
  const bytes = body.replace(/=\r\n/g, "").replace(/=([0-9A-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
  return Buffer.from(bytes, "latin1").toString();
}

// Just enough SMTP to receive the plain text mails of this example.
let refuseMails = Number(failures);
const mails = createMailServer(socket => {
  const say = line => socket.write(line + "\r\n");
  let rest = "", to = "", data;
  socket.setEncoding("utf8").on("error", () => {}).on("data", chunk => {
    const lines = (rest + chunk).split("\r\n");
    rest = lines.pop();
    for (const line of lines) {
      if (data) {
        if (line !== ".") { data.push(line.replace(/^\./, "")); continue; }
        const mail = data.join("\r\n"), end = mail.indexOf("\r\n\r\n");
        const body = decode(mail.slice(end + 4), text(mail.slice(0, end), "content-transfer-encoding"));
        const status = refuseMails-- > 0 ? 451 : 250;
        print({ channel: "email", status, id: text(mail, "message-id"), to, subject: text(mail, "subject"), body: body.trim() });
        data = undefined;
        say(status + (status === 250 ? " stored" : " try again later"));
      } else if (/^RCPT TO:/i.test(line)) { to = line.match(/<(.*?)>/)[1]; say("250 ok"); }
      else if (/^DATA/i.test(line)) { data = []; say("354 go on"); }
      else if (/^QUIT/i.test(line)) { say("221 bye"); socket.end(); }
      else if (/^EHLO/i.test(line)) { say("250-localhost"); say("250 8BITMIME"); }
      else say("250 ok");
    }
  });
  say("220 localhost ready");
});

webhooks.listen(Number(webhookPort), "127.0.0.1", () =>
  mails.listen(Number(mailPort), "127.0.0.1", () => console.error("ready")));
