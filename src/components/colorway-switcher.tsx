"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { cn } from "@/lib/cn";
import {
  COLORWAY_STORAGE_KEY,
  COLORWAYS,
  getColorway,
  parseColorway,
  type ColorwayId,
} from "@/lib/colorway";

const COLORWAY_CHANGE_EVENT = "avante-colorway-change";

function subscribeColorway(onChange: () => void) {
  window.addEventListener(COLORWAY_CHANGE_EVENT, onChange);
  return () => window.removeEventListener(COLORWAY_CHANGE_EVENT, onChange);
}

function getColorwayId(): ColorwayId {
  return parseColorway(document.documentElement.dataset.colorway);
}

function getServerColorway(): ColorwayId {
  return "core";
}

function apply(id: ColorwayId) {
  document.documentElement.dataset.colorway = id;
  window.dispatchEvent(new Event(COLORWAY_CHANGE_EVENT));
}

/**
 * Capsule switch for the site's accent channels.
 *
 * The choice lives on `<html data-colorway>` and in `localStorage`, the same
 * way the theme does, so both survive a reload and neither flashes: the
 * pre-paint script in the root layout writes the attribute before the first
 * frame. Selecting a capsule only repaints tokens — no component re-renders
 * for its data, and no layout shift.
 */
export function ColorwaySwitcher({ className }: { className?: string }) {
  const active = useSyncExternalStore(
    subscribeColorway,
    getColorwayId,
    getServerColorway,
  );
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const current = getColorway(active);

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: PointerEvent) {
      if (root.current?.contains(event.target as Node)) return;
      setOpen(false);
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    }

    // The pointerdown that opened the panel has already been dispatched, so the
    // outside-click listener is attached one frame later and cannot close the
    // panel on the same press.
    let armed = false;
    const frame = requestAnimationFrame(() => {
      document.addEventListener("pointerdown", onPointerDown);
      armed = true;
    });
    document.addEventListener("keydown", onKeyDown);

    return () => {
      cancelAnimationFrame(frame);
      if (armed) document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function choose(id: ColorwayId) {
    apply(id);
    setOpen(false);
    trigger.current?.focus();
    try {
      window.localStorage.setItem(COLORWAY_STORAGE_KEY, id);
    } catch {
      // Private mode: the capsule lasts this session only, like the theme.
    }
  }

  /**
   * Arrow keys walk the capsule list inside the open panel, so a keyboard
   * reader does not have to Tab through four buttons to compare swatches.
   * The move is focus, not selection: a capsule is applied by Enter or Space,
   * exactly like a pointer press.
   */
  function walkPanel(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const buttons = root.current?.querySelectorAll<HTMLButtonElement>(
      "#colorway-panel button",
    );
    if (!buttons || buttons.length === 0) return;
    const list = Array.from(buttons);
    const current = list.indexOf(document.activeElement as HTMLButtonElement);
    const step = event.key === "ArrowDown" ? 1 : -1;
    const next = list[(current + step + list.length) % list.length];
    next?.focus();
  }

  return (
    <div ref={root} className={cn("relative", className)}>
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="colorway-panel"
        aria-label={`Colourway: ${current.label}`}
        title={`Colourway: ${current.label}`}
        className="flex h-11 items-center gap-1.5 border border-bone/15 px-2 text-bone/60 transition-colors hover:border-bone/40 hover:text-bone sm:h-9 sm:px-2.5"
      >
        <span aria-hidden className="flex items-center gap-0.5">
          {current.swatches.map((swatch, index) => (
            <span
              key={index}
              className="block h-2 w-2 rounded-[1px]"
              style={{ backgroundColor: swatch }}
            />
          ))}
        </span>
        <span className="hidden text-[10px] tracking-[0.02em] text-bone/50 sm:inline">
          {String(COLORWAYS.findIndex((entry) => entry.id === active) + 1).padStart(2, "0")}
        </span>
      </button>

      {open && (
        <div
          id="colorway-panel"
          role="group"
          aria-label="Colourway capsules"
          onKeyDown={walkPanel}
          className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-[17.5rem] border border-bone/15 bg-ink-2 p-2 shadow-[0_18px_48px_-24px_rgba(0,0,0,0.9)]"
        >
          {COLORWAYS.map((colorway) => {
            const selected = colorway.id === active;
            return (
              <button
                key={colorway.id}
                type="button"
                onClick={() => choose(colorway.id)}
                aria-pressed={selected}
                className={cn(
                  "flex w-full items-start gap-3 border px-2.5 py-2 text-left transition-colors",
                  selected
                    ? "border-accent-1/50 bg-ink-3"
                    : "border-transparent hover:border-bone/20 hover:bg-ink-3",
                )}
              >
                <span aria-hidden className="mt-0.5 flex shrink-0 gap-0.5">
                  {colorway.swatches.map((swatch, index) => (
                    <span
                      key={index}
                      className="block h-4 w-2"
                      style={{ backgroundColor: swatch }}
                    />
                  ))}
                </span>
                <span className="min-w-0">
                  <span className="block text-[11px] leading-tight text-bone">
                    {colorway.label}
                  </span>
                  <span className="mt-1 block text-[10px] leading-snug text-bone/55">
                    {colorway.note}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
