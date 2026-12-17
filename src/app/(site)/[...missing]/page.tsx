import { notFound } from "next/navigation";

// With no layout above the route groups, unmatched URLs would otherwise get Next's bare 404 page.
export default function Page() {
  notFound();
}
