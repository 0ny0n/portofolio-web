"use client";

import { motion } from "framer-motion";
import { SkillBoard, type PLACES } from "@/components/skillBoard";
import { Icon } from "@/lib/skillIcons";

type Entry = {
  name: string;
  icon: string;
  color?: string;
  type?: "svg";
  invert?: boolean;
  used: (keyof typeof PLACES)[];
};

export function Skills() {
  const technologies: Entry[] = [
    {
      name: "C",
      icon: "mdi:alpha-c-circle",
      color: "#A8B9CC",
      used: ["courses"],
    },
    {
      name: "Python",
      icon: "mdi:language-python",
      color: "#3776AB",
      used: ["courses"],
    },
    {
      name: "HTML",
      icon: "mdi:language-html5",
      color: "#E34F26",
      used: ["courses"],
    },
    {
      name: "CSS",
      icon: "mdi:language-css3",
      color: "#1572B6",
      used: ["courses"],
    },
    {
      name: "JavaScript",
      icon: "mdi:language-javascript",
      color: "#F7DF1E",
      used: ["barbershop", "dishcovery", "courses"],
    },
    {
      name: "React",
      icon: "mdi:react",
      color: "#61DAFB",
      used: ["barbershop", "dishcovery", "site"],
    },
    {
      name: "TypeScript",
      icon: "mdi:language-typescript",
      color: "#3178C6",
      used: ["workspace", "dishcovery", "site"],
    },
    {
      name: "Java",
      icon: "mdi:language-java",
      color: "#009DCC",
      used: ["courses"],
    },
    {
      name: "Node.js",
      icon: "mdi:nodejs",
      color: "#339933",
      used: ["barbershop", "site"],
    },
    {
      name: "Next.js",
      icon: "simple-icons:nextdotjs",
      color: "#FFFFFF",
      used: ["workspace", "site"],
    },
    {
      name: "Tailwind CSS",
      icon: "mdi:tailwind",
      color: "#06B6D4",
      used: ["workspace", "site"],
    },
    {
      name: "Vite",
      icon: "simple-icons:vite",
      color: "#646CFF",
      used: ["barbershop"],
    },
    {
      name: "Ruby on Rails",
      icon: "mdi:language-ruby-on-rails",
      color: "#D30001",
      used: ["internship"],
    },
    { name: "SQL", icon: "mdi:database", color: "#A8B9CC", used: ["courses"] },
  ];

  const tools: Entry[] = [
    {
      name: "Figma",
      icon: "/figma-logo.svg",
      type: "svg",
      used: ["pharmaplan"],
    },
    {
      name: "Visual Studio Code",
      icon: "logos:visual-studio-code",
      used: ["internship", "courses", "site"],
    },
    {
      name: "Axure RP 9",
      icon: "/axure-rp9.svg",
      type: "svg",
      used: ["barbershop", "courses"],
    },
    {
      name: "GameMaker",
      icon: "/gamemaker-logo.svg",
      type: "svg",
      invert: true,
      used: ["awakened", "courses"],
    },
    {
      name: "Cursor AI",
      icon: "/cursor-ai.svg",
      type: "svg",
      invert: true,
      used: ["dishcovery"],
    },
    { name: "Git", icon: "logos:git-icon", used: ["internship", "courses"] },
    { name: "Docker", icon: "logos:docker-icon", used: ["internship"] },
    { name: "GitLab CI/CD", icon: "logos:gitlab-icon", used: ["internship"] },
    { name: "Linux", icon: "logos:linux-tux", used: ["internship"] },
    { name: "Claude Code", icon: "logos:claude-icon", used: ["site"] },
    { name: "Unity (beginner)", icon: "mdi:unity", color: "#FFFFFF", used: [] },
    {
      name: "Roblox Studio (beginner)",
      icon: "simple-icons:robloxstudio",
      color: "#00A2FF",
      used: ["gacha"],
    },
  ];

  const createInfiniteArray = (arr: any[], multiplier = 8) => {
    return Array(multiplier).fill(arr).flat();
  };

  return (
    <section id="skills" className="section">
      <div className="section-inner">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          viewport={{ once: true }}
          className="text-center mb-12"
        >
          <h2 className="section-title">Skills & Technologies</h2>
          <p className="section-intro">
            Languages and tools I've used in my internship, courses and
            projects.
          </p>
        </motion.div>

        <div className="mb-10 space-y-6">
          <SkillBoard
            title="Technologies"
            skills={technologies.map(({ name, icon, color, used }) => ({
              name,
              used,
              sign: <Icon icon={icon} className="size-6" style={{ color }} />,
            }))}
          />
          <SkillBoard
            title="Tools"
            skills={tools.map(
              ({ name, icon, color, type, invert, used }, index) => ({
                name,
                used,
                sign:
                  type === "svg" ? (
                    <img
                      src={icon}
                      alt=""
                      className={`size-6 object-contain ${invert ? "invert" : ""}`}
                    />
                  ) : (
                    <Icon
                      // Keeps ids inside the logo the same on the server and in the browser.
                      id={`tool-icon-${index}`}
                      icon={icon}
                      className="size-6"
                      style={{ color }}
                    />
                  ),
              }),
            )}
          />
        </div>

        {/* Infinite Scrolling Row */}
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          transition={{ duration: 1 }}
          viewport={{ once: true }}
          className="space-y-6"
        >
          {/* The keys above already name all of these once. */}
          <div aria-hidden="true" className="scrolling-tech-container">
            <div className="scroll-left-seamless">
              {createInfiniteArray(technologies, 6).map((tech, index) => (
                <div
                  key={index}
                  className="flex items-center gap-2 px-3 py-1
                            border border-border rounded-md
                            mx-1"
                >
                  <Icon
                    icon={tech.icon}
                    className="w-5 h-5 shrink-0"
                    style={{ color: tech.color }}
                  />
                  <span className="whitespace-nowrap">{tech.name}</span>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
