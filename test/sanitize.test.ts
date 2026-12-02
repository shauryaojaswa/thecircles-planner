import { describe, expect, it } from "vitest";

import { sanitize } from "../src/ai-plan";

describe("sanitize — the honesty guard", () => {
  it("replaces an invented rupee amount with [PRICE]", () => {
    const { text, warnings } = sanitize("The trip costs ₹12,500 per person.");
    expect(text).toContain("[PRICE]");
    expect(text).not.toContain("12,500");
    expect(warnings.join(" ")).toMatch(/rupee/i);
  });

  it("replaces a decimal rupee amount", () => {
    const { text } = sanitize("Total: ₹ 9,999.50 including taxes.");
    expect(text).toContain("[PRICE]");
    expect(text).not.toContain("9,999.50");
  });

  it("replaces an invented phone number", () => {
    const { text, warnings } = sanitize("Call +91 98765 43210 to confirm.");
    expect(text).toContain("[PHONE]");
    expect(warnings.join(" ")).toMatch(/phone/i);
  });

  it("replaces a bare 10-digit number", () => {
    const { text } = sanitize("Reference 9876543210.");
    expect(text).toContain("[PHONE]");
  });

  it("leaves clock times alone", () => {
    const { text, warnings } = sanitize("Start at 09:30 and finish by 17:45.");
    expect(text).toContain("09:30");
    expect(text).toContain("17:45");
    expect(warnings).toHaveLength(0);
  });

  it("leaves ISO dates alone", () => {
    const { text, warnings } = sanitize("Depart on 2026-12-02 and return 2026-12-09.");
    expect(text).toContain("2026-12-02");
    expect(text).toContain("2026-12-09");
    expect(warnings).toHaveLength(0);
  });

  it("records one warning per replacement", () => {
    const { warnings } = sanitize("₹1,000 now, ₹2,000 later, call 9876543210.");
    expect(warnings).toHaveLength(3);
  });
});
