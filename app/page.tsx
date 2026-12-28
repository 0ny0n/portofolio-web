import type { Metadata } from "next";
import { Header } from "@/components/header";
import { Hero } from "@/components/hero";
import { About } from "@/components/about";
import { Skills } from "@/components/skills";
import { Projects } from "@/components/projects";
import { TestProjects } from "@/components/testproj";
import { Experience } from "@/components/experience";
import { Education } from "@/components/education";
import { Contact } from "@/components/contact";
import { Footer } from "@/components/footer";
import { RainPuddle } from "@/components/rainPuddle";
import { ScrollProvider } from "@/components/scrollProvider";

const SITE = "https://onyons.vercel.app/";
export const metadata: Metadata = { alternates: { canonical: SITE } };

/** Who this page is about, for search engines. Only facts from the page itself. */
const PROFILE = {
  "@context": "https://schema.org",
  "@type": "ProfilePage",
  url: SITE,
  mainEntity: {
    "@type": "Person",
    name: "Owen Siau",
    url: SITE,
    jobTitle: "Application Developer Intern",
    worksFor: { "@type": "Organization", name: "PT Nutrifood Indonesia" },
    affiliation: {
      "@type": "CollegeOrUniversity",
      name: "Bina Nusantara University",
    },
    sameAs: [
      "https://github.com/0ny0n",
      "https://www.linkedin.com/in/owen-siau-2a4464289/",
    ],
  },
};

export default function Home() {
  return (
    <ScrollProvider>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(PROFILE) }}
      />
      <div className="min-h-screen">
        <Header />
        <main>
          <Hero />
          <About />
          <Skills />
          <Projects />
          {/* <TestProjects /> */}
          <Experience />
          <Education />
          <Contact />
        </main>
        <RainPuddle reflects="contact">
          <Footer />
        </RainPuddle>
      </div>
    </ScrollProvider>
  );
}
