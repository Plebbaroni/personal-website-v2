import { slugField, type CollectionBeforeValidateHook, type Field } from "payload";

/** Today in Sydney, at midday UTC so it's the same date wherever it's displayed. */
const today = () => `${new Date().toLocaleDateString("en-CA", { timeZone: "Australia/Sydney" })}T12:00:00.000Z`;

/** "Tom & Jerry: The Movie" -> "tom-jerry-the-movie" */
const slugify = (text?: string | null) =>
  text
    ?.normalize("NFKD")
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .replace(/^-|-$/g, "");

/**
 * Gives a post without a slug one that isn't taken, so two posts can share a
 * title. Titles with nothing to make a slug from, such as Japanese ones, get the date.
 */
export const fillSlug: CollectionBeforeValidateHook = async ({ data, originalDoc, collection, operation, req }) => {
  const post = { ...originalDoc, ...data };
  if (!post.title || (post.slug && !(operation === "update" && data?.generateSlug))) return data;

  const base = slugify(post.title)?.slice(0, 50).replace(/-$/, "") || (post.date || today()).slice(0, 10);
  const taken = async (slug: string) => {
    const where = { slug: { equals: slug }, ...(originalDoc?.id && { id: { not_equals: originalDoc.id } }) };
    return (await req.payload.count({ collection: collection.slug, where })).totalDocs > 0;
  };
  let slug = base;
  for (let n = 2; await taken(slug); n++) slug = `${base}-${n}`;
  return { ...data, slug, generateSlug: false };
};

/** Fields every kind of post on the personal side has. */
export const contentFields: Field[] = [
  { name: "title", type: "text", required: true },
  {
    name: "description",
    type: "textarea",
    required: true,
    admin: { description: "One or two sentences, shown in the list and at the top of the page." },
  },
  { name: "body", type: "richText" },
  {
    name: "date",
    type: "date",
    required: true,
    index: true,
    defaultValue: today,
    admin: { position: "sidebar", date: { pickerAppearance: "dayOnly" } },
  },
  { name: "tags", type: "text", hasMany: true, admin: { position: "sidebar" } },
  slugField({ slugify: ({ valueToSlugify }) => slugify(valueToSlugify) }),
];

export const linkField: Field = {
  name: "url",
  label: "Link",
  type: "text",
  required: true,
  // These become links on the public site, so "javascript:" and friends must not get through.
  validate: (value: unknown) =>
    (typeof value === "string" && /^https?:\/\//i.test(value) && URL.canParse(value)) || "Enter a full http(s) link.",
};
