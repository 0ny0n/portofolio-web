"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ExternalLink, Github } from "lucide-react";
import type { PointerEvent } from "react";
import { CapsulePull } from "@/components/capsulePull";
import { ProjectPicture } from "@/components/projectPicture";

/** The card leans towards the mouse, and a soft light follows it. */
function lean(event: PointerEvent<HTMLElement>) {
  if (event.pointerType !== "mouse") return;
  const card = event.currentTarget;
  const { left, top, width, height } = card.getBoundingClientRect();
  card.style.setProperty("--at-x", `${(event.clientX - left) / width}`);
  card.style.setProperty("--at-y", `${(event.clientY - top) / height}`);
}

export function Projects() {
  const projects = [
    {
      id: "pharmaplan",
      title: "PharmaPlan",
      description:
        "UI/UX Designer, 2024. I designed the interface in Figma for a full-stack pharmacy web app, which a team built in React and Vite.",
      image: "/pharmaplan-project.webp",
      shots: [
        {
          image: "/pharmaplan-home.webp",
          caption: "The home page.",
        },
        {
          image: "/pharmaplan-planner.webp",
          caption: "A planner for when to take your medicine.",
        },
      ],
      technologies: ["React", "Figma", "Sass CSS", "Vite", "Typescript"],
      liveUrl: "https://pharmaplan.vercel.app/",
      githubUrl: "https://github.com/Bas77/PharmaPlan",
    },
    {
      id: "awakened",
      title: "Awakened Things",
      description:
        "Game Developer, 2025. A 2D top-down platformer made in GameMaker, with enemy AI, collision detection and room transitions.",
      image: "/awakenedthings-title.webp",
      invite: "Press start",
      find: "game" as const,
      shots: [
        {
          image: "/awakenedthings-play1.webp",
          caption: "Your enemies are internship applications.",
        },
        {
          image: "/awakenedthings-play2.webp",
          caption: "You level up and attack faster.",
        },
        {
          image: "/awakenedthings-play3.webp",
          caption: "And yes, there's an Owen in it.",
        },
      ],
      technologies: ["GameMaker"],
      liveUrl:
        "https://gx.games/games/pqlj39/awakened-things/tracks/e885157b-1414-4d12-906e-7bdd3a190a2d/ ",
      githubUrl: "https://github.com/0ny0n/hellosunib",
    },
    {
      id: "barbershop",
      title: "Kings Barbershop Website",
      description:
        "My first React project, 2025. I designed it in Axure RP and hand-coded a responsive, animated front-end for a barbershop and coffee lounge.",
      image: "/kingsbarbershop.webp",
      shots: [
        {
          image: "/kingsbarbershop-services.webp",
          caption: "The services, with their prices.",
        },
        {
          image: "/kingsbarbershop-location.webp",
          caption: "And how to find the shop.",
        },
      ],
      technologies: ["React", "Vite", "JavaScript", "Framer Motion"],
      liveUrl: "https://kingsbarber-coffee.vercel.app/",
      githubUrl: "https://github.com/0ny0n/kingsbarber",
    },
    {
      id: "dishcovery",
      title: "Dishcovery Mobile App",
      description:
        "A cross-platform mobile app with menu and recipe search, built with React Native and TypeScript. I used Cursor AI to help write the code.",
      image: "/dishcovery-preview.webp",
      technologies: ["React Native", "Cursor AI", "TypeScript", "JavaScript"],
      githubUrl: "https://github.com/0ny0n/dishcovery-mobile-app",
    },
    {
      id: "workspace",
      title: "Workspace Rental Platform",
      description:
        "A drag-and-drop workspace designer with a live cart, 2026. I built it in an 8-hour challenge using AI tools.",
      image: "/workspace-design.webp",
      shots: [
        {
          image: "/workspace-plan.webp",
          caption: "Pick a desk, a chair and accessories.",
        },
        {
          image: "/workspace-room.webp",
          caption: "See them together in a room.",
        },
        {
          image: "/workspace-cart.webp",
          caption: "The cart keeps up with every change.",
        },
      ],
      technologies: ["Next.js", "TypeScript", "Tailwind CSS"],
      liveUrl: "https://desent-challenge-puce.vercel.app",
      githubUrl: "https://github.com/0ny0n/desent-challenge",
    },
    {
      id: "gacha",
      title: "Gacha Heist",
      description:
        "Game Designer, 2026. A multiplayer Roblox game I designed and released with friends. I directed AI tools for the implementation.",
      image: "/gacha-heist.webp",
      technologies: ["Roblox"],
      liveUrl: "https://www.roblox.com/games/95905908730157",
    },
  ];

  return (
    <section
      id="projects"
      className="section"
    >
      <div className="section-inner">
        <div className="text-center mb-12">
          <h2 className="section-title">
            Featured Projects
          </h2>
          <p className="section-intro">
            A selection of projects that showcase my technical skills and
            problem-solving abilities.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {projects.map((project, index) => (
            <Card
              key={index}
              id={`project-${project.id}`}
              tabIndex={-1}
              className="project-card scroll-mt-24 overflow-hidden outline-none"
              onPointerMove={lean}
            >
              {project.id === "gacha" ? (
                <CapsulePull title={project.title} image={project.image} />
              ) : (
                <ProjectPicture
                  title={project.title}
                  image={project.image}
                  shots={project.shots}
                  invite={project.invite}
                  find={project.find}
                />
              )}
              <CardHeader>
                <CardTitle className="text-xl">{project.title}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-muted-foreground">{project.description}</p>

                <div className="flex flex-wrap gap-2">
                  {project.technologies.map((tech, techIndex) => (
                    <Badge
                      key={techIndex}
                      variant="outline"
                      className="text-xs"
                    >
                      {tech}
                    </Badge>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2 pt-2">
                  {project.liveUrl && (
                    <Button size="sm" asChild>
                      <a
                        href={project.liveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <ExternalLink className="mr-2 h-4 w-4" />
                        Live Demo
                      </a>
                    </Button>
                  )}
                  {project.githubUrl && (
                    <Button variant="outline" size="sm" asChild>
                      <a
                        href={project.githubUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Github className="mr-2 h-4 w-4" />
                        Code
                      </a>
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
