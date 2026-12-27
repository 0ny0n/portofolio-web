"use client";

import type React from "react";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { LocalTime } from "@/components/localTime";
import {
  FileText,
  Linkedin,
  Phone,
  MapPin,
  Send,
  type LucideIcon,
} from "lucide-react";
import { messageWatchers } from "@/lib/messageSent";
import { CV } from "@/lib/cv";

type ContactRow = {
  icon: LucideIcon;
  label: string;
  value: string;
  href?: string;
  /** The name of the file, for a link that saves one. */
  download?: string;
};

const EMPTY_FORM = {
  name: "",
  email: "",
  subject: "",
  message: "",
  website: "",
};

export function Contact() {
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("sending");
    setError("");
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setFormData(EMPTY_FORM);
      setStatus("sent");
      for (const watcher of messageWatchers) watcher();
    } catch (err) {
      setStatus("idle");
      setError(
        err instanceof Error && !(err instanceof TypeError) && err.message
          ? err.message
          : "Your message couldn't be sent. Please check your connection.",
      );
    }
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const contactInfo: ContactRow[] = [
    {
      icon: FileText,
      label: "CV",
      value: "Download the PDF",
      ...CV,
    },
    {
      icon: Linkedin,
      label: "LinkedIn",
      value: "Owen Siau",
      href: "https://www.linkedin.com/in/owen-siau-2a4464289/",
    },
    {
      icon: Phone,
      label: "Phone",
      value: "+62 878 3911 9783",
      href: "tel:+6287839119783",
    },
    {
      icon: MapPin,
      label: "Location",
      value: "Tangerang, Indonesia",
    },
  ];

  return (
    <section id="contact" className="section min-h-[calc(100svh-var(--puddle))] pb-0">
      <div className="section-inner">
        <div className="text-center mb-12">
          <h2 className="section-title">
            Get In Touch
          </h2>
          <p className="section-intro">
            I'm available full-time from March 2027. Send me a message about a
            role or a project.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <Card>
            <CardHeader className="pt-6">
              <CardTitle>Contact Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {contactInfo.map((info, index) => (
                <div key={index} className="flex items-center space-x-4">
                  <div className="flex-shrink-0">
                    <info.icon className="h-6 w-6 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="font-medium text-foreground">{info.label}</p>
                    {info.href ? (
                      <a
                        href={info.href}
                        download={info.download}
                        target={info.href.startsWith("http") ? "_blank" : undefined}
                        rel="noopener noreferrer"
                        className="inline-block text-muted-foreground hover:text-foreground transition-colors pointer-coarse:py-2.5"
                      >
                        {info.value}
                      </a>
                    ) : (
                      <p className="text-muted-foreground">{info.value}</p>
                    )}
                    {info.label === "Location" && <LocalTime />}
                  </div>
                </div>
              ))}

              <div className="pt-6">
                <h3 className="font-semibold text-foreground mb-3">
                  Let's Connect
                </h3>
                <p className="text-muted-foreground">
                  I'm always interested in hearing about new opportunities and
                  exciting projects. Whether you're looking for a developer,
                  have a question, or just want to say hi, I'd love to hear from
                  you.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pt-6">
              <CardTitle>Send a Message</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <input
                  type="text"
                  name="website"
                  value={formData.website}
                  onChange={handleChange}
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  className="hidden"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Input
                      name="name"
                      autoComplete="name"
                      placeholder="Your Name"
                      aria-label="Your Name"
                      maxLength={100}
                      value={formData.name}
                      onChange={handleChange}
                      required
                    />
                  </div>
                  <div>
                    <Input
                      name="email"
                      autoComplete="email"
                      type="email"
                      placeholder="Your Email"
                      aria-label="Your Email"
                      maxLength={254}
                      value={formData.email}
                      onChange={handleChange}
                      required
                    />
                  </div>
                </div>
                <div>
                  <Input
                    name="subject"
                    placeholder="Subject"
                    aria-label="Subject"
                    maxLength={150}
                    value={formData.subject}
                    onChange={handleChange}
                    required
                  />
                </div>
                <div>
                  <Textarea
                    name="message"
                    placeholder="Your Message"
                    aria-label="Your Message"
                    maxLength={5000}
                    rows={5}
                    value={formData.message}
                    onChange={handleChange}
                    required
                  />
                </div>
                <Button
                  type="submit"
                  className="w-full"
                  disabled={status === "sending"}
                >
                  <Send className="mr-2 h-4 w-4" />
                  {status === "sending" ? "Sending..." : "Send Message"}
                </Button>
                <p
                  role="status"
                  className="min-h-5 text-sm text-center text-green-400"
                >
                  {status === "sent" &&
                    "Message sent. I'll reply to your email."}
                </p>
                {error && (
                  <p role="alert" className="text-sm text-center text-red-400">
                    {error} You can also reach me on LinkedIn.
                  </p>
                )}
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}
