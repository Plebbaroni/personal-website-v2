"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import classes from "./Sidebar.module.css";

/**
 * A nav entry either scrolls to a section on the current page (`section`, an
 * element id) or navigates to another route (`href`). `disabled` shows it
 * greyed out with "soon".
 */
export type NavItem = { label: string; section?: string; href?: string; disabled?: boolean };

const HOME_SECTION = "home";

function Sidebar({ items }: { items: NavItem[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(HOME_SECTION);

  // Close on Escape.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Active section = the last one whose top has passed the middle of the viewport.
  useEffect(() => {
    const ids = items.filter((i) => i.section && !i.disabled).map((i) => i.section as string);
    const update = () => {
      let current = HOME_SECTION;
      const middle = window.innerHeight / 2;
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= middle) current = id;
      }
      if (window.scrollY < 10) current = HOME_SECTION;
      setActive(current);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [items]);

  const goTo = (item: NavItem) => {
    if (item.disabled) return;
    setOpen(false);
    if (item.href) {
      router.push(item.href);
    } else if (item.section === HOME_SECTION) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else if (item.section) {
      document.getElementById(item.section)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div className={classes.wrapper}>
      <div className={classes.column}>
        <motion.button
          type="button"
          className={classes.iconButton}
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="site-nav"
          aria-label={open ? "Close navigation" : "Open navigation"}
          animate={{ rotate: open ? -8 : 0 }}
          whileHover={{ rotate: open ? -8 : -4 }}
          transition={{ type: "spring", stiffness: 300, damping: 18 }}
        >
          <Image src="/icons/sitelogo.png" alt="" className={classes.icon} width={75} height={75} priority />
        </motion.button>

        <AnimatePresence>
          {open && (
            <motion.nav
              id="site-nav"
              className={classes.rail}
              aria-label="Site"
              initial="closed"
              animate="open"
              exit="closed"
            >
              {/* Thin line that draws down from the logo. */}
              <motion.span
                className={classes.railLine}
                variants={{ closed: { scaleY: 0 }, open: { scaleY: 1 } }}
                transition={{ duration: 0.25, ease: "easeOut" }}
              />
              <motion.ul
                className={classes.railList}
                variants={{
                  open: { transition: { staggerChildren: 0.06, delayChildren: 0.08 } },
                  closed: { transition: { staggerChildren: 0.03, staggerDirection: -1 } },
                }}
              >
                {items.map((item, i) => {
                  const isLast = i === items.length - 1;
                  // Section links highlight while scrolled into view; page links highlight on their own page.
                  const isActive = item.section ? active === item.section : !!item.href && item.href === pathname;
                  return (
                    <motion.li
                      key={item.label}
                      variants={{
                        closed: { opacity: 0, x: -6 },
                        open: { opacity: 1, x: 0 },
                      }}
                      transition={{ duration: 0.18, ease: "easeOut" }}
                    >
                      <button
                        type="button"
                        className={[
                          classes.railLink,
                          isActive ? classes.active : "",
                          item.disabled ? classes.disabled : "",
                        ].join(" ")}
                        onClick={() => goTo(item)}
                        aria-current={isActive ? (item.href ? "page" : "location") : undefined}
                        aria-disabled={item.disabled || undefined}
                        tabIndex={item.disabled ? -1 : 0}
                      >
                        <span className={classes.branch} aria-hidden="true">
                          {isLast ? "└" : "├"}
                        </span>
                        {item.label}
                        {item.disabled && <span className={classes.soon}> soon</span>}
                      </button>
                    </motion.li>
                  );
                })}
              </motion.ul>
            </motion.nav>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default Sidebar;
