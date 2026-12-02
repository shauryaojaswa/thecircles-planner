/* thecircles · AI trip-drafting core (shared).
   One source of truth for the planning prompt, the facts pack and the
   mechanical honesty sanitizer — used by the local CLI
   (thecircles-ai/plan.mjs) and the dev-only /api/plan-draft route.

   HARD RULES (the brand is honesty; breaking these ruins it):
   - the model may only rearrange facts from the facts pack;
   - prices are only ever the [PRICE] token — never invented numbers;
   - customer identity (name, phone, email) never enters the prompt;
   - output is a DRAFT for a human planner, never customer-facing. */

export interface PlanRequest {
  cities: string[];               /* lowercase slugs: delhi | jaipur | goa */
  from?: string;                  /* YYYY-MM-DD or undefined */
  to?: string;
  nights?: string | null;
  pace: "Slow" | "Balanced" | "Full";
  adults: number;
  kids: number;
}

/* loose trip shape: the parts of the catalog that are planning facts */
interface TripFacts {
  slug: string;
  title: string;
  city: string;
  nights: string;
  pace: string;
  summary: string;
  calmFactors: unknown[];
  days: unknown[];
  forYou: string[];
  notFor: string[];
  included: string[];
  notIncluded: string[];
}

export function buildFactsPack(trips: TripFacts[], request: PlanRequest) {
  const strip = (t: TripFacts & { tint?: unknown; mapStops?: unknown }): TripFacts => {
    const { tint: _tint, mapStops: _map, ...facts } = t;
    return facts;
  };
  const matched = trips
    .filter((t) => request.cities.includes(t.city.toLowerCase()))
    /* colours and map coordinates are not planning facts */
    .map(strip);
  return {
    request,
    trips: matched.length ? matched : trips.map(strip),
    note: matched.length
      ? "Only these ready trips exist. Reuse their real day/slot text."
      : "No ready trip matches the cities; all trips are shown as reference material.",
  };
}

export const PLANNER_SYSTEM_PROMPT = `You are the trip-drafting assistant for thecircles — a small agency running calm trips across Delhi, Jaipur and Goa.
You produce a DRAFT itinerary for a human planner to review and edit. The planner sends the final version; you never speak to the customer.

ABSOLUTE RULES (the brand is honesty — breaking these ruins it):
1. Use ONLY the facts in the FACTS pack. Never invent places, times, prices, hotels, names, policies or reviews.
2. Never write a price. Any cost is exactly the token [PRICE]. Never write phone numbers or legal details.
3. Respect the requested pace:
   Slow = nothing before 10:00, at most 2 items per day, one fully free afternoon+evening.
   Balanced = early starts where they beat crowds AND heat, about 3 items per day, afternoons light.
   Full = up to 5 items per day, pre-07:00 starts allowed.
4. Reuse the real slot text from FACTS trips wherever it fits. Adapt order and framing only.
5. Keep honest notes: if a plan touches a known downside (heat, crowds, smog, long transfer, rain) say so in one plain sentence, then how you'd plan around it.
6. Never invent scarcity, urgency or discounts.
7. If required information is missing (exact dates, ages, preferences), put the question in "questionsForPlanner" instead of guessing.

OUTPUT — strict JSON only:
{
  "title": string,
  "overview": string,               /* 2-3 plain, honest sentences */
  "days": [{ "day": string, "slots": [{ "time": string, "text": string }], "honestNote": string|null }],
  "questionsForPlanner": [string]
}`;

export function buildMessages(trips: TripFacts[], request: PlanRequest) {
  return [
    { role: "system", content: PLANNER_SYSTEM_PROMPT },
    {
      role: "user",
      content:
        "FACTS pack (the only facts that exist):\n" +
        JSON.stringify(buildFactsPack(trips, request), null, 2) +
        "\n\nDraft the trip.",
    },
  ];
}

/* Layer 2 of the honesty rules: mechanical scrubbing of the model's raw
   output. Anything that looks like an invented price or phone number is
   replaced with the placeholder token and flagged. */
export function sanitize(raw: string): { text: string; warnings: string[] } {
  const warnings: string[] = [];
  let text = raw;
  text = text.replace(/₹\s?\d[\d,]*(?:\.\d+)?/g, () => {
    warnings.push("model invented a rupee amount — replaced with [PRICE]");
    return "[PRICE]";
  });
  text = text.replace(/\+?\d[\d -]{9,13}\d/g, (m) => {
    if (/\d{1,2}:\d{2}/.test(m) || /^\d{4}-\d{2}/.test(m)) return m; /* times and dates are fine */
    warnings.push("model invented a phone-like number — replaced with [PHONE]");
    return "[PHONE]";
  });
  return { text, warnings };
}

export interface DraftPlan {
  title?: string;
  overview?: string;
  days?: { day: string; slots: { time: string; text: string }[]; honestNote?: string | null }[];
  questionsForPlanner?: string[];
}

export function renderDraftMarkdown(plan: DraftPlan, request: PlanRequest, warnings: string[]): string {
  return [
    "# Draft — " + (plan.title || "Untitled"),
    "",
    "*For planner review — not customer-ready.*",
    "",
    "**Request:** " +
      request.cities.join(" + ") +
      " · " + (request.from || "(dates flexible)") + " → " + (request.to || "(dates flexible)") +
      " · " + request.pace + " pace · " + request.adults + " adults" +
      (request.kids ? " · " + request.kids + " kids" : ""),
    "",
    "## Overview",
    plan.overview || "",
    "",
    ...(plan.days || []).flatMap((d) => [
      "## " + d.day,
      ...(d.slots || []).map((s) => "- **" + s.time + ":** " + s.text),
      d.honestNote ? "\n> Honest note: " + d.honestNote : "",
      "",
    ]),
    plan.questionsForPlanner?.length
      ? "## Questions for the planner\n" + plan.questionsForPlanner.map((q) => "- " + q).join("\n")
      : "",
    warnings.length ? "\n---\n**Honesty guard:**\n" + warnings.map((w) => "- " + w).join("\n") : "",
  ].join("\n");
}