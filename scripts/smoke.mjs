#!/usr/bin/env node
/*
 * Checks that the public can read the site but can't reach the CMS or drafts.
 *
 *   npm run smoke                         start the last build on a throwaway database and check everything
 *   npm run smoke -- https://example.com  only send harmless requests to a running site
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import https from "node:https";
import os from "node:os";
import path from "node:path";

const ADMIN = "admin.test";
const PUBLIC = "public.test";
const JSON_TYPE = { "content-type": "application/json" };

let failures = 0;
function check(name, ok, detail = "") {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `  ${detail}`}`);
}

// fetch() tidies up paths like "//admin" and won't send a custom Host, so use http directly.
function client(base) {
  const { protocol, hostname, port } = new URL(base);
  return (method, rawPath, { host, headers = {}, body } = {}) =>
    new Promise((resolve, reject) => {
      const req = (protocol === "https:" ? https : http).request(
        { hostname, port, method, path: rawPath, headers: { ...(host && { host }), ...(body && { "content-length": Buffer.byteLength(body) }), ...headers }, timeout: 30_000 },
        (res) => {
          const chunks = [];
          res.on("data", (c) => chunks.push(c));
          res.on("error", reject);
          res.on("end", () => {
            const bytes = Buffer.concat(chunks);
            resolve({ status: res.statusCode, headers: res.headers, bytes, text: bytes.toString() });
          });
        }
      );
      req.on("timeout", () => req.destroy(new Error(`timed out: ${method} ${rawPath}`)));
      req.on("error", reject);
      req.end(body);
    });
}

const BLOCKED = [
  "/admin", "/admin/", "/ADMIN", "//admin", "/%61dmin", "/admin%2f", "/%2fadmin", "/x/../admin", "/x/%2e%2e/admin",
  "/admin/login", "/admin/create-first-user", "/admin.rsc", "/admin?_rsc=1", "/_next/data/x/admin.json",
  "/api", "/api/users", "/API/users", "/%61pi/users", "/api%2fusers", "/api/users/me", "/api/archive?draft=true",
  "/api/archive/versions", "/api/media", "/api/access", "/api/graphql", "/api/media/file/..%2f..%2fusers",
  "/api/media/file/%2e%2e/%2e%2e/users", "/_next/image?url=%2Fapi%2Fusers&w=64&q=75", "/data/site.db",
];
const SPOOFS = [
  { "x-forwarded-host": ADMIN },
  { forwarded: `host=${ADMIN}` },
  { "x-middleware-subrequest": Array(5).fill("src/proxy").join(":") },
  { "x-action-forwarded": "1" },
  { rsc: "1" },
];

const blocked = (r) =>
  [400, 404, 405].includes(r.status) || ([301, 307, 308].includes(r.status) && !/login|create-first-user/.test(r.headers.location ?? ""));

async function checkPublic(send, host) {
  for (const p of ["/", "/stuff", "/stuff/archive"]) {
    const r = await send("GET", p, { host });
    check(`public GET ${p} works`, r.status === 200, r.status);
  }
  for (const p of BLOCKED) {
    const r = await send("GET", p, { host });
    check(`public GET ${p} is blocked`, blocked(r), `${r.status} ${r.headers.location ?? ""}`);
  }
  for (const headers of SPOOFS) {
    const r = await send("GET", "/admin", { host, headers });
    check(`public GET /admin with ${JSON.stringify(headers)} is blocked`, r.status === 404, r.status);
  }
  for (const [method, p] of [["POST", "/"], ["POST", "/api/users/login"], ["POST", "/api/users/first-register"], ["PATCH", "/api/archive/1"], ["DELETE", "/stuff"]]) {
    const r = await send(method, p, { host, headers: JSON_TYPE, body: "{}" });
    check(`public ${method} ${p} is refused`, [403, 404, 405].includes(r.status), r.status);
  }
}

async function checkDrafts(send) {
  const asPublic = (method, p, o) => send(method, p, { ...o, host: PUBLIC });
  const register = await send("POST", "/api/users/first-register", {
    host: ADMIN, headers: JSON_TYPE, body: JSON.stringify({ email: "smoke@example.com", password: "smoke-password" }),
  });
  check("the admin host can create the first user", register.status === 200, register.text);
  const auth = { authorization: `JWT ${JSON.parse(register.text).token}` };
  const asAdmin = (method, p, data) =>
    send(method, p, { host: ADMIN, headers: { ...auth, ...JSON_TYPE }, body: data && JSON.stringify(data) });

  const admin = await send("GET", "/admin", { host: ADMIN });
  check("the admin host can open /admin", admin.status === 200 || admin.status === 307, admin.status);

  const boundary = "smoke";
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  const upload = await send("POST", "/api/media", {
    host: ADMIN,
    headers: { ...auth, "content-type": `multipart/form-data; boundary=${boundary}` },
    body: Buffer.concat([
      Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="my-cover.png"\r\nContent-Type: image/png\r\n\r\n`),
      png,
      Buffer.from(`\r\n--${boundary}--\r\n`),
    ]),
  });
  const image = JSON.parse(upload.text).doc;
  check("uploads get an unguessable name", /^[0-9a-f-]{36}\.webp$/.test(image?.filename ?? ""), upload.text);

  const entry = { url: "https://example.invalid/", type: "article", description: "About it", by: "Someone", cover: image.id };
  const create = async (data, draft) => {
    const r = await asAdmin("POST", `/api/archive?draft=${draft}`, { ...entry, ...data, _status: draft ? "draft" : "published" });
    check(`created ${data.title}`, r.status === 201, r.text);
    return JSON.parse(r.text).doc;
  };
  const draft = await create({ title: "Hidden draft" }, true);
  const live = await create({ title: "Live entry" }, false);
  for (const title of ["Live entry", "A title long enough that its address has to be cut short to look reasonable"]) {
    if (title !== live.title) await create({ title }, false);
    const twin = await create({ title }, false);
    check("a second entry can share a title", /^[a-z-]{1,50}-2$/.test(twin?.slug ?? ""), twin?.slug);
  }
  for (const copy of ["first", "second"]) {
    const r = await asAdmin("POST", `/api/archive/${live.id}/duplicate`, {});
    check(`an entry can be duplicated a ${copy} time`, r.status === 201 || r.status === 200, `${r.status} ${r.text}`);
  }
  const japanese = await create({ title: "日本語のタイトル" }, false);
  check("a title without Latin letters still gets a slug", /^\d{4}-\d{2}-\d{2}$/.test(japanese?.slug ?? ""), japanese?.slug);
  const pulled = await create({ title: "Pulled entry" }, false);
  const edit = await asAdmin("PATCH", `/api/archive/${live.id}?draft=true`, { title: "Hidden edit", _status: "draft" });
  check("saved an unpublished edit", edit.status === 200, edit.text);
  check("the pulled entry was public", (await asPublic("GET", "/stuff/archive/pulled-entry")).status === 200);
  const pull = await asAdmin("PATCH", `/api/archive/${pulled.id}`, { _status: "draft" });
  check("unpublished the pulled entry", pull.status === 200, pull.text);

  const list = await asPublic("GET", "/stuff/archive");
  check("the list shows the live entry", list.text.includes("Live entry"));
  check("the list hides drafts and edits", !/Hidden|Pulled/.test(list.text));

  const page = await asPublic("GET", `/stuff/archive/${live.slug}`);
  check("the live entry's page works", page.status === 200 && page.text.includes("Live entry"), page.status);
  check("its page shows the image", page.text.includes(image.url));
  check("its page hides the unpublished edit", !page.text.includes("Hidden"));

  for (const slug of [draft.slug, "pulled-entry", "never-existed"]) {
    for (const suffix of ["", "?draft=true", "?_rsc=1"]) {
      const r = await asPublic("GET", `/stuff/archive/${slug}${suffix}`);
      check(`/stuff/archive/${slug}${suffix} is an uncached 404`, r.status === 404 && /no-store/.test(r.headers["cache-control"]), `${r.status} ${r.headers["cache-control"]}`);
      check(`/stuff/archive/${slug}${suffix} gives nothing away`, !/Hidden draft|Pulled entry|About it/.test(r.text));
    }
  }

  const file = await asPublic("GET", image.url);
  check("a published entry's image loads", file.status === 200 && file.headers["content-type"] === "image/webp", file.status);

  for (const query of ["", "?draft=true"]) {
    const r = await send("GET", `/api/archive${query}`, { host: ADMIN });
    check(`the API${query} itself hides drafts when signed out`, r.status === 200 && !/Hidden|Pulled/.test(r.text), r.text);
    if (!query) check("the API shows published entries when signed out", r.text.includes("Live entry"), r.text);
  }

  check("signed-out visitors can't list images", (await send("GET", "/api/media", { host: ADMIN })).status === 403);

  const manifest = JSON.parse(fs.readFileSync(".next/server/server-reference-manifest.json", "utf8"));
  const actions = Object.keys({ ...manifest.node, ...manifest.edge });
  check("found the admin's server actions to test", actions.length > 0);
  for (const id of actions) {
    for (const p of ["/", "/stuff/archive", "/admin"]) {
      const r = await asPublic("POST", p, { headers: { "next-action": id, "content-type": "text/plain;charset=UTF-8" }, body: "[]" });
      check(`server action ${id.slice(0, 6)} through ${p} is refused`, r.status === 405, r.status);
    }
  }
}

async function main() {
  const target = process.argv[2];
  if (target) return checkPublic(client(target));

  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "smoke-"));
  const port = 3990;
  const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", port], {
    env: { ...process.env, DATA_DIR: path.join(dataDir, "not-created-yet"), ADMIN_HOST: ADMIN, PAYLOAD_SECRET: "smoke-only" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  try {
    await new Promise((resolve, reject) => {
      const onData = (chunk) => {
        log += chunk;
        if (log.includes("Ready in")) resolve();
      };
      server.stdout.on("data", onData);
      server.stderr.on("data", onData);
      server.on("exit", (code) => reject(new Error(`the server stopped (${code}):\n${log}`)));
    });
    const send = client(`http://127.0.0.1:${port}`);
    await checkPublic(send, PUBLIC);
    await checkDrafts(send);
  } catch (error) {
    console.error(log);
    throw error;
  } finally {
    server.removeAllListeners("exit");
    server.kill();
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
}

await main();
console.log(failures ? `\n${failures} checks failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
