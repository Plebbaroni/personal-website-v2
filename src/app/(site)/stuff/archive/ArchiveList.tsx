"use client";

import { useState } from "react";
import Link from "next/link";
import layout from "../../MainPage/MainPage.module.css";
import { shortDate } from "@/lib/dates";
import type { ArchiveType } from "@/lib/content";
import classes from "./Archive.module.css";

export type ArchiveListItem = {
  slug: string;
  type: ArchiveType;
  title: string;
  description: string;
  by?: string | null;
  added: string;
  image?: string;
};

const FILTERS: { label: string; type: ArchiveType | "all" }[] = [
  { label: "all", type: "all" },
  { label: "videos", type: "video" },
  { label: "articles", type: "article" },
  { label: "photos", type: "photo" },
];

export default function ArchiveList({ entries }: { entries: ArchiveListItem[] }) {
  const [filter, setFilter] = useState<ArchiveType | "all">("all");

  const shown = filter === "all" ? entries : entries.filter((e) => e.type === filter);
  const count = (t: ArchiveType | "all") => (t === "all" ? entries.length : entries.filter((e) => e.type === t).length);

  return (
    <section className={classes.section}>
      <div className={layout.sectionInner}>
        <p className={layout.sectionEyebrow}>archive</p>
        <p className={classes.intro}>A pile of videos, articles and photos I think are cool.</p>

        <div className={classes.filters} role="group" aria-label="Filter by type">
          {FILTERS.map((f, i) => (
            <span key={f.type} className={classes.filterItem}>
              {i > 0 && <span className={classes.filterDivider}>|</span>}
              <button
                type="button"
                className={`${classes.filter} ${filter === f.type ? classes.filterActive : ""}`}
                onClick={() => setFilter(f.type)}
                aria-pressed={filter === f.type}
              >
                [{f.label}]<span className={classes.count}>{count(f.type)}</span>
              </button>
            </span>
          ))}
        </div>

        <div className={classes.rule} />

        {shown.length === 0 ? (
          <p className={classes.empty}>nothing here yet.</p>
        ) : (
          <ul className={classes.list}>
            {shown.map((entry) => (
              <li key={entry.slug} className={classes.entry}>
                <span className={classes.date}>{shortDate(entry.added)}</span>
                <span className={classes.type}>{entry.type}</span>
                <div className={classes.body}>
                  <Link href={`/stuff/archive/${entry.slug}`} className={classes.title}>
                    {entry.title}
                  </Link>
                  <p className={classes.meta}>
                    {entry.description}
                    {entry.by && <span className={classes.by}> — {entry.by}</span>}
                  </p>
                  {entry.type === "photo" && entry.image && (
                    <Link href={`/stuff/archive/${entry.slug}`} tabIndex={-1} aria-hidden="true">
                      {/* eslint-disable-next-line @next/next/no-img-element -- entries may use remote images */}
                      <img src={entry.image} alt="" className={classes.thumb} loading="lazy" />
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
