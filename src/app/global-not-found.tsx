import NotFound from "next/dist/client/components/builtin/not-found";
import SiteLayout, { metadata } from "./(site)/layout";

export { metadata };

// With no layout above the route groups, Next would otherwise serve its 404 without the site's.
export default function GlobalNotFound() {
  return (
    <SiteLayout>
      <NotFound />
    </SiteLayout>
  );
}
