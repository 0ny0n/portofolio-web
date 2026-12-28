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

export default function Home() {
  return (
    <ScrollProvider>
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
