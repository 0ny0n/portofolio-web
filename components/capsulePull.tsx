"use client";

import { useEffect, useRef, useState } from "react";
import { LaterImage } from "@/components/laterImage";
import { markFound } from "@/lib/finds";

const RARITIES = {
  common: { name: "Common", ink: "#2da79c" },
  rare: { name: "Rare", ink: "#8b6ce8" },
  epic: { name: "Epic", ink: "#e8528c" },
  legendary: { name: "Legendary", ink: "#e9b02a" },
};
type Prize = { rarity: keyof typeof RARITIES; text: string };

/** Every prize is something this site also says in another place. */
const PRIZES: Prize[] = [
  {
    rarity: "common",
    text: "The keyboard on this site is the second one I've modded.",
  },
  {
    rarity: "common",
    text: "There's a chess puzzle for you in Education.",
  },
  {
    rarity: "rare",
    text: "I built the workspace designer in an 8-hour challenge, using AI tools.",
  },
  {
    rarity: "epic",
    text: "I cut a Docker image from 1.42 GB to 367 MB.",
  },
  {
    rarity: "legendary",
    text: "One developer, available full-time from March 2027!",
  },
];
/** How long the capsule shakes before it opens. */
const SHAKE_MS = 750;

function shuffle(prizes: Prize[]) {
  const bag = [...prizes];
  for (let i = bag.length - 1; i > 0; i--) {
    const other = Math.floor(Math.random() * (i + 1));
    [bag[i], bag[other]] = [bag[other], bag[i]];
  }
  return bag;
}

/** Nobody gets the best prize right away, and nobody gets the same one twice. */
function fillBag() {
  const bag = shuffle(PRIZES);
  if (bag[0].rarity === "legendary") bag.push(bag.shift()!);
  return bag;
}

type Props = { title: string; image: string };

/** The picture of a gacha game, with capsules to pull. */
export function CapsulePull({ title, image }: Props) {
  const bag = useRef<Prize[]>([]);
  const timer = useRef(0);
  const [phase, setPhase] = useState<"idle" | "shaking" | "open">("idle");
  const [prize, setPrize] = useState<Prize>(PRIZES[0]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const pull = () => {
    if (phase === "shaking") return;
    if (!bag.current.length) bag.current = fillBag();
    const next = bag.current.shift()!;
    setPrize(next);
    setPhase("shaking");
    timer.current = window.setTimeout(() => {
      setPhase("open");
      if (next.rarity === "legendary") markFound("capsule");
    }, SHAKE_MS);
  };

  const { name, ink } = RARITIES[prize.rarity];
  return (
    <button
      type="button"
      className="group/picture relative block aspect-video w-full cursor-pointer overflow-hidden outline-none focus-visible:ring-4 focus-visible:ring-ring focus-visible:ring-inset"
      style={{ "--rarity": ink } as React.CSSProperties}
      onClick={pull}
    >
      <LaterImage
        src={image}
        alt={title}
        className={`h-full w-full object-cover transition duration-300 motion-reduce:transition-none ${phase === "idle" ? "group-hover/picture:scale-105" : "scale-105 blur-sm brightness-[0.3]"}`}
      />
      {phase === "shaking" && (
        <span
          aria-hidden="true"
          className="absolute inset-0 grid place-items-center"
        >
          <span className="capsule" />
        </span>
      )}
      <span
        role="status"
        className="absolute inset-0 grid place-items-center p-5 sm:p-8"
      >
        {phase === "open" && (
          <span className="animate-in text-balance text-white duration-300 fade-in zoom-in-75 motion-reduce:animate-none">
            <span
              className="mb-1 block font-display text-lg font-bold sm:text-xl"
              style={{ color: ink }}
            >
              {name}
            </span>
            {prize.text}
          </span>
        )}
      </span>
      {phase !== "shaking" && (
        <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/85 to-transparent px-4 pt-10 pb-3 text-left text-sm text-white">
          {phase === "idle" ? "Pull a capsule" : "Pull again"}
        </span>
      )}
    </button>
  );
}
