// add-cybersecurity-fixture: intentionally vulnerable
"use client";

// A secret-named variable is exposed to the browser bundle via the NEXT_PUBLIC_ prefix.
const adminSecret = process.env.NEXT_PUBLIC_ADMIN_SECRET;
// A server-only variable is read in a Client Component. Next.js leaves it undefined in the browser.
const stripeKey = process.env.STRIPE_SECRET_KEY;

export function Widget() {
  return <p>{adminSecret ? "admin" : "guest"} {stripeKey ? "keyed" : "unkeyed"}</p>;
}
