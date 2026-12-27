"use client";

import { useEffect, useRef, type ComponentProps } from "react";

/**
 * A picture from further down the page. It waits until the first screen is
 * done, and then it loads right away, so it's there before anybody arrives.
 */
export function LaterImage({ alt, ...props }: ComponentProps<"img">) {
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const load = () => {
      image.current!.loading = "eager";
    };
    if (document.readyState === "complete") return load();
    window.addEventListener("load", load, { once: true });
    return () => window.removeEventListener("load", load);
  }, []);
  // The attribute has to come before the source, or the source wins.
  return <img ref={image} loading="lazy" alt={alt} {...props} />;
}
