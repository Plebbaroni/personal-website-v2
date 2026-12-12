#!/usr/bin/env node
/*
 * Create a new archive entry from a link:
 *
 *   npm run add -- <url> [--type video|article|photo]
 *
 * Fetches the link's title, author, description and thumbnail (YouTube/Vimeo
 * oEmbed, otherwise the page's Open Graph tags), writes
 * content/archive/<date>-<slug>.md with those filled in, and prints the path.
 * Then open the file, tweak the description and write whatever you like below
 * the frontmatter.
 */
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const url = args.find((a) => !a.startsWith("--"));
const typeFlag = args.includes("--type") ? args[args.indexOf("--type") + 1] : undefined;

if (!url || !/^https?:\/\//.test(url)) {
  console.error("Usage: npm run add -- <url> [--type video|article|photo]");
  process.exit(1);
}
if (typeFlag && !["video", "article", "photo"].includes(typeFlag)) {
  console.error(`Unknown --type "${typeFlag}" (use video, article or photo)`);
  process.exit(1);
}

const host = new URL(url).hostname.replace(/^www\.|^m\./, "");
const isVideoHost = ["youtube.com", "youtu.be", "vimeo.com"].includes(host);
const isImage = /\.(jpe?g|png|gif|webp|avif)(\?|$)/i.test(url);
const type = typeFlag ?? (isVideoHost ? "video" : isImage ? "photo" : "article");

async function fetchMeta() {
  const meta = { title: "", by: "", description: "", image: isImage ? url : "" };
  try {
    if (isVideoHost) {
      const endpoint = host === "vimeo.com"
        ? `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(url)}`
        : `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`;
      const res = await fetch(endpoint);
      if (res.ok) {
        const j = await res.json();
        return { ...meta, title: j.title ?? "", by: j.author_name ?? "", image: j.thumbnail_url ?? "" };
      }
    }
    if (isImage) return meta;

    const res = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 (archive-entry-script)" } });
    const html = await res.text();
    const tag = (name) => {
      const re = new RegExp(
        `<meta[^>]+(?:property|name)=["']${name}["'][^>]*content=["']([^"']*)["']|<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${name}["']`,
        "i"
      );
      const m = html.match(re);
      return decode(m?.[1] ?? m?.[2] ?? "");
    };
    meta.title = tag("og:title") || decode(html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? "");
    meta.description = tag("og:description") || tag("description");
    meta.by = tag("author") || tag("article:author") || tag("og:site_name");
    meta.image = tag("og:image");
  } catch (e) {
    console.warn(`Couldn't fetch details (${e.message}); fill them in by hand.`);
  }
  return meta;
}

function decode(s) {
  return s
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();
}

const slugify = (s) =>
  s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_-]+/g, "-").slice(0, 50).replace(/-$/, "");

const meta = await fetchMeta();
const today = new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD in local time
const base = `${today}-${slugify(meta.title) || "entry"}`;
const dir = path.join(process.cwd(), "content", "archive");
fs.mkdirSync(dir, { recursive: true });

let file = path.join(dir, `${base}.md`);
for (let n = 2; fs.existsSync(file); n++) file = path.join(dir, `${base}-${n}.md`);

// JSON strings are valid YAML double-quoted strings, so this quotes safely.
const q = (s) => JSON.stringify(s ?? "");
const body = `---
type: ${type}
title: ${q(meta.title || "TODO title")}
description: ${q(meta.description || "TODO one or two sentences on why it's cool")}
url: ${q(url)}
by: ${q(meta.by)}
added: ${today}
image: ${q(meta.image)}
tags: []
---

`;

fs.writeFileSync(file, body);
console.log(`Created ${path.relative(process.cwd(), file)}`);
console.log(`  type: ${type}\n  title: ${meta.title || "(none found)"}\n  by: ${meta.by || "(none found)"}`);
console.log("Edit the description and add your write-up below the frontmatter.");
