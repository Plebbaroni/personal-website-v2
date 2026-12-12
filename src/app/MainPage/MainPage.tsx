import React from 'react'
import classes from './MainPage.module.css'
import Sidebar, { type NavItem } from '@/app/components/Sidebar/Sidebar'
import LandingPageContent from '@/app/components/LandingPageContent/LandingPageContent'
import ExperienceTimeline from '@/app/components/ExperienceTimeline/ExperienceTimeline'
import FeaturedProjects from '@/app/components/FeaturedProjects/FeaturedProjects'
import Footer from '@/app/components/Footer/Footer'
import BeamBackground from '@/app/components/BeamBackground/BeamBackground'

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