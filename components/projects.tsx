"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ExternalLink, Github } from "lucide-react";
import { useEffect, useRef } from "react";

export function Projects() {
  const projects = [
    {
      title: "PharmaPlan",
      description:
        "UI/UX Designer, 2024. I designed the interface in Figma for a full-stack pharmacy web app, which a team built in React and Vite.",
      image: "/pharmaplan-project.png",
      technologies: ["React", "Figma", "Sass CSS", "Vite", "Typescript"],
      liveUrl: "https://pharmaplan.vercel.app/",
      githubUrl: "https://github.com/Bas77/PharmaPlan",
    },
    {
      title: "Awakened Things",
      description:
        "Game Developer, 2025. A 2D top-down platformer made in GameMaker, with enemy AI, collision detection and room transitions.",
      image: "/awakenedthings-title.png",
      technologies: ["GameMaker"],
      liveUrl:
        "https://gx.games/games/pqlj39/awakened-things/tracks/e885157b-1414-4d12-906e-7bdd3a190a2d/ ",
      githubUrl: "https://github.com/0ny0n/hellosunib",
    },
    {
      title: "Kings Barbershop Website",
      description:
        "My first React project, 2025. I designed it in Axure RP and hand-coded a responsive, animated front-end for a barbershop and coffee lounge.",
      image: "/kingsbarbershop.png",
      technologies: ["React", "Vite", "JavaScript", "Framer Motion"],
      liveUrl: "https://kingsbarber-coffee.vercel.app/",
      githubUrl: "https://github.com/0ny0n/kingsbarber",
    },
    {
      title: "Dishcovery Mobile App",
      description:
        "A cross-platform mobile app with menu and recipe search, built with React Native and TypeScript. I used Cursor AI to help write the code.",
      image: "/dishcovery-preview.png",
      technologies: ["React Native", "Cursor AI", "TypeScript", "JavaScript"],
      githubUrl: "https://github.com/0ny0n/dishcovery-mobile-app",
    },
    {
      title: "Workspace Rental Platform",
      description:
        "A drag-and-drop workspace designer with a live cart, 2026. I built it in an 8-hour challenge using AI tools.",
      image: "/workspace-design.png",
      technologies: ["Next.js", "TypeScript", "Tailwind CSS"],
      liveUrl: "https://desent-challenge-puce.vercel.app",
      githubUrl: "https://github.com/0ny0n/desent-challenge",
    },
    {
      title: "Gacha Heist",
      description:
        "Game Designer, 2026. A multiplayer Roblox game I designed and released with friends. I directed AI tools for the implementation.",
      image: "/gacha-heist.png",
      technologies: ["Roblox"],
      liveUrl: "https://www.roblox.com/games/95905908730157",
    },
  ];

  return (
    <section
      id="projects"
      className="py-16 px-4 sm:px-6 lg:px-8 bg-card bg-background"
    >
      <div className="container mx-auto max-w-6xl">
        <div className="text-center mb-12">
          <h2 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">
            Featured Projects
          </h2>
          <p className="text-lg text-muted-foreground max-w-3xl mx-auto">
            A selection of projects that showcase my technical skills and
            problem-solving abilities.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {projects.map((project, index) => (
            <Card
              key={index}
              className="overflow-hidden hover:shadow-lg transition-shadow"
            >
              <div className="aspect-video overflow-hidden">
                <img
                  src={project.image || "/placeholder.svg"}
                  alt={project.title}
                  className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                />
              </div>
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

                <div className="flex gap-2 pt-2">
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
