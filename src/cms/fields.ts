import { slugField, type CollectionBeforeValidateHook, type Field } from "payload";

/** Today in Sydney, at midday UTC so it's the same date wherever it's displayed. */
const today = () => `${new Date().toLocaleDateString("en-CA", { timeZone: "Australia/Sydney" })}T12:00:00.000Z`;

/** "Tom & Jerry: The Movie" -> "tom-jerry-the-movie" */
const slugify = (text?: string | null) =>
  text
    ?.slice(0, 200) // normalize() is very slow on long runs of accents
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .replace(/^-|-$/g, "");

/**
 * Gives a post a slug that isn't taken, from the one typed in or else its
 * title, so posts can share a title and be duplicated. Titles with nothing to
 * make a slug from, such as Japanese ones, get the date. An existing slug only
 * changes when it's edited, so published addresses stay put.
 */
export const fillSlug: CollectionBeforeValidateHook = async ({ data, originalDoc, collection, operation, req }) => {
  const existing = operation === "update" ? originalDoc : undefined;
  const regenerate = existing && data?.generateSlug;
  const unedited = data?.slug === undefined || data.slug === existing?.slug;
  if (existing?.slug && unedited && !regenerate) return data;

  const post = { ...existing, ...data };
  const source = (!regenerate && data?.slug) || post.title;
  if (!source) return data;

  const base = slugify(source)?.slice(0, 50).replace(/-$/, "") || (post.date || today()).slice(0, 10);
  const taken = async (slug: string) => {
    const where = { slug: { equals: slug }, ...(existing && { id: { not_equals: existing.id } }) };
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
