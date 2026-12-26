"use client";
import { useEffect } from "react";
// Lets the [data-reveal] sections still below the screen come in, once each,
// when the reader gets to them (.rise in base.css). Content is visible unless
// this effect hid it, so no script or a broken one loses nothing.
export function Reveal() {
  useEffect(() => {
    const below = [
      ...document.querySelectorAll<HTMLElement>("[data-reveal]"),
    ].filter((el) => el.getBoundingClientRect().top > innerHeight);
    const show = (el: HTMLElement) => {
      el.dataset.reveal = "";
      observer.unobserve(el);
    };
    const observer = new IntersectionObserver(
      (entries) =>
        entries
          .filter((e) => e.isIntersecting)
          .forEach((e) => show(e.target as HTMLElement)),
      // The huge top margin also counts what a fast scroll has jumped over.
      { rootMargin: "1000000px 0px -10% 0px" },
    );
    for (const el of below) {
      el.dataset.reveal = "wait";
      observer.observe(el);
    }
    return () => below.forEach(show);
  }, []);
  return null;
}
