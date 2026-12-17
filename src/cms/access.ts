import type { Access } from "payload";

/** Signed in: everything. Anyone else: published items only. */
export const publishedOrSignedIn: Access = ({ req }) => (req.user ? true : { _status: { equals: "published" } });
