import { slugField, type Field } from "payload";

/** Today in Sydney, at midday UTC so it's the same date wherever it's displayed. */
const today = () => `${new Date().toLocaleDateString("en-CA", { timeZone: "Australia/Sydney" })}T12:00:00.000Z`;

/** "Tom & Jerry: The Movie" -> "tom-jerry-the-movie", cut to a length that's pleasant in a URL. */
const slugify = (text?: string | null) =>
  text
    ?.normalize("NFKD")
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .slice(0, 50)
    .replace(/^-|-$/g, "");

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
