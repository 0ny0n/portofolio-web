import type { Metadata } from "next";
import Link from "next/link";
import { LiquidText } from "@/components/liquidText";
import { SavedRain } from "@/components/savedRain";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="relative flex min-h-svh flex-col items-center justify-center px-4 py-12 text-center">
      <SavedRain />
      <h1>
        <span className="hero-title hero-name block text-[clamp(7rem,32vw,17rem)] short:text-[7rem]">
          <LiquidText text="404" />
        </span>
        <span className="section-title mt-2 block">This page washed away</span>
      </h1>
      <p className="section-intro">
        Or it was never here. The rest of my site is still dry, more or less.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button asChild size="lg">
          <Link href="/">Back to my site</Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href="/#projects">See my projects</Link>
        </Button>
      </div>
    </main>
  );
}
