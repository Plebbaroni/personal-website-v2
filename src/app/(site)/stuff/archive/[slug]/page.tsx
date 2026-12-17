import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RichText } from "@payloadcms/richtext-lexical/react";
import { getArchiveEntry } from "@/lib/content";
import { shortDate } from "@/lib/dates";
import layout from "../../../MainPage/MainPage.module.css";
import StuffShell from "../../StuffShell";
import { stuffNav } from "../../nav";
import classes from "./Entry.module.css";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const entry = await getArchiveEntry((await params).slug);
  if (!entry) return {};
  return { title: `${entry.title} / archive`, description: entry.description };
}

export default async function Page({ params }: Props) {
  const entry = await getArchiveEntry((await params).slug);
  if (!entry) notFound();

  return (
    <StuffShell nav={stuffNav(false)} metadata="stuff/archive">
      <article className={classes.section}>
        <div className={layout.sectionInner}>
          <p className={layout.sectionEyebrow}>
            <Link href="/stuff/archive" className={classes.back}>
              archive
            </Link>{" "}
            / {entry.type}
          </p>

          <h1 className={classes.title}>{entry.title}</h1>
          <p className={classes.meta}>
            {entry.by && <>by {entry.by} | </>}
            added {shortDate(entry.added)} |{" "}
            <a href={entry.url} target="_blank" rel="noopener noreferrer" className={classes.original}>
              [original ↗]
            </a>
          </p>

          <p className={classes.description}>{entry.description}</p>

          {entry.embed ? (
            <div className={classes.embed}>
              <iframe
                src={entry.embed}
                title={entry.title}
                loading="lazy"
                allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowFullScreen
              />
            </div>
          ) : (
            entry.image && (
              <a href={entry.url} target="_blank" rel="noopener noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element -- entries may use remote images */}
                <img src={entry.image} alt={entry.title} className={classes.image} />
              </a>
            )
          )}

          {entry.body && <RichText data={entry.body} className={classes.prose} />}

          {entry.tags.length > 0 && <p className={classes.tags}>{entry.tags.map((t) => `#${t}`).join("  ")}</p>}

          <div className={classes.rule} />
          <Link href="/stuff/archive" className={classes.back}>
            ← all archive
          </Link>
        </div>
      </article>
    </StuffShell>
  );
}
