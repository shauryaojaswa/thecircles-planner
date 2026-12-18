# thecircles planner guard

A local-LLM itinerary drafter with a mechanical honesty guard. Built for a small
travel agency whose brand promise is honest pricing.

The interesting part is not the prompt. It is the layer after the prompt.

## The problem

A general chatbot will confidently invent a price. For a travel business, one
fabricated **₹** amount sent to a customer costs more than the time the draft
saves. Prompt instructions reduce this; they do not enforce it.

This repo contains the two enforcement layers:

1. **A facts-pack contract.** The model receives only the trip records that
   exist in the catalogue, with colours and map coordinates stripped. If a fact
   is missing, the contract requires a question in `questionsForPlanner`
   instead of a guess.
2. **A mechanical sanitizer.** After generation, every rupee amount is replaced
   with `[PRICE]` and every phone-like number with `[PHONE]`, with a warning
   recorded. Times (`09:30`) and ISO dates (`2026-12-02`) are left alone.

The sanitizer is shared by the CLI and the web route, so there is one
enforcement point.

## What is in here

```
src/ai-plan.ts          prompt contract, facts pack, sanitizer, markdown renderer
src/placeholders.ts     the placeholder ledger (no hard-coded business facts)
test/sanitize.test.ts   adversarial tests for the guard
```

The trip catalogue, customer data, and local model runner are intentionally not
included. The model runs on-device; customer names, numbers, and dates never
leave the machine.

## Run the tests

```sh
npm install
npm test
```

## Sanitizer benchmark

`eval/sanitizer_bench.json` holds 40 realistic draft sentences containing an
invented rupee amount (20) or phone-like number (20), plus 8 clean controls
(clock times, ISO dates, counts) that must survive untouched. A draft counts as
blocked only when the sanitizer replaces the whole injected value with the
right placeholder, so partial redactions count as misses.

```sh
node tools/bench_sanitizer.mjs      # Node 22.6+ (runs the TypeScript source directly)
# or: npm run bench:sanitizer
```

Measured baseline (2026-12-18): **60.0%** of drafts fully redacted (24/40) —
price 65.0% (13/20), phone 55.0% (11/20); clean controls 8/8 intact.

The 16 misses map to three gaps in `sanitize()`:

- **Price only matches the ₹ glyph.** `Rs 12,500`, `Rs. 8,500`, `INR 25,000`,
  `12,500 rupees`, `15,000/-` and `6,000 INR` pass straight through (7 misses).
- **Phone regex needs 11+ characters of digits/spaces/hyphens.** A bare
  10-digit mobile number (`9876543210`) is not matched; parentheses, dots and
  slashes break it; `0091 98765 43210` is only partially replaced
  (`[PHONE]0`); and `9876-543-210` is skipped because the guard treats
  `^\d{4}-\d{2}` as an ISO date (9 misses).
- The existing test suite currently fails two cases on this baseline:
  `replaces a bare 10-digit number` and `records one warning per replacement`
  (5 passed / 2 failed).

## Design notes

- **Prompts are requests; sanitizers are enforcement.** The model can still
  hallucinate. The output cannot reach a customer with a fabricated number in it.
- **The facts pack is imported, never copied,** so the catalogue cannot drift
  from the site that renders it.
- **Missing facts stay bracketed.** `[PRICE]`, `[PLANNER_NAME]`, `[PHONE]` are
  rendered verbatim until a human supplies the real value.
- **The draft is for a planner, not a customer.** The final send is a human
  action.

## What I would change

Add an eval set of adversarial prompts (fake discounts, currency changes,
"just estimate it") and run it on every prompt change. The sanitizer is tested;
the prompt is not.

---

Built by [Ojaswa Mohan Srivastava](https://github.com/shauryaojaswa).
