// Checks a service request before it goes into the database. Kept apart
// from the Worker so it can be tested on its own.

// The budget and deadline choices live in one place, data/request_form.json,
// which the website's form also reads. Change them there only.
import choices from "../../data/request_form.json";

export const BUDGETS: string[] = choices.budgets.flatMap((g) => g.options);
export const DEADLINES: string[] = choices.deadlines;

export interface Inquiry {
  service: string;
  name: string;
  email: string;
  phone: string | null;
  budget: string | null;
  deadline: string | null;
  message: string;
}

export type Result =
  { ok: true; inquiry: Inquiry } | { ok: false; errors: Record<string, string> };

const LIMITS = {
  service: 100,
  name: 100,
  email: 254,
  phone: 30,
  message: 3000,
};

// Good enough to catch typos; the real check is replying to the email.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^[+0-9][0-9 ()-]{5,}$/;

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function validateInquiry(body: unknown): Result {
  const data = (body && typeof body === "object" ? body : {}) as Record<
    string,
    unknown
  >;
  const errors: Record<string, string> = {};

  const service = text(data.service);
  const name = text(data.name);
  const email = text(data.email);
  const phone = text(data.phone);
  const budget = text(data.budget);
  const deadline = text(data.deadline);
  const message = text(data.message);

  if (!service) errors.service = "Choose a service.";
  else if (service.length > LIMITS.service)
    errors.service = "Service is too long.";

  if (!name) errors.name = "Enter your name.";
  else if (name.length > LIMITS.name) errors.name = "Name is too long.";

  if (!email) errors.email = "Enter your email.";
  else if (email.length > LIMITS.email || !EMAIL.test(email))
    errors.email = "Enter a valid email, like name@example.com.";

  if (phone && (phone.length > LIMITS.phone || !PHONE.test(phone)))
    errors.phone = "Enter a valid phone number, like +977-98XXXXXXXX.";

  if (budget && !BUDGETS.includes(budget))
    errors.budget = "Choose a budget from the list.";

  if (deadline && !DEADLINES.includes(deadline))
    errors.deadline = "Choose a time from the list.";

  if (!message) errors.message = "Tell me a little about what you need.";
  else if (message.length > LIMITS.message)
    errors.message = `Keep the message under ${LIMITS.message} characters.`;

  if (Object.keys(errors).length) return { ok: false, errors };

  return {
    ok: true,
    inquiry: {
      service,
      name,
      email,
      phone: phone || null,
      budget: budget || null,
      deadline: deadline || null,
      message,
    },
  };
}

// ---------- Feedback ----------

export const FEEDBACK_ABOUT = ["work", "personal", "website"] as const;

export interface Feedback {
  about: (typeof FEEDBACK_ABOUT)[number];
  rating: number | null;
  name: string | null;
  email: string | null;
  message: string;
}

export type FeedbackResult =
  | { ok: true; feedback: Feedback }
  | { ok: false; errors: Record<string, string> };

export function validateFeedback(body: unknown): FeedbackResult {
  const data = (body && typeof body === "object" ? body : {}) as Record<
    string,
    unknown
  >;
  const errors: Record<string, string> = {};

  const about = text(data.about);
  const name = text(data.name);
  const email = text(data.email);
  const message = text(data.message);
  const ratingText = text(String(data.rating ?? ""));
  const rating = ratingText ? Number(ratingText) : null;

  if (!(FEEDBACK_ABOUT as readonly string[]).includes(about))
    errors.about = "Choose what your feedback is about.";

  if (
    rating !== null &&
    !(Number.isInteger(rating) && rating >= 1 && rating <= 5)
  )
    errors.rating = "Choose a rating from 1 to 5.";

  if (name.length > LIMITS.name) errors.name = "Name is too long.";

  if (email && (email.length > LIMITS.email || !EMAIL.test(email)))
    errors.email = "Enter a valid email, or leave it empty.";

  if (!message) errors.message = "Write a few words of feedback.";
  else if (message.length > LIMITS.message)
    errors.message = `Keep it under ${LIMITS.message} characters.`;

  if (Object.keys(errors).length) return { ok: false, errors };

  return {
    ok: true,
    feedback: {
      about: about as Feedback["about"],
      rating,
      name: name || null,
      email: email || null,
      message,
    },
  };
}
