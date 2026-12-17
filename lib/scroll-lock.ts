import { useEffect } from "react";

let locks = 0;
let restore = () => {};

/** Holds the page still behind an overlay; returns the release. Safe to nest. */
function lockPageScroll() {
  locks += 1;
  if (locks === 1) {
    const { body, documentElement } = document;
    const { overflow, paddingRight } = body.style;
    // Space for the scrollbar that disappears, so the page does not jump sideways.
    const gap = window.innerWidth - documentElement.clientWidth;
    if (gap > 0) {
      body.style.paddingRight = `${parseFloat(getComputedStyle(body).paddingRight) + gap}px`;
    }
    body.style.overflow = "hidden";
    restore = () => {
      body.style.overflow = overflow;
      body.style.paddingRight = paddingRight;
    };
  }
  return () => {
    locks -= 1;
    if (locks === 0) restore();
  };
}

/**
 * For hand-made overlays and menus (photo viewers, portaled dropdowns): the page behind does not
 * scroll while `active`. Dialog, Sheet, Select and DropdownMenu already do this themselves.
 */
export function useScrollLock(active: boolean) {
  useEffect(() => (active ? lockPageScroll() : undefined), [active]);
}

/** True while any overlay holds the page (ours, or Radix through its body attribute). */
export function isPageScrollLocked() {
  return (
    document.body.hasAttribute("data-scroll-locked") ||
    getComputedStyle(document.body).overflowY === "hidden"
  );
}
