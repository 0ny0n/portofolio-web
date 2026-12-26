"use client"; // Add this line at the top to mark it as a client component

import { Card, CardContent } from "@/components/ui/card";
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
            I am a final-year Computer Science student at Bina Nusantara
            University and an Application Developer Intern at PT Nutrifood
            Indonesia. My studies focus on Interactive Multimedia, with strong
            interests in Web Development, Game Development, and UI/UX Design.
          </motion.p>
        </div>

        <div>
          <Card>
            <CardContent className="mx-auto w-full max-w-[66ch] px-6 py-6 sm:px-8">
              <motion.h3
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6 }}
                viewport={{ once: true }}
                className="text-2xl font-semibold text-foreground mb-4 text-center"
              >
                My Journey
              </motion.h3>
              <div className="space-y-4 text-muted-foreground">
                <p>
                  My journey in Computer Science began with a curiosity for how
                  interactive systems and digital platforms are built. Over
                  time, this curiosity developed into hands-on experience
                  through coursework, personal projects, and collaborative
                  assignments.
                </p>

                <p>
                  I have explored a wide range of topics, from designing
                  user-centered interfaces to developing interactive games and
                  web applications, with a particular interest in bridging
                  creativity and technical problem-solving. Each project has
                  strengthened my ability to write clean, maintainable code
                  while also considering usability and aesthetics.
                </p>

                <p>
                  Looking ahead, I aim to continue expanding my expertise in
                  UI/UX design, web technologies, and game creation, with the
                  goal of contributing to impactful projects that combine
                  innovation, functionality, and user delight.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        <Keyboard />
      </div>
    </section>
  );
}
