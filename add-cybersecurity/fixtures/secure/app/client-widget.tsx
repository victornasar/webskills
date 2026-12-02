"use client";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;

export function Widget() {
  return <p>{siteUrl ?? "unset"}</p>;
}
