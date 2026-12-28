import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Github, Linkedin } from "lucide-react"
import { Finds } from "@/components/finds"
import { SiteNotesButton } from "@/components/siteNotesButton"

export function Footer() {
  const currentYear = new Date().getFullYear()

  return (
    <footer className="relative">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mx-auto flex w-fit max-w-full flex-col items-center space-y-4 rounded-2xl border border-foreground/10 bg-background/55 px-8 py-5 shadow-lg shadow-black/40 backdrop-blur-md">
          <div className="flex space-x-6">
            <Button variant="ghost" size="sm" asChild>
              <a
                href="https://github.com/0ny0n"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="GitHub profile"
              >
                <Github className="h-5 w-5" />
              </a>
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <a
                href="https://www.linkedin.com/in/owen-siau-2a4464289/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="LinkedIn profile"
              >
                <Linkedin className="h-5 w-5" />
              </a>
            </Button>
          </div>

          <div className="flex flex-wrap justify-center gap-x-6 gap-y-2">
            <Finds />
            <SiteNotesButton />
          </div>

          <Separator className="w-full max-w-xs" />

          <p className="text-sm text-muted-foreground">
            © {currentYear} Onyon Cutter. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  )
}