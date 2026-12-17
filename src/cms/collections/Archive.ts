import type { CollectionConfig } from "payload";
import { publishedOrSignedIn } from "../access";
import { contentFields, fillSlug, linkField } from "../fields";
import { fillFromLink } from "../link-details";

export const ARCHIVE_TYPES = ["video", "article", "photo"] as const;

export const Archive: CollectionConfig = {
  slug: "archive",
  labels: { singular: "Archive entry", plural: "Archive" },
  admin: { useAsTitle: "title", defaultColumns: ["title", "type", "date", "_status"] },
  access: { read: publishedOrSignedIn },
  versions: { drafts: true },
  defaultSort: "-date",
  hooks: { beforeValidate: [fillFromLink, fillSlug] },
  fields: [
    linkField,
    ...contentFields,
    { name: "type", type: "select", required: true, options: [...ARCHIVE_TYPES], admin: { position: "sidebar" } },
    { name: "by", type: "text", admin: { position: "sidebar" } },
    { name: "cover", type: "upload", relationTo: "media", admin: { position: "sidebar" } },
  ],
};
