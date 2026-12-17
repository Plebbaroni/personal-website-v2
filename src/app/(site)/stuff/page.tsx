import type { Metadata } from "next";
import Link from "next/link";
import layout from "../MainPage/MainPage.module.css";
import hero from "../components/LandingPageContent/LandingPageContent.module.css";
import StuffShell from "./StuffShell";
import { stuffNav } from "./nav";

export const metadata: Metadata = {
  title: "jaredschulz / stuff",
  description: "Jared Schulz's place for random stuff",
};

export default function Page() {
  return (
    <StuffShell nav={stuffNav(true)} metadata="stuff">
      <section id="home" className={layout.heroSection}>
        <div className={hero.wrapper}>
          <p className={hero.sectionEyebrow}>stuff</p>
          <div className={hero.divider} />
          <div className={hero.introtext}>
            <p className={hero.introline}>Hi. This is Jared Schulz&#39;s place for random stuff.</p>
            <p className={hero.introline}>
              You can view the random stuff he&#39;s compiled by clicking the icon on the top left, or head back
              to the professional page below:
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
    </StuffShell>
  );
}
