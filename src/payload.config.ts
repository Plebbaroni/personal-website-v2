import path from "node:path";
import { fileURLToPath } from "node:url";
import { sqliteAdapter } from "@payloadcms/db-sqlite";
import { lexicalEditor, LinkFeature } from "@payloadcms/richtext-lexical";
import { buildConfig } from "payload";
import sharp from "sharp";
import { Archive } from "./cms/collections/Archive";
import { Media } from "./cms/collections/Media";
import { Users } from "./cms/collections/Users";
import { dataDir } from "./cms/data-dir";
import { migrations } from "./migrations";

const dirname = path.dirname(fileURLToPath(import.meta.url));

export default buildConfig({
  secret: process.env.PAYLOAD_SECRET || "",
  collections: [Archive, Media, Users],
  admin: { user: Users.slug, importMap: { baseDir: dirname } },
  editor: lexicalEditor({
    // The public pages can't render relationships or links between entries, so don't offer them.
    features: ({ defaultFeatures }) => [
      ...defaultFeatures.filter(({ key }) => key !== "relationship" && key !== "link"),
      LinkFeature({ enabledCollections: [] }),
    ],
  }),
  sharp,
  db: sqliteAdapter({
    client: { url: `file:${path.join(dataDir, "site.db")}` },
    wal: true,
    busyTimeout: 5000,
    // Dev uses the same migrations as production, so a forgotten one shows up before it ships.
    push: false,
    prodMigrations: migrations,
  }),
  graphQL: { disable: true },
  telemetry: false,
  typescript: { outputFile: path.join(dirname, "payload-types.ts") },
});
