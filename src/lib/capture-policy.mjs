import ipaddr from "ipaddr.js";

export function allowedTarget(url, address, initialOrigin, hosts = "") {
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return false;
  const trusted =
    url.origin === initialOrigin &&
    hosts.split(",").some((entry) => entry.trim().toLowerCase() === url.host.toLowerCase());
  if (url.port && !trusted) return false;
  const ip = ipaddr.process(address);
  const range = ip.range();
  if (range === "private" || range === "uniqueLocal") return trusted;
  return range === "unicast" && ip.toString() !== "168.63.129.16";
}
