"use client";

import { motion } from "framer-motion";
import { Fragment, useState, type ReactNode } from "react";
import { useScrollToSection } from "@/components/scrollProvider";
import type { SectionId } from "@/lib/sections";

type Place = { name: string; section?: SectionId };

/** Only what the rest of the page and my CV already say. */
export const PLACES = {
  internship: { name: "my internship", section: "experience" },
  barbershop: { name: "Kings Barbershop", section: "projects" },
  dishcovery: { name: "Dishcovery", section: "projects" },
  workspace: { name: "Workspace Rental", section: "projects" },
  pharmaplan: { name: "PharmaPlan", section: "projects" },
  awakened: { name: "Awakened Things", section: "projects" },
  gacha: { name: "Gacha Heist", section: "projects" },
  courses: { name: "my courses", section: "education" },
  site: { name: "this website" },
} satisfies Record<string, Place>;

export type Skill = {
  name: string;
  sign: ReactNode;
  used: (keyof typeof PLACES)[];
};

/** The sound comes later, so it doesn't slow down the first visit. */
const play = async (name: string, isDown: boolean) => {
  const { thock } = await import("@/lib/keyboard/thock");
  thock(`Key${name[0].toUpperCase()}`, isDown);
};

type Props = { title: string; skills: Skill[] };

/** Skills as the keys of a small keyboard. Pressing one shows where I used it. */
export function SkillBoard({ title, skills }: Props) {
  const scrollToSection = useScrollToSection();
  const [pressed, setPressed] = useState<Skill>();

  return (
    <div data-small-changes>
      <h3 id={`skills-${title}`} className="mb-4 text-center font-semibold">
        {title}
      </h3>
      <div className="skill-case">
        <div
          role="group"
          aria-labelledby={`skills-${title}`}
          className="skill-plate"
        >
          {skills.map((skill, index) => (
            <motion.div
              key={skill.name}
              initial={{ opacity: 0, y: -14 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: index * 0.035 }}
              viewport={{ once: true }}
              className="grow"
            >
              <button
                type="button"
                aria-pressed={pressed === skill}
                className="skill-key"
                onPointerDown={() => play(skill.name, true)}
                onPointerUp={() => play(skill.name, false)}
                onKeyDown={({ key, repeat }) => {
                  if (!repeat && (key === "Enter" || key === " "))
                    play(skill.name, true);
                }}
                onClick={() =>
                  setPressed(pressed === skill ? undefined : skill)
                }
              >
                <span className="skill-key-top">
                  {skill.sign}
                  {skill.name}
                </span>
              </button>
            </motion.div>
          ))}
        </div>
      </div>
      <p
        aria-live="polite"
        className="mx-auto mt-4 flex min-h-14 max-w-[60ch] items-start justify-center text-center text-balance text-muted-foreground"
      >
        <span>
          {!pressed && "Press a key to see where I used it."}
          {pressed && !pressed.used.length && (
            <>
              <span className="text-foreground">{pressed.name}</span> isn&apos;t
              in a project on this page. Ask me about it!
            </>
          )}
          {pressed && !!pressed.used.length && (
            <>
              I used <span className="text-foreground">{pressed.name}</span> in{" "}
              {pressed.used.map((id, index) => {
                const { name, section }: Place = PLACES[id];
                const after = pressed.used.length - 1 - index;
                return (
                  <Fragment key={id}>
                    {/* A comma never starts a line. */}
                    <span className="whitespace-nowrap">
                      {section ? (
                        <button
                          type="button"
                          className="cursor-pointer text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-primary"
                          onClick={() =>
                            scrollToSection(section, `project-${id}`)
                          }
                        >
                          {name}
                        </button>
                      ) : (
                        name
                      )}
                      {after > 1 && ","}
                      {!after && "."}
                    </span>
                    {after > 0 && " "}
                    {after === 1 && "and "}
                  </Fragment>
                );
              })}
            </>
          )}
        </span>
      </p>
    </div>
  );
}
