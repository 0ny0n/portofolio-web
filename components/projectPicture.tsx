"use client";

import { useState } from "react";
import { LaterImage } from "@/components/laterImage";
import { markFound, type FindId } from "@/lib/finds";

type Shot = { image: string; caption: string };
type Props = {
  title: string;
  image: string;
  /** More pictures that a press goes through. */
  shots?: Shot[];
  invite?: string;
  /** What somebody finds at the last picture. */
  find?: FindId;
};

const LOOK =
  "h-full w-full object-cover transition-transform duration-300 group-hover/picture:scale-105 motion-reduce:transition-none";

/** The picture of a project. Some of them can be played through. */
export function ProjectPicture({
  title,
  image,
  shots = [],
  invite = "Look inside",
  find,
}: Props) {
  /** 0 is the title picture. */
  const [at, setAt] = useState(0);
  const [isStarted, setStarted] = useState(false);

  if (!shots.length) {
    return (
      <div className="group/picture aspect-video overflow-hidden">
        <LaterImage src={image} alt={title} className={LOOK} />
      </div>
    );
  }

  const count = shots.length + 1;
  return (
    <button
      type="button"
      className="group/picture relative block aspect-video w-full cursor-pointer overflow-hidden outline-none focus-visible:ring-4 focus-visible:ring-ring focus-visible:ring-inset"
      onPointerEnter={() => setStarted(true)}
      onFocus={() => setStarted(true)}
      onClick={() => {
        setStarted(true);
        const next = (at + 1) % count;
        setAt(next);
        if (find && next === count - 1) markFound(find);
      }}
    >
      <LaterImage src={image} alt={title} className={LOOK} />
      {/* The rest only loads for people who come close. */}
      {isStarted &&
        shots.map((shot, index) => (
          <img
            key={shot.image}
            src={shot.image}
            alt=""
            className={`absolute inset-0 ${LOOK} ${at === index + 1 ? "" : "invisible"}`}
          />
        ))}
      <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-linear-to-t from-black/85 to-transparent px-4 pt-10 pb-3 text-left text-sm text-white">
        <span aria-live="polite">{at ? shots[at - 1].caption : invite}</span>
        <span aria-hidden="true" className="flex gap-1.5 pb-1.5">
          {Array.from({ length: count }, (_, index) => (
            <span
              key={index}
              className={`size-1.5 rounded-full ${index === at ? "bg-primary" : "bg-white/35"}`}
            />
          ))}
        </span>
      </span>
    </button>
  );
}
