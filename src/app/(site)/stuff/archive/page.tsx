import type { Metadata } from "next";
import { getArchive } from "@/lib/content";
import StuffShell from "../StuffShell";
import { stuffNav } from "../nav";
import ArchiveList, { type ArchiveListItem } from "./ArchiveList";

export const metadata: Metadata = {
  title: "jaredschulz / archive",
  description: "Videos, articles and photos Jared Schulz thinks are cool",
};

export default async function Page() {
  // Only send what the list needs to the browser, not every entry's full body.
  const entries: ArchiveListItem[] = (await getArchive()).map(({ slug, type, title, description, by, added, image }) => ({
    slug,
    type,
    title,
    description,
    by,
    added,
    image,
  }));

  return (
    <StuffShell nav={stuffNav(false)} metadata="stuff/archive">
      <ArchiveList entries={entries} />
    </StuffShell>
  );
}
