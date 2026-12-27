"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import {
  Github,
  Linkedin,
  Mail,
  PhoneCall,
  Download,
  ChevronDown,
} from "lucide-react";
import { LiquidText } from "@/components/liquidText";
import { CV } from "@/lib/cv";
import { useScrollToSection } from "@/components/scrollProvider";

export function Hero() {
  const scrollToSection = useScrollToSection();
  const root = useRef<HTMLElement>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    setIsVisible(true);
  }, []);

  // Without this the entrance would play again after every dive.
  useEffect(() => {
    for (const node of root.current!.querySelectorAll(".rise")) {
      const isIn = node.getAnimations().map(({ finished }) => finished);
      Promise.all(isIn).then(
        () => node.classList.remove("rise"),
        () => {},
      );
    }
  }, []);

  const scrollToContact = () => {
    document.getElementById("contact")?.scrollIntoView({ behavior: "smooth" });
  };

  const scrollToAbout = () => {
    scrollToSection("about");
  };

  return (
    <section ref={root} id="home" className="min-h-screen flex items-center justify-center px-4 sm:px-6 lg:px-8 pt-16 relative overflow-hidden">
      <div className="container mx-auto max-w-7xl text-center relative z-10">
        <div
          className="rise [--rise-y:50px] mb-16 short:mb-6"
        >
          <h1
            className="rise [--rise-y:0px] [--rise-scale:0.8] [animation-delay:50ms] hero-title mb-6 short:mb-3 short:text-[clamp(1.9rem,17svh,5rem)]"
          >
            Hi, I'm{" "}
            <span className="hero-name">
              <LiquidText text="Owen Siau" />
            </span>
          </h1>

          <p
            className="rise [animation-delay:120ms] text-xl sm:text-2xl lg:text-3xl xl:text-4xl text-foreground text-balance mb-6 short:mb-3 leading-tight"
          >
            Application Developer Intern at PT Nutrifood Indonesia
          </p>

          <p
            className="rise [animation-delay:180ms] text-lg sm:text-xl lg:text-2xl text-muted-foreground text-balance max-w-3xl mx-auto mb-12 short:mb-0 leading-relaxed"
          >
            Final-year Computer Science student. I build web apps, design
            interfaces and make games. Available full-time from March 2027.
          </p>
        </div>

        {/* Buttons */}
        <div
          className="rise [animation-delay:240ms] flex flex-col sm:flex-row gap-6 justify-center items-center mb-16"
        >
          {/* Motion makes the wrapper a tab stop of its own, next to the button in it. */}
          <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} tabIndex={-1}>
            <Button
              asChild
              size="lg"
              className="cursor-pointer w-full sm:w-auto text-lg px-10 py-4 bg-primary hover:bg-primary/90 text-primary-foreground transition-all duration-300 hover-lift"
            >
              <a
                href="https://api.whatsapp.com/send/?phone=6287839119783&text=Hello!%20I%20saw%20your%20Portofolio%20Website!&type=phone_number&app_absent=0"
                target="_blank"
                rel="noopener noreferrer"
              >
                <PhoneCall className="mr-3 h-5 w-5" />
                Get In Touch
              </a>
            </Button>
          </motion.div>

          <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} tabIndex={-1}>
            <Button
              onClick={() => {
                const link = document.createElement("a");
                link.href = CV.href;
                link.download = CV.download;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
              }}
              variant="outline"
              size="lg"
              className="cursor-pointer w-full sm:w-auto text-lg px-10 py-4 text-foreground hover:border-primary hover:text-primary transition-all duration-300 hover-lift backdrop-blur-lg "
            >
              <Download className="mr-3 h-5 w-5" />
              Download CV
            </Button>
          </motion.div>
        </div>

        {/* Social links */}
        <div
          className="rise [animation-delay:320ms] flex justify-center space-x-8 mb-16"
        >
          <motion.div
            whileHover={{ scale: 1.1, y: -5 }}
            whileTap={{ scale: 0.9 }} tabIndex={-1}
          >
            <Button
              variant="ghost"
              size="lg"
              asChild
              className="social-icon-hover p-4"
            >
              <a
                href="https://github.com/0ny0n"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="GitHub profile"
              >
                <Github className="h-7 w-7 text-muted-foreground hover:text-primary transition-colors duration-300" />
              </a>
            </Button>
          </motion.div>
          <motion.div
            whileHover={{ scale: 1.1, y: -5 }}
            whileTap={{ scale: 0.9 }} tabIndex={-1}
          >
            <Button
              variant="ghost"
              size="lg"
              asChild
              className="social-icon-hover p-4"
            >
              <a
                href="https://www.linkedin.com/in/owen-siau-2a4464289/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="LinkedIn profile"
              >
                <Linkedin className="h-7 w-7 text-muted-foreground hover:text-primary transition-colors duration-300" />
              </a>
            </Button>
          </motion.div>
        </div>

        {/* Scroll down arrow */}
        <div
          className="rise [--rise-y:0px] [animation-delay:400ms] absolute bottom-8 left-1/2 transform -translate-x-1/2"
        >
          <motion.div
            animate={{ y: [0, -10, 0] }}
            transition={{
              duration: 2,
              repeat: Number.POSITIVE_INFINITY,
              ease: "easeInOut",
            }}
          >
            <Button
              variant="ghost"
              size="sm"
              onClick={scrollToAbout}
              aria-label="Scroll to About Me"
              className="dropdown-hover"
            >
              <ChevronDown className="h-6 w-6 text-muted-foreground hover:text-primary transition-colors duration-300" />
            </Button>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
