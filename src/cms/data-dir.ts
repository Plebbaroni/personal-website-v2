import path from "node:path";

/** Holds the database and the uploaded images: everything that needs backing up. */
export const dataDir = path.resolve(process.env.DATA_DIR || "data");
