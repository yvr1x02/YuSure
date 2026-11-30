"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";

import { BACKGROUND_TEXTS } from "@/lib/checks/catalog";
import { brightnessAt, gapFor, heightAt, isLit, LIT_HEIGHT, WAVE, type Wave } from "@/lib/dot-field";

const FPS = 30;
const MAX_PIXEL_RATIO = 2;
// Under the text column the dots keep `dot` and `dot-lit`, the colours the contrast test measures;
// in the side margins they take the bright pair. The wave shows in size and brightness.
// Steps, so a frame is a handful of fills, not one per dot. Sizes in CSS px.
const BASE_SIZE = 1.5;
const LIT_SIZE = 2;
const DIM_ALPHAS = [0.35, 0.55, 0.75, 1];
const BRIGHT_ALPHAS = [0.05, 0.07, 0.09, 0.11];
const BRIGHT_LIT_ALPHAS = [0.3, 0.5, 0.75];
// The margins brighten in two bands: half and full strength.
const BANDS = [0.5, 1];
const STORAGE_KEY = "yusure:background-paused";
const WAVE_EVENT = "yusure:wave";

/** A wave from (x, y), by default the middle of the screen: only at a scan's sending and its results' arrival. */
export function startWave(x = innerWidth / 2, y = innerHeight / 2) {
  window.dispatchEvent(new CustomEvent<{ x: number; y: number }>(WAVE_EVENT, { detail: { x, y } }));
}

// Set while a report waits for PageSpeed in this tab, so only a wait seen here ends with a wave.
let waitedHere = false;
export function markWaiting() {
  waitedHere = true;
}

/** Rendered once PageSpeed's results are in: the arrival wave, if this tab saw the wait. */
export function ArrivalWave() {
  useEffect(() => {
    if (!waitedHere) return;
    waitedHere = false;
    startWave();
  }, []);
  return null;
}

// The pause choice, remembered in the browser; in memory too, for when storage is blocked.
let pausedChoice: boolean | undefined;
const pauseListeners = new Set<() => void>();

