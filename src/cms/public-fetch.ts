import { isIP, type LookupFunction } from "node:net";
import { lookup } from "node:dns";
import ipaddr from "ipaddr.js";
import { Agent, buildConnector, fetch } from "undici";

const TIMEOUT_MS = 8_000;

const isPublic = (ip: string) => ipaddr.isValid(ip) && ipaddr.parse(ip).range() === "unicast";

const publicLookup: LookupFunction = (hostname, options, callback) =>
  lookup(hostname, options, (error, address, family) => {
    const found = typeof address === "string" ? [address] : (address ?? []).map((a) => a.address);
    if (!error && !found.every(isPublic)) {
      callback(new Error(`${hostname} is on a private network`), "", 0);
    } else {
      callback(error, address, family);
    }
  });

const connect = buildConnector({ timeout: TIMEOUT_MS, lookup: publicLookup });

// Checked per connection, so a redirect can't lead into the home network either.
const dispatcher = new Agent({
  connect(options, callback) {
    const host = options.hostname.replace(/^\[|\]$/g, "");
    if (isIP(host) && !isPublic(host)) callback(new Error(`${host} is on a private network`), null);
    else connect(options, callback);
  },
});

/** Fetches a page or file from the public internet, giving up if it's slow, too big or on a private network. */
export async function publicFetch(url: string, maxBytes: number) {
  const response = await fetch(url, {
    dispatcher,
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { "user-agent": "Mozilla/5.0 (compatible; link-details)" },
  });
  if (!response.ok || !response.body) throw new Error(`${url} answered ${response.status}`);

  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.byteLength;
    if (size > maxBytes) throw new Error(`${url} is larger than ${maxBytes} bytes`);
    chunks.push(chunk);
  }
  return { body: Buffer.concat(chunks), type: response.headers.get("content-type")?.split(";")[0].trim() ?? "", url: response.url };
}
