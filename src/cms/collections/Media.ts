import { randomUUID } from "node:crypto";
import path from "node:path";
import type { CollectionConfig } from "payload";
import { dataDir } from "../data-dir";

export const Media: CollectionConfig = {
  slug: "media",
  labels: { singular: "Image", plural: "Images" },
  access: {
    // Anyone can open an image they have the address of, and pages can show them. Only you can list them.
    read: ({ req, isReadingStaticFile }) => Boolean(req.user || isReadingStaticFile || req.payloadAPI === "local"),
  },
  upload: {
    staticDir: path.join(dataDir, "media"),
    mimeTypes: ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"],
    // Re-encoding also drops metadata, such as the GPS position in phone photos.
    formatOptions: { format: "webp", options: { quality: 85 } },
    resizeOptions: { width: 1600, withoutEnlargement: true },
    pasteURL: false,
  },
  hooks: {
    beforeOperation: [
      // Image URLs are public even while the post using them is a draft, so make them unguessable.
      ({ args, req }) => {
        if (req.file) req.file.name = `${randomUUID()}${path.extname(req.file.name)}`;
        return args;
      },
    ],
  },
  fields: [{ name: "alt", type: "text", label: "Alt text" }],
};