function isPaused(): boolean {
  if (pausedChoice !== undefined) return pausedChoice;
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function setPausedChoice(paused: boolean) {
  pausedChoice = paused;
  try {
    localStorage.setItem(STORAGE_KEY, paused ? "1" : "0");
  } catch {
    // Storage blocked: the choice lasts until the page is closed.
  }
  pauseListeners.forEach((listener) => listener());
}

function onPauseChange(listener: () => void) {
  pauseListeners.add(listener);
  return () => pauseListeners.delete(listener);
}

/**
 * The background dot field (docs/DESIGN.md, "Lo sfondo") and its pause button: one canvas under
 * everything, at most 30 fps, stopped when the tab is hidden, the canvas is off screen, the user
 * paused it or prefers reduced motion (then a single still frame).
 */
export function DotField() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Animation time survives pausing, so the frame does not jump when it starts again.
  const clock = useRef(0);
  // The server does not know the choice: it renders the moving state, the browser corrects it.
  const paused = useSyncExternalStore(onPauseChange, isPaused, () => false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const style = getComputedStyle(document.documentElement);
    const dotColor = style.getPropertyValue("--color-dot");
    const litColor = style.getPropertyValue("--color-dot-lit");
    const brightColor = style.getPropertyValue("--color-dot-bright");
    const brightLitColor = style.getPropertyValue("--color-dot-lit-bright");
    const waves: Wave[] = [];
    let width = 0;
    let height = 0;
    let frame = 0;
    let last = 0;
    let onScreen = true;

    function draw() {
      const time = reduced.matches ? 0 : clock.current;
      const gap = gapFor(width);
      const dim = DIM_ALPHAS.map(() => new Path2D());
      const dimLit = new Path2D();
      const bright = BANDS.map(() => BRIGHT_ALPHAS.map(() => new Path2D()));
      const brightLit = BANDS.map(() => BRIGHT_LIT_ALPHAS.map(() => new Path2D()));
      const litSpan = 1 - LIT_HEIGHT;
      for (let y = gap / 2; y < height; y += gap) {
        for (let x = gap / 2; x < width; x += gap) {
          const h = heightAt(x, y, time, waves);
          const lit = isLit(h);
          const size = lit ? LIT_SIZE : BASE_SIZE;
          const shine = brightnessAt(x, width);
          let path: Path2D;
          if (shine === 0) {
            path = lit ? dimLit : dim[Math.min(DIM_ALPHAS.length - 1, Math.floor(h * DIM_ALPHAS.length))];
          } else {
            const band = shine < 1 ? 0 : 1;
            path = lit
              ? brightLit[band][Math.min(BRIGHT_LIT_ALPHAS.length - 1, Math.floor(((h - LIT_HEIGHT) / litSpan) * BRIGHT_LIT_ALPHAS.length))]
              : bright[band][Math.min(BRIGHT_ALPHAS.length - 1, Math.floor(h * BRIGHT_ALPHAS.length))];
          }
          path.rect(x - size / 2, y - size / 2, size, size);
        }
      }
      const c = context!;
      c.clearRect(0, 0, width, height);
      c.fillStyle = dotColor;
      dim.forEach((path, i) => {
        c.globalAlpha = DIM_ALPHAS[i];
        c.fill(path);
      });
      c.globalAlpha = 1;
      c.fillStyle = litColor;
      c.fill(dimLit);
      BANDS.forEach((strength, band) => {
        c.fillStyle = brightColor;
        bright[band].forEach((path, i) => {
          c.globalAlpha = BRIGHT_ALPHAS[i] * strength;
          c.fill(path);
        });
        c.fillStyle = brightLitColor;
        brightLit[band].forEach((path, i) => {
          c.globalAlpha = BRIGHT_LIT_ALPHAS[i] * strength;
          c.fill(path);
        });
      });
      c.globalAlpha = 1;
    }

    function tick(now: number) {
      frame = requestAnimationFrame(tick);
      if (now - last < 1000 / FPS - 2) return;
      clock.current += Math.min(now - last, 100);
      last = now;
      while (waves.length > 0 && clock.current - waves[0].at >= WAVE.life) waves.shift();
      draw();
    }

    function run() {
      cancelAnimationFrame(frame);
      frame = 0;
      if (paused || reduced.matches || document.hidden || !onScreen) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }

    function resize() {
      const ratio = Math.min(devicePixelRatio, MAX_PIXEL_RATIO);
      width = innerWidth;
      height = innerHeight;
      canvas!.width = Math.round(width * ratio);
      canvas!.height = Math.round(height * ratio);
      context!.setTransform(ratio, 0, 0, ratio, 0, 0);
      draw();
    }

    function onWave(event: Event) {
      // A stopped field stays still: no wave piles up for later.
      if (frame) waves.push({ ...(event as CustomEvent<{ x: number; y: number }>).detail, at: clock.current });
    }

    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      run();
    });
    const onMotionChange = () => {
      draw();
      run();
    };
    observer.observe(canvas);
    resize();
    run();
    addEventListener("resize", resize);
    addEventListener(WAVE_EVENT, onWave);
    document.addEventListener("visibilitychange", run);
    reduced.addEventListener("change", onMotionChange);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      removeEventListener("resize", resize);
      removeEventListener(WAVE_EVENT, onWave);
      document.removeEventListener("visibilitychange", run);
      reduced.removeEventListener("change", onMotionChange);
    };
  }, [paused]);

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="dot-field pointer-events-none fixed inset-0 -z-10 h-full w-full"
      />
      <button
        type="button"
        onClick={() => setPausedChoice(!paused)}
        aria-label={paused ? BACKGROUND_TEXTS.resume : BACKGROUND_TEXTS.pause}
        title={paused ? BACKGROUND_TEXTS.resume : BACKGROUND_TEXTS.pause}
        className="inline-flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm text-ink-muted transition-colors hover:bg-surface-raised hover:text-ink motion-reduce:hidden"
      >
        <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4" fill="currentColor">
          {paused ? <path d="M5 3.5v9l7-4.5z" /> : <path d="M4.5 3.5h2.5v9H4.5zM9 3.5h2.5v9H9z" />}
        </svg>
        <span aria-hidden="true">{BACKGROUND_TEXTS.pauseShort}</span>
      </button>
    </>
  );
}
