"use client";

import { motion } from "framer-motion";
import pageClasses from "../page.module.css";
import layout from "../MainPage/MainPage.module.css";
import hero from "../components/LandingPageContent/LandingPageContent.module.css";
import Sidebar, { type NavItem } from "../components/Sidebar/Sidebar";
import BeamBackground from "../components/BeamBackground/BeamBackground";

/** Page frame shared by everything under /stuff: fade-in, beams, nav rail and side metadata. */
export default function StuffShell({
  nav,
  metadata,
  children,
}: {
  nav: NavItem[];
  /** Middle part of the vertical side text, e.g. "stuff/archive". */
  metadata: string;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      className={pageClasses.wrapper}
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
    >
      <div className={layout.wrapper}>
        <BeamBackground />
        <Sidebar items={nav} />
        <aside className={hero.metadata}>
          personalwebsitev2 | {metadata} | -33.8688°S 151.2093°E | UTC+11
        </aside>
        <main className={layout.pageContent}>{children}</main>
      </div>
    </motion.div>
  );
}
