import React from 'react'
import classes from './MainPage.module.css'
import Sidebar, { type NavItem } from '../components/Sidebar/Sidebar'
import LandingPageContent from '../components/LandingPageContent/LandingPageContent'
import ExperienceTimeline from '../components/ExperienceTimeline/ExperienceTimeline'
import FeaturedProjects from '../components/FeaturedProjects/FeaturedProjects'
import Footer from '../components/Footer/Footer'
import BeamBackground from '../components/BeamBackground/BeamBackground'

const NAV_ITEMS: NavItem[] = [
  { label: 'home', section: 'home' },
  { label: 'experience', section: 'experience' },
  { label: 'projects', section: 'projects' },
  { label: 'personal', href: '/stuff' },
]

function MainPage() {
  return (
    <div className={classes.wrapper}>
      <BeamBackground/>
      <Sidebar items={NAV_ITEMS}/>
      <main className={classes.pageContent}>
        <section id="home" className={classes.heroSection}>
          <LandingPageContent />
        </section>
        <section id="experience" className={classes.experienceSection}>
          <div className={classes.sectionInner}>
            <p className={classes.sectionEyebrow}>experience</p>
            <ExperienceTimeline />
          </div>
        </section>
        <section id="projects" className={classes.projectsSection}>
          <div className={classes.sectionInner}>
            <p className={classes.sectionEyebrow}>featured projects</p>
            <FeaturedProjects />
          </div>
        </section>
        <Footer />
      </main>
    </div>
  )
}

export default MainPage