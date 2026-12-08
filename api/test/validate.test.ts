import { describe, expect, it } from "vitest";
import { validateInquiry } from "../src/validate";

const good = {
  service: "Backend APIs",
  name: "Sita Sharma",
  email: "sita@example.com",
  phone: "+977-9800000000",
  budget: "Under $250",
  deadline: "Within a month",
  message: "I need an API for my shop.",
};

describe("validateInquiry", () => {
  it("accepts a complete request and trims spaces", () => {
    const r = validateInquiry({ ...good, name: "  Sita Sharma " });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.inquiry.name).toBe("Sita Sharma");
  });

  it("turns empty optional fields into null", () => {
    const r = validateInquiry({ ...good, phone: "", budget: "", deadline: "" });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.inquiry.phone).toBeNull();
      expect(r.inquiry.budget).toBeNull();
      expect(r.inquiry.deadline).toBeNull();
    }
  });

  it("names every missing required field", () => {
    const r = validateInquiry({});
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(Object.keys(r.errors).sort()).toEqual([
        "email",
        "message",
        "name",
        "service",
      ]);
    }
  });

  it("rejects a bad email", () => {
    const r = validateInquiry({ ...good, email: "sita@example" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.email).toBeDefined();
  });

  it("rejects a budget that is not in the list", () => {
    const r = validateInquiry({ ...good, budget: "A million" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.budget).toBeDefined();
  });

  it("rejects a very long message", () => {
    const r = validateInquiry({ ...good, message: "a".repeat(3001) });
    expect(r.ok).toBe(false);
  });

  it("does not crash on non-object bodies", () => {
    expect(validateInquiry(null).ok).toBe(false);
    expect(validateInquiry("hello").ok).toBe(false);
  });
});
