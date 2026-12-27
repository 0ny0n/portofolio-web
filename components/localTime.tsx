"use client";

import { useEffect, useState } from "react";

const HOME = { timeZone: "Asia/Jakarta" };
const clock = new Intl.DateTimeFormat("en-GB", {
  ...HOME,
  hour: "2-digit",
  minute: "2-digit",
});

/** What time it is for me, so nobody wonders why I don't answer at night. */
export function LocalTime() {
  // The server doesn't know when somebody opens the page.
  const [now, setNow] = useState<string>();

  useEffect(() => {
    let timer = 0;
    const tick = () => {
      setNow(clock.format());
      timer = window.setTimeout(tick, 60_000 - (Date.now() % 60_000));
    };
    tick();
    return () => window.clearTimeout(timer);
  }, []);

  const hour = Number(now?.slice(0, 2));
  const isNight = hour >= 23 || hour < 7;
  return (
    <p className="min-h-5 text-sm text-muted-foreground">
      {now &&
        `It's ${now} here now${isNight ? ", so I'll answer in the morning" : ""}.`}
    </p>
  );
}
