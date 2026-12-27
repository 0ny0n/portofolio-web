import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ChessClub } from "@/components/chessClub";
import { Calendar } from "lucide-react";

export function Education() {
  const entries = [
    {
      title: "Bachelor of Computer Science",
      place: "Bina Nusantara University",
      period: "Aug 2023 - Aug 2027 (expected)",
      details: [
        "Interactive Multimedia, GPA 3.68 / 4.00",
        "Thesis completion expected by February 2027",
        "Programming: algorithms in C, data structures, object-oriented and multimedia programming in Java, and scientific computing, computational physics and computational biology in Python",
        "Human-Computer Interaction: built a lab project with HTML, CSS and JavaScript, then went further into UX with Axure RP and Android Studio",
        "Database Technology: worked with MySQL",
        "Game Design: built a game project in GameMaker",
        "Software Engineering: used Git and project management to complete a React Native mobile app with AI-assisted development",
      ],
      skills: [
        "C",
        "Python",
        "Java",
        "MySQL",
        "HTML",
        "CSS",
        "JavaScript",
        "React Native",
        "GameMaker",
        "Android Studio",
        "Git",
        "Figma",
        "Axure RP",
        "UI Design",
        "UX Design",
        "Web Design",
        "Prototyping",
      ],
    },
    {
      title: "High School, Science",
      place: "SMA Kalam Kudus Bali",
      period: "Jun 2020 - Jun 2023",
      details: [
        "Mathematics and Natural Sciences stream, final average 88.32 / 100",
        "Final scores include Mathematics (specialisation) 94.50, Informatics 94.00, Physics 92.50 and English 90.00",
        "Student council (OSIS) member, 2021-2022, organizing school-wide events",
      ],
    },
    {
      title: "Head of Alam Sutera Region",
      place: "BINUS Chess Club",
      period: "Aug 2025 - Feb 2026",
      details: [
        "Led the regional division, coordinating BlitzKrieg, Move it Mate and regular training sessions",
        "Managed event logistics and schedules, and produced posters, event recaps and videos",
      ],
      hasChess: true,
    },
  ];

  return (
    <section
      id="education"
      className="section"
    >
      <div className="section-inner">
        <div className="text-center mb-12">
          <h2 className="section-title">
            Education & Organisations
          </h2>
        </div>

        <div className="space-y-8">
          {entries.map((entry, index) => (
            <Card key={index} className="hover:shadow-lg transition-shadow">
              <CardHeader className="pt-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <CardTitle className="text-xl text-foreground">
                      {entry.title}
                    </CardTitle>
                    <p className="text-lg font-semibold text-muted-foreground">
                      {entry.place}
                    </p>
                  </div>
                  <div className="flex items-center text-sm text-muted-foreground">
                    <Calendar className="mr-1 h-4 w-4" />
                    {entry.period}
                  </div>
                </div>
              </CardHeader>
              <CardContent
                className={
                  entry.hasChess
                    ? "flex flex-col gap-6 md:flex-row md:justify-between"
                    : "space-y-4"
                }
              >
                <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
                  {entry.details.map((detail, detailIndex) => (
                    <li key={detailIndex}>{detail}</li>
                  ))}
                </ul>

                {entry.hasChess && (
                  <div
                    data-small-changes
                    className="flex justify-center md:w-88 md:shrink-0"
                  >
                    <ChessClub />
                  </div>
                )}

                {entry.skills && (
                  <div>
                    <h4 className="font-semibold text-foreground mb-2">
                      Skills:
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {entry.skills.map((skill) => (
                        <Badge
                          key={skill}
                          variant="secondary"
                          className="text-xs"
                        >
                          {skill}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
