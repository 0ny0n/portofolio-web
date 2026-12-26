# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: recruiters and HR staff filling a full-time role. They need to find Owen's role, proof of work and availability quickly.

No secondary audience is confirmed.

## Product Purpose

The personal portfolio of Owen Siau, a final-year Computer Science student at Bina Nusantara University and Application Developer Intern at PT Nutrifood Indonesia. It supports a search for full-time work starting March 2027.

Success means a recruiter understands what Owen can do, sees evidence for it, and then downloads the CV or gets in touch.

## Positioning

Deliberately broad. Web and application development, UI/UX design and game development are presented as equals, and the visitor decides which matters.

What supports that breadth is finished work in each area: an internship working on internal company apps, a pharmacy app interface designed for a development team, and released games.

## Operating Context

- One-page site with these sections, in order: Hero, About, Skills, Projects, Experience, Education, Contact.
- Live at https://onyons.vercel.app/.
- The CV PDF is downloaded from the hero and links back to the site.
- Projects link out to live demos, game pages and GitHub repositories.

## Capabilities and Constraints

- Existing stack: Next.js 15 (App Router), React 18, TypeScript, Tailwind CSS 4, Framer Motion and shadcn/ui components.
- Contact routes: a working form with sending, success and error states, plus WhatsApp, phone and LinkedIn. Location is shown as Tangerang, Indonesia.
- The CV is the source of truth. Never invent experience, numbers, skills or links.
- State when a project was built with AI tools.
- Keep the "beginner" label on Unity and Roblox Studio.
- Never publish internal details about the employer's apps, servers or security beyond the approved CV wording.
- The repository is public. Personal details not already on the site need Owen's approval.
- Adding, removing or upgrading a dependency needs Owen's approval.

## Brand Commitments

- Name: Owen Siau.
- Keep the interactive background that follows the cursor (`components/interactiveBackground.tsx`).
- Open to change, but not approved for removal: the Spotify playlist, the Maxwell cat tab icon, and the "Onyon" nickname in the footer.

## Evidence on Hand

CV: `public/Owen_Siau_CV_25-12-2026.pdf`

Internship at PT Nutrifood Indonesia, Mar 2026 to present:

- Moved credentials for 15+ internal apps into Infisical.
- Rolling out standard session timeouts across 10+ legacy Rails apps. This is still in progress.
- Cut one Docker image by 74% (1.42 GB to 367 MB) and presented it to two departments.

Projects:

| Project | Owen's role | AI use stated | Image in `public/` |
|---|---|---|---|
| Workspace Rental Platform, 2026 | Built it in an 8-hour challenge | Built using AI tools | `workspace-design.webp` |
| Gacha Heist, 2026 | Game Designer, released with friends | AI tools directed for the implementation | `gacha-heist.webp` |
| Kings Barbershop, 2025 | Designed and hand-coded, first React project | None | `kingsbarbershop.webp` |
| Awakened Things, 2025 | Game Developer | None | `awakenedthings-title.webp`, `awakenedthings-preview1.png` to `awakenedthings-preview3.png` |
| PharmaPlan, 2024 | UI/UX Designer; a team built the app | None | `pharmaplan-project.webp` |
| Dishcovery (on the site, not on the CV) | Built the mobile app | Cursor AI helped write the code | `dishcovery-preview.webp` |

The original PNGs are next to them with `-old` in the name. Pictures the site does not use have `-unused`.

Education: Bachelor of Computer Science, Interactive Multimedia, GPA 3.68 / 4.00, expected Aug 2027.

Do not fabricate: there are no testimonials, client results, player or user counts, or case studies in the repository.

## Product Principles

1. A recruiter should find role, proof and availability without hunting.
2. Web, design and games get equal standing. No single one is framed as the main job with the others as hobbies.
3. Evidence comes before claims: show the work, its link and Owen's exact part in it.
4. Be exact about credit, including teammates, AI tools and beginner-level skills.

## Open Decisions

- Which accessibility standard to meet. None has been set.
- Whether to state on the site that the portfolio itself started from v0, as the README shows.
