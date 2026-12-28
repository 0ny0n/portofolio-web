"use client"; // Add this line at the top to mark it as a client component

import { Keyboard } from "@/components/keyboard";
import { motion } from "framer-motion";

export function About() {
  return (
    <section
      id="about"
      className="section"
    >
      <div className="section-inner">
        <div className="text-center mb-12">
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            viewport={{ once: true }}
            className="section-title"
          >
            About Me
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            viewport={{ once: true }}
            className="section-intro"
          >
            I&apos;m a final-year Computer Science student at Bina Nusantara
            University, in the Interactive Multimedia program. I&apos;m also an
            Application Developer Intern at PT Nutrifood Indonesia, where I work
            on internal company apps. I like work that mixes design and code, so
            I build websites, design interfaces and make games.
          </motion.p>
        </div>

        <Keyboard />
      </div>
    </section>
  );
}
