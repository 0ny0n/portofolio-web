const LIMITS = { name: 100, email: 254, subject: 150, message: 5000 };
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 3;
// Kept in memory, so each server instance counts separately and a restart resets it.
const recentSends = new Map<string, number[]>();

function isRateLimited(ip: string) {
  const now = Date.now();
  for (const [key, times] of recentSends) {
    const recent = times.filter((time) => now - time < WINDOW_MS);
    if (recent.length) recentSends.set(key, recent);
    else recentSends.delete(key);
  }
  const times = recentSends.get(ip) ?? [];
  if (times.length >= MAX_PER_WINDOW) return true;
  recentSends.set(ip, [...times, now]);
  return false;
}

const NXDOMAIN = 3;
const MX_RECORD = 15;

async function canReceiveEmail(domain: string) {
  try {
    const response = await fetch(
      `https://cloudflare-dns.com/dns-query?type=MX&name=${encodeURIComponent(domain)}`,
      {
        headers: { Accept: "application/dns-json" },
        signal: AbortSignal.timeout(3000),
      },
    );
    const result: {
      Status: number;
      Answer?: { type: number; data: string }[];
    } = await response.json();
    if (result.Status === NXDOMAIN) return false;
    if (result.Status !== 0) return true;
    // "0 ." is how a domain says it accepts no email.
    return !!result.Answer?.some(
      (record) => record.type === MX_RECORD && record.data !== "0 .",
    );
  } catch {
    // A failed lookup should not block real people.
    return true;
  }
}

function fail(error: string, status: number) {
  return Response.json({ error }, { status });
}

export async function POST(request: Request) {
  const data = await request.json().catch(() => null);
  if (!data || typeof data !== "object") return fail("Invalid request.", 400);

  // People never see the "website" field, so only bots fill it in.
  if (data.website) return Response.json({ ok: true });

  const fields = { name: "", email: "", subject: "", message: "" };
  for (const key of Object.keys(fields) as (keyof typeof fields)[]) {
    const value = typeof data[key] === "string" ? data[key].trim() : "";
    if (!value) return fail("Please fill in every field.", 400);
    if (value.length > LIMITS[key]) return fail(`Your ${key} is too long.`, 400);
    fields[key] = key === "message" ? value : value.replace(/\s+/g, " ");
  }

  if (
    !EMAIL_PATTERN.test(fields.email) ||
    !(await canReceiveEmail(fields.email.split("@")[1]))
  ) {
    return fail("That email address doesn't exist. Please check it.", 400);
  }

  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.CONTACT_EMAIL;
  if (!apiKey || !to) {
    console.error("Contact form: RESEND_API_KEY or CONTACT_EMAIL is not set.");
    return fail("The form isn't available right now.", 503);
  }

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  if (isRateLimited(ip)) {
    return fail("Too many messages. Please try again in 10 minutes.", 429);
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: "Portfolio <onboarding@resend.dev>",
      to,
      reply_to: fields.email,
      subject: `[Portfolio] ${fields.subject}`,
      text: `${fields.message}\n\nFrom: ${fields.name} <${fields.email}>`,
    }),
    signal: AbortSignal.timeout(8000),
  }).catch(() => null);

  if (!response?.ok) {
    console.error("Contact form: Resend failed.", response?.status);
    return fail("Your message couldn't be sent.", 502);
  }
  return Response.json({ ok: true });
}
