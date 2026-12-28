"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Menu, X } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { WeatherMenu } from "@/components/weatherMenu";
import {
  useScrollToSection,
  useStickyScroll,
} from "@/components/scrollProvider";
import { SECTIONS, type SectionId } from "@/lib/sections";

const NAV_ITEMS = SECTIONS.filter((section) => section.id !== "home");

function StickyScrollSwitch({ className }: { className: string }) {
  const { isSticky, setSticky } = useStickyScroll();
  return (
    <label
      title="Move one section at a time"
      className={`items-center gap-3 text-sm text-muted-foreground transition-colors hover:text-foreground cursor-pointer ${className}`}
    >
      <span className="whitespace-nowrap md:sr-only lg:not-sr-only">
        Sticky scroll
      </span>
      <Switch
        checked={isSticky}
        onCheckedChange={setSticky}
        className="cursor-pointer"
      />
    </label>
  );
}

export function Header() {
  const root = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const scrollToSection = useScrollToSection();

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
    };
    // A link to a section or a reload can start further down.
    handleScroll();
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (!isMenuOpen) return;
    const close = () => setIsMenuOpen(false);
    const closeOutside = (event: PointerEvent) => {
      if (!root.current!.contains(event.target as Node)) close();
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      close();
      menuButton.current!.focus();
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isMenuOpen]);

  const isSolid = isScrolled || isMenuOpen;

  const goToSection = (id: SectionId) => {
    scrollToSection(id);
    setIsMenuOpen(false);
  };

  return (
    <header
      ref={root}
      className={`fixed top-0 w-full z-50 transition-colors duration-300 ${
        isSolid
          ? "border-b border-border/50 shadow-sm"
          : "border-b border-transparent"
        // : "bg-background/80 backdrop-blur-md border-b border-border/50"
      }`}
      style={{
        background: !isSolid
          ? "linear-gradient(to top, transparent, var(--background))"
          : "var(--background)",
      }}
    >
      <div className="container mx-auto px-4 sm:px-6 md:max-lg:max-w-none lg:px-8">
        <div className="flex items-center justify-between h-16">
          <button
            onClick={() => goToSection("home")}
            className="cursor-pointer font-display font-bold text-2xl text-foreground hover:text-primary transition-all duration-300 transform hover:scale-105 animate-slide-in-left"
          >
            Owen Siau
          </button>

          <nav className="hidden md:flex ml-auto space-x-4 min-[50rem]:space-x-5 lg:space-x-8">
            {NAV_ITEMS.map((item, index) => (
              <button
                key={item.id}
                onClick={() => goToSection(item.id)}
                className="text-muted-foreground hover:text-foreground transition-all duration-300 font-medium relative group transform hover:scale-105 cursor-pointer"
                style={{ animationDelay: `${index * 0.1}s` }}
              >
                {item.label}
                <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-primary transition-all duration-300 group-hover:w-full"></span>
              </button>
            ))}
          </nav>

          <StickyScrollSwitch className="hidden md:flex ml-5 lg:ml-8 lg:border-l lg:border-border lg:pl-8" />

          <div className="ml-auto md:ml-3">
            <WeatherMenu />
          </div>

          <Button
            variant="ghost"
            size="sm"
            className="md:hidden hover:bg-accent/10 transition-all duration-300 transform hover:scale-110"
            ref={menuButton}
            aria-expanded={isMenuOpen}
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            aria-label={isMenuOpen ? "Close menu" : "Open menu"}
          >
            {isMenuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </Button>
        </div>

        {isMenuOpen && (
          <nav className="md:hidden py-4 border-t border-border animate-fade-in-up">
            <div className="flex flex-col space-y-2">
              {NAV_ITEMS.map((item, index) => (
                <button
                  key={item.id}
                  onClick={() => goToSection(item.id)}
                  className="text-left py-2 text-muted-foreground hover:text-primary transition-all duration-300 transform hover:translate-x-2"
                  style={{ animationDelay: `${index * 0.1}s` }}
                >
                  {item.label}
                </button>
              ))}
              <StickyScrollSwitch className="flex justify-between border-t border-border pt-4 pb-1" />
            </div>
          </nav>
        )}
      </div>
    </header>
  );
}
