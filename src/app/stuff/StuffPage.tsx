"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import pageClasses from "../page.module.css";
import layout from "../MainPage/MainPage.module.css";
import hero from "../components/LandingPageContent/LandingPageContent.module.css";
import Sidebar, { type NavItem } from "../components/Sidebar/Sidebar";
import BeamBackground from "../components/BeamBackground/BeamBackground";

// Tabs for the personal side of the site. Flip `disabled` off and add an
// `href` (e.g. "/stuff/blog") as each section gets built.
const NAV_ITEMS: NavItem[] = [
  { label: "home", section: "home" },
  { label: "blog", disabled: true },
  { label: "photos", disabled: true },
  { label: "reading", disabled: true },
  { label: "now", disabled: true },
  { label: "professional", href: "/" },
];

export default function StuffPage() {
  return (
    <motion.div
      className={pageClasses.wrapper}
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
    >
      <div className={layout.wrapper}>
        <BeamBackground />
        <Sidebar items={NAV_ITEMS} />
        <main className={layout.pageContent}>
          <section id="home" className={layout.heroSection}>
            <div className={hero.wrapper}>
              <aside className={hero.metadata}>
                personalwebsitev2 | stuff | -33.8688°S 151.2093°E | UTC+11
              </aside>
              <p className={hero.sectionEyebrow}>stuff</p>
              <div className={hero.divider} />
              <div className={hero.introtext}>
                <p className={hero.introline}>Hi. This is Jared Schulz&#39;s place for random stuff.</p>
                <p className={hero.introline}>
                  You can view the random stuff he&#39;s compiled by clicking the icon on the top left,
                  or head back to the professional page below:
                </p>
              </div>
              <div className={hero.links}>
                <Link href="/">
                  <p>[professional page]</p>
                </Link>
              </div>
              <div className={hero.divider} />
              <div className={hero.thankswrapper}>
                <p className={hero.thanks}>thanks for dropping by :D</p>
              </div>
            </div>
          </section>
          {/* Latest posts will go here. */}
        </main>
      </div>
    </motion.div>
  );
}
