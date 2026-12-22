"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";

import { fillText, HOUSE_TEXTS, type VisitorFamily } from "@/lib/checks/catalog";
import { HEIGHT, ROOMS, settle, under, WIDTH, ZOOM, zoomOn, type Guest, type Room } from "@/lib/house/layout";

type Renderer = typeof import("@/lib/house/render");

export type HouseGuest = Guest & { label: string };
/** What the card under the house says of a family, with its portrait. */
export type Families = Partial<Record<VisitorFamily, { label: string; does: string; portrait: string }>>;

const seconds = new Intl.NumberFormat("it-IT", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const BUTTON = "min-h-11 cursor-pointer px-4 text-sm font-medium transition-colors";
const FULL_VIEW = { x: 0, y: 0 };

/**
 * The house of "Chi entra" (M9, docs/DESIGN.md "La casa"). It opens as a still picture made by the
 * server; the drawing code loads only when someone asks for the arrivals or picks a visitor.
 * The list under it says the same things in words.
 */
export function VisitorsHouse({ src, guests, left, families }: { src: string; guests: HouseGuest[]; left: VisitorFamily[]; families: Families }) {
  const [stay] = useState(() => settle(guests, left));
  const { figures, duration } = stay;
  const [renderer, setRenderer] = useState<Renderer>();
  const [time, setTime] = useState(duration);
  const [playing, setPlaying] = useState(false);
  const [played, setPlayed] = useState(false);
  const [still, setStill] = useState(false);
  const [selected, setSelected] = useState<number>();
  const [room, setRoom] = useState<Room>();
  const canvas = useRef<HTMLCanvasElement>(null);
  const running = playing && time < duration;

  // If the code does not arrive, the picture stays and the list has everything.
  const load = async () => {
    if (renderer) return true;
    try {
      const loaded = await import("@/lib/house/render");
      setRenderer(loaded);
      return true;
    } catch {
      return false;
    }
  };

  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!renderer || !context) return;
    // At the end everybody is in, also when there is no replay.
    const frame = renderer.renderHouse(stay, { time: time < duration ? time : undefined, selected, still });
    context.putImageData(new ImageData(frame.rgba(), WIDTH, HEIGHT), 0, 0);
  }, [renderer, stay, duration, time, selected, still]);

  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    let request = requestAnimationFrame(function tick(now) {
      // A tab left in the background does not jump ahead.
      const elapsed = Math.min(50, now - last);
      last = now;
      setTime((current) => Math.min(duration, current + elapsed));
      request = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(request);
  }, [running, duration]);

  const toggle = async () => {
    if (running) return setPlaying(false);
    if (!(await load())) return;
    setStill(matchMedia("(prefers-reduced-motion: reduce)").matches);
    if (time >= duration) setTime(0);
    setPlayed(true);
    setPlaying(true);
  };

  const pick = (event: MouseEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const [x, y] = [((event.clientX - box.left) * WIDTH) / box.width, ((event.clientY - box.top) * HEIGHT) / box.height];
    const present = figures.filter(({ start }) => time >= duration || time >= start);
    const found = under(present, x, y);
    if (found.figure) {
      setSelected(found.figure.index);
      void load();
    } else setRoom(room ? undefined : found.room);
  };

  const view = room ? zoomOn(room) : FULL_VIEW;
  const arrived = figures.findLast(({ start }) => time >= start);
  const clock = `${seconds.format((guests[arrived?.index ?? -1]?.arrival ?? 0) / 1000)} s`;
  const guest = selected === undefined ? undefined : guests[selected];
  const family = guest && families[guest.family];
  const occupied = ROOMS.filter((name) => figures.some((figure) => figure.room === name));
  const outside = guests.length - figures.length;
  const changed = left.length > 0 || guests.some(({ isNew }) => isNew);
  const alt = guests.length === 0 ? HOUSE_TEXTS.altEmpty : guests.length === 1 ? HOUSE_TEXTS.altOne : fillText(HOUSE_TEXTS.alt, { count: String(figures.length) });
  const size = { width: WIDTH, height: HEIGHT };

  return (
    <div className="flex flex-col gap-3">
      <div className="pixel-frame bg-surface-raised">
        <div className="overflow-hidden">
          {/* A pointer shortcut: rooms have their buttons below, visitors their line in the list. */}
          <div
            onClick={pick}
            className="relative cursor-pointer transition-transform duration-300 ease-reveal"
            style={{
              transformOrigin: "0 0",
              transform: room ? `scale(${ZOOM}) translate(${(-view.x / WIDTH) * 100}%, ${(-view.y / HEIGHT) * 100}%)` : "none",
            }}
          >
            {/* A small indexed PNG made for this report: next/image would only add a second function call. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt={alt} {...size} loading="lazy" decoding="async" className="pixelated block h-auto w-full" />
            <canvas ref={canvas} {...size} aria-hidden="true" className={`pixelated absolute inset-0 size-full ${renderer ? "" : "invisible"}`} />
          </div>
        </div>

        {duration > 0 && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 p-3">
            <button type="button" onClick={toggle} className={`${BUTTON} w-full bg-fill-accent text-on-accent hover:bg-fill-accent-hover sm:w-auto`}>
              {running ? HOUSE_TEXTS.pause : time < duration ? HOUSE_TEXTS.resume : played ? HOUSE_TEXTS.replay : HOUSE_TEXTS.play}
            </button>
            <input
              type="range"
              min={0}
              max={Math.ceil(duration)}
              step={10}
              value={Math.round(time)}
              aria-label={HOUSE_TEXTS.time}
              aria-valuetext={clock}
              onChange={({ target }) => {
                const next = target.valueAsNumber;
                setPlaying(false);
                setPlayed(true);
                setTime(Math.min(duration, next));
                void load();
              }}
              className="h-11 min-w-0 flex-1 cursor-pointer accent-fill-accent"
            />
            <span aria-hidden="true" className="w-12 text-right font-mono text-sm text-ink-muted tabular-nums">
              {clock}
            </span>
          </div>
        )}
      </div>

      {occupied.length > 0 && (
        <div role="group" aria-label={HOUSE_TEXTS.zoom} className="flex flex-wrap gap-2">
          {[undefined, ...occupied].map((name) => (
            <button
              key={name ?? "whole"}
              type="button"
              aria-pressed={room === name}
              onClick={() => setRoom(name)}
              className={`${BUTTON} rounded-lg border border-edge text-ink-muted hover:text-ink aria-pressed:border-fill-accent aria-pressed:text-ink`}
            >
              {name ? HOUSE_TEXTS.rooms[name] : HOUSE_TEXTS.whole}
            </button>
          ))}
        </div>
      )}

      {guests.length > 0 && (
        <div aria-live="polite" className="flex min-h-24 items-center gap-4 text-sm">
          {guest && family && selected !== undefined ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={family.portrait} alt="" className="pixelated h-20 w-20 shrink-0 bg-surface-raised object-contain p-1" />
              <div className="flex min-w-0 flex-col items-start gap-1">
                <p>
                  <span className="text-base font-medium wrap-anywhere">{guest.label}</span> <span className="text-ink-muted">{family.label}</span>
                </p>
                <p className="text-ink-muted">{family.does}</p>
                <a
                  href={`#visitor-${selected + 1}`}
                  onClick={() => document.querySelector<HTMLDetailsElement>(`#visitor-${selected + 1} details`)?.setAttribute("open", "")}
                  className="text-ink-accent underline underline-offset-4"
                >
                  {HOUSE_TEXTS.card}
                </a>
              </div>
            </>
          ) : (
            <p className="max-w-text text-ink-muted">
              {HOUSE_TEXTS.hint} {HOUSE_TEXTS.luggage}
            </p>
          )}
        </div>
      )}
      {changed && <p className="max-w-text text-sm text-ink-muted">{HOUSE_TEXTS.guestsChanged}</p>}
      {outside > 0 && <p className="text-sm text-ink-muted">{fillText(HOUSE_TEXTS.full, { count: String(outside) })}</p>}
    </div>
  );
}
