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
