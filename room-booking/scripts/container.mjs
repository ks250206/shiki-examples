// The Compose port is published only on the host loopback. Inside the container
// the connection comes from the private Docker bridge, not the loopback device.
import { readFileSync, writeFileSync } from "node:fs";
const config = JSON.parse(readFileSync("policy.json"));
const address = "0.0.0.0:4173";
config.listen = [address];
config.http_clients = [{
  address, allow: ["127.0.0.1/32", "10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16"],
}];
writeFileSync("policy.json", JSON.stringify(config));
