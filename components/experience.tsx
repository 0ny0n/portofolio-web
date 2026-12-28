import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar, MapPin } from "lucide-react";
import { ImageSize } from "@/components/imageSize";

export function Experience() {
  const experiences = [
    {
      title: "Application Developer Intern",
      company: "PT Nutrifood Indonesia",
      period: "Mar 2026 - Present",
      location: "Tangerang, Indonesia (Hybrid)",
      highlights: [
        {
          label: "Secret management",
          text: "Moved credentials for 15+ internal apps into Infisical with Docker and GitLab CI/CD.",
        },
        {
          label: "Session security",
          text: "Rolling out standard session timeouts (Devise) across 10+ legacy Ruby on Rails apps.",
        },
        {
          label: "Docker research",
          text: "Cut one app image by 74% (1.42 GB to 367 MB) and presented it to two departments.",
        },
        {
          label: "Code review",
          text: "Used Brakeman and RubyCritic to find and report security and maintainability issues.",
        },
        {
          label: "Release support",
          text: "Fixed merge conflicts and failed pipelines, and ran an emergency rollback.",
        },
        {
          label: "Maintenance",
          text: "Safely decommissioned an unused internal app after auditing its Linux server.",
        },
      ],
      technologies: [
        "Ruby on Rails",
        "Docker",
        "GitLab CI/CD",
        "Infisical",
        "Devise",
        "Brakeman",
        "RubyCritic",
        "Linux",
      ],
    },
  ];

  return (
    <section
      id="experience"
      className="section"
    >
      <div className="section-inner">
        <div className="text-center mb-12">
          <h2 className="section-title">
            Work Experience
          </h2>
          <p className="section-intro">
            My one-year application development internship.
          </p>
        </div>

        <div className="space-y-8">
          {experiences.map((exp, index) => (
            <Card key={index} className="hover:shadow-lg transition-shadow">
              <CardHeader className="pt-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <CardTitle className="text-xl text-foreground">
                      {exp.title}
                    </CardTitle>
                    <p className="text-lg font-semibold text-muted-foreground">
                      {exp.company}
                    </p>
                  </div>
                  <div className="flex flex-col sm:items-end gap-1">
                    <div className="flex items-center text-sm text-muted-foreground">
                      <Calendar className="mr-1 h-4 w-4" />
                      {exp.period}
                    </div>
                    <div className="flex items-center text-sm text-muted-foreground">
                      <MapPin className="mr-1 h-4 w-4" />
                      {exp.location}
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
                  {exp.highlights.map((highlight) => (
                    <li key={highlight.label}>
                      <span className="font-semibold text-foreground">
                        {highlight.label}:
                      </span>{" "}
                      {highlight.text}
                      {highlight.label === "Docker research" && <ImageSize />}
                    </li>
                  ))}
                </ul>

                <div>
                  <h4 className="font-semibold text-foreground mb-2">
                    Technologies:
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {exp.technologies.map((tech, techIndex) => (
                      <Badge
                        key={techIndex}
                        variant="secondary"
                        className="text-xs"
                      >
                        {tech}
                      </Badge>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
