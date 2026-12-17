import type { CollectionBeforeValidateHook, Payload } from "payload";
import { publicFetch } from "./public-fetch";

const MB = 1024 * 1024;

type LinkDetails = { title?: string; by?: string; description?: string; image?: string };

const hostOf = (url: string) => new URL(url).hostname.replace(/^(www|m)\./, "");
const isVideo = (url: string) => ["youtube.com", "youtu.be", "vimeo.com"].includes(hostOf(url));
const isImage = (url: string) => /\.(jpe?g|png|gif|webp|avif)$/i.test(new URL(url).pathname);

const linkType = (url: string) => (isVideo(url) ? "video" : isImage(url) ? "photo" : "article");

const ENTITIES: Record<string, string> = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " " };

function decode(text: string) {
  return text
    .replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (whole, dec, hex, name) => {
      if (name) return ENTITIES[name.toLowerCase()] ?? whole;
      const code = dec ? Number(dec) : parseInt(hex, 16);
      return code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    })
    .trim();
}

// The patterns stop at the next "<" so that a malformed page can't make them crawl and block the site.
function pageDetails(html: string, pageUrl: string): LinkDetails {
  const meta = new Map<string, string>();
  for (const [tag] of html.matchAll(/<meta\b[^<>]*>/gi)) {
    const attribute = (name: string) => {
      const match = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i"));
      return match?.[1] ?? match?.[2];
    };
    const key = (attribute("property") ?? attribute("name"))?.toLowerCase();
    const content = attribute("content");
    if (key && content && !meta.has(key)) meta.set(key, decode(content));
  }
  const image = meta.get("og:image");
  return {
    title: meta.get("og:title") || decode(html.match(/<title[^<>]*>([^<]*)<\/title>/i)?.[1] ?? ""),
    description: meta.get("og:description") || meta.get("description"),
    by: meta.get("author") || meta.get("article:author") || meta.get("og:site_name"),
    image: image && URL.canParse(image, pageUrl) ? new URL(image, pageUrl).href : undefined,
  };
}

async function fetchDetails(url: string): Promise<LinkDetails> {
  if (isImage(url)) return { image: url };
  if (isVideo(url)) {
    const site = hostOf(url) === "vimeo.com" ? "https://vimeo.com/api/oembed.json?" : "https://www.youtube.com/oembed?format=json&";
    const { body } = await publicFetch(`${site}url=${encodeURIComponent(url)}`, MB);
    const video = JSON.parse(body.toString());
    return { title: video.title, by: video.author_name, image: video.thumbnail_url };
  }
  const page = await publicFetch(url, 5 * MB);
  return pageDetails(page.body.toString(), page.url);
}

async function saveCover(payload: Payload, image: string) {
  const { body, type } = await publicFetch(image, 20 * MB);
  const file = { data: body, mimetype: type, name: `cover.${type.split("/")[1]}`, size: body.length };
  return (await payload.create({ collection: "media", data: {}, file })).id;
}

/**
 * Fills the blank fields of a link's entry from the page it points to. Runs
 * when the link is new or changed, and never stops the entry from saving.
 */
export const fillFromLink: CollectionBeforeValidateHook = async ({ data, originalDoc, req }) => {
  const url = data?.url;
  const oldUrl = originalDoc?.url;
  if (!url || url === oldUrl || !/^https?:/i.test(url) || !URL.canParse(url)) return data;

  const entry = { ...originalDoc, ...data };
  const filled: Record<string, unknown> = { ...data };
  const typeCameFromLink = oldUrl && URL.canParse(oldUrl) && entry.type === linkType(oldUrl);
  if (!entry.type || typeCameFromLink) filled.type = linkType(url);
  try {
    const details = await fetchDetails(url);
    for (const field of ["title", "by", "description"] as const) if (!entry[field]) filled[field] = details[field]?.slice(0, 500);
    if (!entry.cover && details.image) filled.cover = await saveCover(req.payload, details.image);
  } catch (error) {
    req.payload.logger.warn({ err: error }, `Couldn't get all the details of ${url}`);
  }
  return filled;
};
