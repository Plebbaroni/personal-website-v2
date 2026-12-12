import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { marked } from "marked";
import { z } from "zod";

/*
 * Archive entries live in content/archive/*.md: YAML frontmatter for the
 * fields below, then an optional markdown body for your own write-up.
 * Files starting with "_" (like _template.md) are ignored.
 *
 * Every file is validated at build time, so a typo fails the build with the
 * file name instead of shipping a broken entry.
 */

const ARCHIVE_DIR = path.join(process.cwd(), "content", "archive");

export const ARCHIVE_TYPES = ["video", "article", "photo"] as const;
export type ArchiveType = (typeof ARCHIVE_TYPES)[number];

const frontmatterSchema = z.object({
  type: z.enum(ARCHIVE_TYPES),
  title: z.string().min(1),
  /** One or two sentences shown in the list and at the top of the entry. */
  description: z.string().min(1),
  /** The original thing. */
  url: z.string().url(),
  by: z.string().optional(),
  // YAML turns unquoted 2026-12-12 into a Date; accept either form.
  added: z.union([z.date(), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]).transform((d) =>
    typeof d === "string" ? d : d.toISOString().slice(0, 10)
  ),
  /** Thumbnail / hero image: a path in /public (e.g. "/archive/foo.jpg") or a full URL. */
  image: z.string().optional(),
  tags: z.array(z.string()).default([]),
});

export type ArchiveEntry = z.infer<typeof frontmatterSchema> & {
  slug: string;
  /** Rendered HTML of the markdown body ("" if there isn't one). */
  html: string;
  /** YouTube/Vimeo embed URL for video entries, if the link is one. */
  embed?: string;
};

function videoEmbed(url: string): string | undefined {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\.|^m\./, "");
    if (host === "youtube.com" && u.searchParams.get("v")) {
      return `https://www.youtube-nocookie.com/embed/${u.searchParams.get("v")}`;
    }
    if (host === "youtu.be") return `https://www.youtube-nocookie.com/embed${u.pathname}`;
    if (host === "vimeo.com" && /^\/\d+/.test(u.pathname)) {
      return `https://player.vimeo.com/video${u.pathname.match(/^\/\d+/)![0]}`;
    }
  } catch {
    /* not a URL we can embed */
  }
  return undefined;
}

let cache: ArchiveEntry[] | undefined;

/** All entries, newest first. */
export function getArchive(): ArchiveEntry[] {
  if (cache && process.env.NODE_ENV === "production") return cache;
  if (!fs.existsSync(ARCHIVE_DIR)) return [];

  const entries = fs
    .readdirSync(ARCHIVE_DIR)
    .filter((f) => f.endsWith(".md") && !f.startsWith("_"))
    .map((file) => {
      const raw = fs.readFileSync(path.join(ARCHIVE_DIR, file), "utf8");
      const { data, content } = matter(raw);
      const parsed = frontmatterSchema.safeParse(data);
      if (!parsed.success) {
        const issues = parsed.error.issues.map((i) => `  - ${i.path.join(".") || "(root)"}: ${i.message}`).join("\n");
        throw new Error(`Invalid archive entry content/archive/${file}:\n${issues}`);
      }
      const fm = parsed.data;
      return {
        ...fm,
        slug: file.replace(/\.md$/, ""),
        html: content.trim() ? (marked.parse(content, { async: false }) as string) : "",
        embed: fm.type === "video" ? videoEmbed(fm.url) : undefined,
      };
    })
    .sort((a, b) => b.added.localeCompare(a.added) || a.slug.localeCompare(b.slug));

  cache = entries;
  return entries;
}

export function getArchiveEntry(slug: string): ArchiveEntry | undefined {
  return getArchive().find((e) => e.slug === slug);
}
