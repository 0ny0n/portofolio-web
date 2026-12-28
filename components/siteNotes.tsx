"use client";

import { NoteWindow } from "@/components/noteWindow";

const NOTES = [
  {
    title: "The rain",
    text: "Drawn on a canvas, drop by drop. The close ones land on my name, on the cards and in the puddle. You can change the weather in the header, and the sky answers when you press it.",
  },
  {
    title: "The water between sections",
    text: "Small WebGL shaders. Every border has its own scene, and it looks different on the way back up.",
  },
  {
    title: "The keyboard",
    text: "My own Rainy75, built in code with Three.js. The typing sounds come from recordings of the real one.",
  },
  {
    title: "The tools",
    text: "Next.js, React, TypeScript and Tailwind CSS. The first version came from v0, and I had a lot of help from AI tools, mostly Claude Code. The ideas and the final say are mine.",
  },
];

/** How the site is made. */
export default function SiteNotes({ onClose }: { onClose: () => void }) {
  return (
    <NoteWindow title="How I made this site" onClose={onClose}>
      <dl className="mt-4 space-y-4">
        {NOTES.map(({ title, text }) => (
          <div key={title}>
            <dt className="font-semibold">{title}</dt>
            <dd className="mt-0.5 text-muted-foreground">{text}</dd>
          </div>
        ))}
      </dl>
    </NoteWindow>
  );
}
