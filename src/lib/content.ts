import { cache } from "react";
import { connection } from "next/server";
import config from "@payload-config";
import { getPayload } from "payload";
import type { Archive } from "@/payload-types";

/*
 * The only place pages read content from. Every query must pass
 * `overrideAccess: false`: without it Payload skips the access rules and
 * returns drafts.
 */

export type ArchiveType = Archive["type"];

export type ArchiveEntry = Pick<Archive, "slug" | "type" | "title" | "description" | "url" | "by" | "body"> & {
  added: string;
  image?: string;
  tags: string[];
  /** YouTube/Vimeo embed URL for video entries, if the link is one. */
  embed?: string;
};

function videoEmbed(url: string): string | undefined {
  const u = new URL(url);
  const host = u.hostname.replace(/^www\.|^m\./, "");
  if (host === "youtube.com" && u.searchParams.get("v")) {
    return `https://www.youtube-nocookie.com/embed/${u.searchParams.get("v")}`;
  }
  if (host === "youtu.be") return `https://www.youtube-nocookie.com/embed${u.pathname}`;
  if (host === "vimeo.com" && /^\/\d+/.test(u.pathname)) {
    return `https://player.vimeo.com/video${u.pathname.match(/^\/\d+/)![0]}`;
  }
  return undefined;
}

function toEntry({ slug, type, title, description, url, by, body, date, cover, tags }: Archive): ArchiveEntry {
  return {
    slug,
    type,
    title,
    description,
    url,
    by,
    body,
    added: date,
    image: (typeof cover === "object" && cover?.url) || undefined,
    tags: tags ?? [],
    embed: type === "video" ? videoEmbed(url) : undefined,
  };
}

/** Waiting for a request keeps pages from being prerendered, so publishing shows up straight away. */
async function cms() {
  await connection();
  return getPayload({ config });
}

/** All published entries, newest first. */
export async function getArchive(): Promise<ArchiveEntry[]> {
  const { docs } = await (await cms()).find({
    collection: "archive",
    overrideAccess: false,
    pagination: false,
    sort: ["-date", "-createdAt"],
  });
  return docs.map(toEntry);
}

export const getArchiveEntry = cache(async (slug: string): Promise<ArchiveEntry | undefined> => {
  const { docs } = await (await cms()).find({
    collection: "archive",
    overrideAccess: false,
    limit: 1,
    where: { slug: { equals: slug } },
  });
  return docs[0] && toEntry(docs[0]);
});
