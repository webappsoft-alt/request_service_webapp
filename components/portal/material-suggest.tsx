"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Loader2, PackageSearch } from "lucide-react";
import {
  suggestMaterials,
  type MaterialSuggestContext,
  type MaterialSuggestion,
  type MaterialSuggestResult,
} from "@/lib/api/material-pricing-client";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

const MIN_CHARS = 2;
const DEBOUNCE_MS = 180;

/** Props the wrapped input / textarea spreads (combobox semantics + keyboard handling). */
export type MaterialSuggestInputProps = {
  role: "combobox";
  autoComplete: "off";
  "aria-autocomplete": "list";
  "aria-expanded": boolean;
  "aria-controls": string;
  "aria-activedescendant"?: string;
  onInput: (event: { currentTarget: { value: string } }) => void;
  onFocus: () => void;
  onBlur: (event: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  onKeyDown: (event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
};

function scopeHeading(item: MaterialSuggestion, result: MaterialSuggestResult | null) {
  switch (item.scope) {
    case "subcategory":
      return item.subCategoryName || result?.context?.subCategoryName || "This service";
    case "category":
      return item.categoryName || result?.context?.categoryName || "This trade";
    case "estimate":
      return item.categoryName ? `${item.categoryName} · estimate trade` : "Estimate trade";
    case "other":
      return "Other trades";
    default:
      return "";
  }
}

/**
 * Material autocomplete around a description field (estimate builder, templates, Co-pilot drafts).
 * Free text is never blocked: suggestions only open while typing (≥ 2 characters), Enter / click
 * picks the highlighted one, Escape or leaving the field closes it. Suggestions are scoped to the
 * line's section, then the estimate's trade; other trades only fill a short list (labelled).
 */
export function MaterialSuggest({
  enabled,
  context,
  section = "",
  onPick,
  onBlur,
  className,
  children,
}: {
  /** Off for labour / equipment lines, locked rows and read-only views. */
  enabled: boolean;
  context?: MaterialSuggestContext | null;
  /** The line's section heading ("PLUMBING") — narrows suggestions to that trade first. */
  section?: string;
  onPick: (suggestion: MaterialSuggestion) => void;
  onBlur?: () => void;
  className?: string;
  children: (props: MaterialSuggestInputProps) => ReactNode;
}) {
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<MaterialSuggestResult | null>(null);
  /** The query `result` answers (a newer query shows "searching" over older rows). */
  const [resultQuery, setResultQuery] = useState("");
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState(-1);
  const contextKey = JSON.stringify(context || {});
  const contextRef = useRef(context);
  useEffect(() => {
    contextRef.current = context;
  });

  const trimmed = query.trim();
  const searching = enabled && open && trimmed.length >= MIN_CHARS;

  useEffect(() => {
    if (!searching) return;
    // Cleanup (new keystroke, trade change, close) drops this request's answer.
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setFailed(false);
      try {
        const next = await suggestMaterials(trimmed, contextRef.current, section);
        if (cancelled) return;
        setResult(next);
        setResultQuery(trimmed);
        setActive(-1);
      } catch {
        if (cancelled) return;
        setFailed(true);
        setResult(null);
        setResultQuery(trimmed);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searching, trimmed, section, contextKey]);

  const close = useCallback(() => {
    setOpen(false);
    setActive(-1);
    setLoading(false);
  }, []);

  const items = result?.items ?? [];
  const stale = resultQuery !== trimmed;
  const showMenu = searching;

  function pick(item: MaterialSuggestion) {
    close();
    setQuery("");
    onPick(item);
  }

  const inputProps: MaterialSuggestInputProps = {
    role: "combobox",
    autoComplete: "off",
    "aria-autocomplete": "list",
    "aria-expanded": showMenu,
    "aria-controls": listId,
    "aria-activedescendant": showMenu && active >= 0 ? `${listId}-${active}` : undefined,
    onInput: (event) => {
      if (!enabled) return;
      setQuery(event.currentTarget.value);
      setOpen(true);
    },
    onFocus: () => undefined,
    onBlur: () => {
      close();
      onBlur?.();
    },
    onKeyDown: (event) => {
      if (!showMenu) return;
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        if (!items.length) return;
        event.preventDefault();
        const step = event.key === "ArrowDown" ? 1 : -1;
        setActive((current) => {
          const next = current + step;
          if (next >= items.length) return 0;
          if (next < 0) return items.length - 1;
          return next;
        });
        return;
      }
      if (event.key === "Enter" && active >= 0 && items[active] && !stale) {
        event.preventDefault();
        pick(items[active]);
        return;
      }
    },
  };

  // Menu position: fixed under the field (portaled, so table cells / dialogs never clip it).
  const [menuStyle, setMenuStyle] = useState<CSSProperties | null>(null);
  const place = useCallback(() => {
    const root = rootRef.current;
    if (!root) return;
    const rect = root.getBoundingClientRect();
    const gap = 4;
    const below = window.innerHeight - rect.bottom - gap - 8;
    const above = rect.top - gap - 8;
    const openUp = below < 200 && above > below;
    setMenuStyle({
      position: "fixed",
      left: Math.max(8, Math.min(rect.left, window.innerWidth - Math.max(rect.width, 320) - 8)),
      width: Math.min(Math.max(rect.width, 320), 560),
      maxHeight: Math.max(140, Math.min(340, openUp ? above : below)),
      zIndex: 200000,
      pointerEvents: "auto",
      ...(openUp ? { bottom: window.innerHeight - rect.top + gap } : { top: rect.bottom + gap }),
    });
  }, []);
  useLayoutEffect(() => {
    if (showMenu) place();
  }, [showMenu, place, items.length]);
  useEffect(() => {
    if (!showMenu) return;
    window.addEventListener("resize", place);
    document.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      document.removeEventListener("scroll", place, true);
    };
  }, [showMenu, place]);

  // Escape closes only the list: caught on window (capture) before a surrounding dialog / sheet sees it.
  useEffect(() => {
    if (!showMenu) return;
    function onKey(event: globalThis.KeyboardEvent) {
      if (event.key !== "Escape") return;
      const root = rootRef.current;
      if (!root || !(document.activeElement instanceof Node) || !root.contains(document.activeElement)) return;
      event.stopPropagation();
      event.preventDefault();
      close();
    }
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [showMenu, close]);

  // Keep the highlighted row in view while arrowing.
  useEffect(() => {
    if (active < 0) return;
    document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, listId]);

  const menu =
    showMenu && menuStyle ? (
      <div
        // Same marker as SearchableSelect: dialogs / sheets don't treat a click here as "outside".
        data-searchable-select-menu=""
        data-material-suggest-menu=""
        style={menuStyle}
        className="flex flex-col overflow-hidden rounded-lg border border-input bg-popover text-popover-foreground shadow-lg"
        onMouseDown={(event) => event.preventDefault() /* keep focus in the field */}
      >
        <div className="flex items-center justify-between gap-2 border-b bg-muted/40 px-3 py-1.5 text-[11px] font-medium text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <PackageSearch className="size-3.5" aria-hidden />
            {result?.context?.categoryName && !stale
              ? `Materials · ${result.context.subCategoryName || result.context.categoryName}`
              : "Material suggestions"}
          </span>
          {loading || stale ? (
            <span className="inline-flex items-center gap-1" data-testid="material-suggest-loading">
              <Loader2 className="size-3 animate-spin" aria-hidden />
              Searching…
            </span>
          ) : (
            <span>↑↓ to choose · Enter to add</span>
          )}
        </div>
        <ul id={listId} role="listbox" aria-label="Material suggestions" className={cn("overflow-y-auto overscroll-contain py-1", stale && items.length && "opacity-60")}>
          {items.map((item, index) => {
            const heading = scopeHeading(item, result);
            const prevHeading = index > 0 ? scopeHeading(items[index - 1], result) : null;
            const priced = item.unitCost != null && item.unitCost > 0;
            return (
              <li key={`${item.name}-${index}`} role="presentation">
                {heading && heading !== prevHeading ? (
                  <div className={cn("px-3 pt-1.5 pb-0.5 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase", index > 0 && "mt-1 border-t pt-2")}>
                    {heading}
                  </div>
                ) : null}
                <div
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={index === active}
                  data-testid="material-suggestion"
                  className={cn(
                    "mx-1 flex cursor-pointer items-center gap-3 rounded-md px-2 py-1.5 text-sm",
                    index === active ? "bg-accent text-accent-foreground" : "hover:bg-muted",
                  )}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => pick(item)}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-foreground" title={item.name}>
                      {item.name}
                    </p>
                    {item.title && item.title.toLowerCase() !== item.name.toLowerCase() ? (
                      <p className="truncate text-[11px] text-muted-foreground" title={item.title}>
                        {item.brand ? `${item.brand} · ` : ""}
                        {item.title}
                      </p>
                    ) : null}
                  </div>
                  <div className="shrink-0 text-right">
                    {priced ? (
                      <>
                        <p className="text-sm font-semibold text-foreground tabular-nums">
                          {formatMoney(Number(item.unitCost))}
                          {item.unit ? <span className="text-[11px] font-normal text-muted-foreground"> / {item.unit}</span> : null}
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          {item.priceSource === "admin" ? "Set price" : "Catalog price"}
                          {item.zipCode ? ` · ${item.zipCode}` : ""}
                        </p>
                      </>
                    ) : (
                      <p className="text-[11px] text-muted-foreground">Price on select</p>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        {!items.length && !loading && !stale ? (
          <p className="px-3 py-2.5 text-xs text-muted-foreground">
            {failed ? "Couldn't load suggestions — keep typing; the price is checked when you leave the field." : "No saved material matches — keep typing your own description."}
          </p>
        ) : null}
        {!items.length && (loading || stale) ? (
          <div className="space-y-1.5 px-3 py-2.5" aria-hidden>
            {[0, 1, 2].map((row) => (
              <div key={row} className="flex items-center gap-3">
                <div className="h-3 flex-1 animate-pulse rounded bg-muted" />
                <div className="h-3 w-12 animate-pulse rounded bg-muted" />
              </div>
            ))}
          </div>
        ) : null}
      </div>
    ) : null;

  return (
    <div ref={rootRef} className={cn("relative w-full min-w-0", className)}>
      {children(inputProps)}
      {menu && typeof document !== "undefined" ? createPortal(menu, document.body) : null}
    </div>
  );
}
