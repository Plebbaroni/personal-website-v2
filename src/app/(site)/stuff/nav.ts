import type { NavItem } from "../components/Sidebar/Sidebar";

/**
 * Tabs for the personal side of the site. Flip `disabled` off and add an
 * `href` (e.g. "/stuff/blog") as each section gets built.
 *
 * On /stuff itself "home" scrolls to the top; everywhere else it links back to /stuff.
 */
export function stuffNav(onStuffHome: boolean): NavItem[] {
  return [
    onStuffHome ? { label: "home", section: "home" } : { label: "home", href: "/stuff" },
    { label: "archive", href: "/stuff/archive" },
    { label: "blog", disabled: true },
    { label: "photos", disabled: true },
    { label: "reading", disabled: true },
    { label: "now", disabled: true },
    { label: "professional", href: "/" },
  ];
}
