"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Search, X } from "lucide-react";
import { getData } from "@/components/api/apiFuntions";
import { publicApi } from "@/components/api/ApiRoutesFile";
import { Container } from "@/components/layout/container";
import { Input } from "@/components/ui/input";
import { OptionSelect } from "@/components/ui/option-select";
import { parseLocationStates } from "@/lib/data/location-api";
import { publicPaths } from "@/lib/public-paths";

export type DirectoryState = {
  code: string;
  name: string;
  slug: string;
  cities: { city: string; slug: string }[];
};

const normalize = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const stateAnchor = (slug: string) => `state-${slug}`;
const pluralCities = (count: number) => `${count} ${count === 1 ? "city" : "cities"}`;

/** Mark the matched part of a name. */
function Highlight({ text, query }: { text: string; query: string }) {
  if (!query) return <>{text}</>;
  const index = text.toLowerCase().indexOf(query.toLowerCase());
  if (index < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, index)}
      <mark className="rounded-sm bg-primary/15 px-0.5 text-foreground">{text.slice(index, index + query.length)}</mark>
      {text.slice(index + query.length)}
    </>
  );
}

/** One state: name, code and count on the left; every city as a plain link on the right. */
function StateRow({
  state,
  totalCities,
  query,
  searching,
}: {
  state: DirectoryState;
  totalCities: number;
  query: string;
  searching: boolean;
}) {
  return (
    <li
      id={stateAnchor(state.slug)}
      className="grid scroll-mt-24 gap-2.5 py-5 md:grid-cols-[14rem_1fr] md:items-baseline md:gap-10"
    >
      <div className="flex items-baseline justify-between gap-3 md:block">
        <h2 className="text-base font-semibold tracking-tight sm:text-lg">
          <Link href={publicPaths.locationState(state.slug)} className="transition-colors hover:text-primary">
            <Highlight text={state.name} query={query} />
          </Link>
        </h2>
        <p className="shrink-0 text-xs text-muted-foreground sm:text-sm md:mt-0.5">
          <span className="font-medium text-foreground/70">{state.code}</span>
          <span aria-hidden="true"> · </span>
          {searching && state.cities.length !== totalCities
            ? `${state.cities.length} of ${pluralCities(totalCities)}`
            : pluralCities(totalCities)}
        </p>
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-2">
        {state.cities.map((city) => (
          <li key={city.slug}>
            <Link
              href={publicPaths.locationCity(state.slug, city.slug)}
              className="text-[0.9375rem] text-foreground/75 underline-offset-4 transition-colors hover:text-primary hover:underline"
            >
              <Highlight text={city.city} query={query} />
            </Link>
          </li>
        ))}
      </ul>
    </li>
  );
}

/**
 * /locations hub: states A–Z as open rows with soft dividers, instant search (state name, code or
 * city) and quick jumps by state or letter. The server renders every link (SEO); in the browser the
 * list is refreshed from the backend `GET public/locations`, so Admin → Locations changes (add,
 * rename, hide / show, remove) show without waiting for the page cache. If that request fails, the
 * server list stays.
 */
export function LocationsDirectory({ states: serverStates }: { states: DirectoryState[] }) {
  const [liveStates, setLiveStates] = useState<DirectoryState[] | null>(null);
  const states = liveStates ?? serverStates;
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const needle = normalize(deferredQuery);
  const rawNeedle = deferredQuery.trim();

  useEffect(() => {
    let cancelled = false;
    getData(publicApi.locations, undefined, { silent: true, force: true, token: null })
      .then((body) => {
        if (cancelled) return;
        const parsed = parseLocationStates(body);
        if (!parsed.length) return;
        setLiveStates(
          parsed.map((state) => ({
            code: state.code,
            name: state.name,
            slug: state.slug,
            cities: state.cities.map((city) => ({ city: city.city, slug: city.slug })),
          })),
        );
      })
      .catch(() => {
        // API down: keep the server-rendered list.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const totals = useMemo(() => {
    const map = new Map(states.map((state) => [state.slug, state.cities.length]));
    return { bySlug: map, cities: states.reduce((sum, state) => sum + state.cities.length, 0) };
  }, [states]);

  const visible = useMemo(() => {
    if (!needle) return states;
    return states.flatMap((state) => {
      const stateHit =
        normalize(state.name).includes(needle) || state.code.toLowerCase() === needle.replace(/\s/g, "");
      if (stateHit) return [state];
      const cities = state.cities.filter((city) => normalize(city.city).includes(needle));
      return cities.length ? [{ ...state, cities }] : [];
    });
  }, [needle, states]);

  const matchedCities = visible.reduce((sum, state) => sum + state.cities.length, 0);

  const letters = useMemo(() => {
    const map = new Map<string, string>();
    for (const state of states) {
      const letter = state.name[0]?.toUpperCase();
      if (letter && !map.has(letter)) map.set(letter, state.slug);
    }
    return [...map.entries()];
  }, [states]);

  const stateOptions = useMemo(
    () => states.map((state) => ({ value: state.slug, label: state.name })),
    [states],
  );

  const jumpTo = (slug: string) => {
    setQuery("");
    // Wait a frame so a cleared search renders every state before scrolling.
    requestAnimationFrame(() => {
      document.getElementById(stateAnchor(slug))?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  return (
    <section className="pb-14 md:pb-16">
      <Container>
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <label className="relative flex-1 md:max-w-xl">
            <span className="sr-only">Search states and cities</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search a city or state, e.g. Denver, Texas, NH"
              autoComplete="off"
              className="h-11 pr-10 pl-9 [&::-webkit-search-cancel-button]:hidden"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            ) : null}
          </label>
          <div className="md:w-60">
            <OptionSelect
              aria-label="Jump to a state"
              placeholder="Jump to a state"
              value=""
              onValueChange={(slug) => slug && jumpTo(slug)}
              options={stateOptions}
              className="h-11"
            />
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-3 border-b border-border-soft pb-4 sm:flex-row sm:items-center sm:justify-between">
          <nav aria-label="States by letter" className="-mx-1 flex flex-wrap gap-x-0.5 gap-y-1 px-1">
            {letters.map(([letter, slug]) => (
              <button
                key={letter}
                type="button"
                onClick={() => jumpTo(slug)}
                className="inline-flex size-7 items-center justify-center rounded-md text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-primary"
              >
                {letter}
              </button>
            ))}
          </nav>
          <p className="shrink-0 text-sm text-muted-foreground" aria-live="polite">
            {needle
              ? `${matchedCities} ${matchedCities === 1 ? "city" : "cities"} in ${visible.length} ${
                  visible.length === 1 ? "state" : "states"
                } match “${rawNeedle}”`
              : `${states.length} states · ${totals.cities} cities`}
          </p>
        </div>

        {visible.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-5 py-16 text-center">
            <p className="text-base font-semibold">No city or state matches “{rawNeedle}”</p>
            <p className="max-w-md text-sm text-muted-foreground">
              Check the spelling, or try the state name. We add new cities often.
            </p>
            <button
              type="button"
              onClick={() => setQuery("")}
              className="mt-2 text-sm font-medium text-primary transition-colors hover:text-primary/80"
            >
              Show all locations
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-border-soft">
            {visible.map((state) => (
              <StateRow
                key={state.slug}
                state={state}
                totalCities={totals.bySlug.get(state.slug) ?? state.cities.length}
                query={needle ? rawNeedle : ""}
                searching={Boolean(needle)}
              />
            ))}
          </ul>
        )}
      </Container>
    </section>
  );
}
