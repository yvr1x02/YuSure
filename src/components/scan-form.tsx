"use client";

import { useActionState, useState } from "react";

import { scan, type ScanState } from "@/app/actions";
import { startWave } from "@/components/dot-field";
import { addressOf, RequestLog } from "@/components/request-log";
import { WaitingPanel } from "@/components/waiting-panel";

const initialState: ScanState = { status: "idle", address: "" };

/** The background's wave at a scan's sending, from the button that sent it (docs/DESIGN.md, "Lo sfondo"). */
export function waveFrom(event: Event) {
  const button = (event as SubmitEvent).submitter?.getBoundingClientRect();
  if (button) startWave(button.left + button.width / 2, button.top + button.height / 2);
  else startWave();
}

export function ScanForm() {
  const [state, formAction, pending] = useActionState(scan, initialState);
  // What was sent and when: the waiting screen shows the real address and the real seconds.
  const [sent, setSent] = useState<{ address?: URL; at: number }>({ at: 0 });

  let message = "";
  if (pending) message = "Analisi in corso: può richiedere fino a 30 secondi.";
  else if (state.status === "error") message = state.message;

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        setSent({ address: addressOf(String(new FormData(event.currentTarget).get("url") ?? "")), at: Date.now() });
        waveFrom(event.nativeEvent);
      }}
      noValidate
      className="flex flex-col gap-3"
    >
      <label htmlFor="url" className="font-medium">
        Indirizzo del sito
      </label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          id="url"
          name="url"
          type="text"
          inputMode="url"
          autoComplete="url"
          spellCheck={false}
          placeholder="trattoriadamario.it"
          defaultValue={state.address}
          aria-describedby="scan-message"
          className="min-h-12 flex-1 rounded-md border border-edge bg-surface px-4 text-base placeholder:text-ink-subtle"
        />
        <button
          type="submit"
          disabled={pending}
          className="min-h-12 rounded-lg bg-fill-accent px-6 font-medium text-on-accent transition-[background-color,translate] duration-(--duration-unhover) ease-state hover:bg-fill-accent-hover hover:duration-(--duration-hover) active:translate-y-px active:duration-0 disabled:cursor-wait disabled:opacity-70"
        >
          Analizza
        </button>
      </div>
      <p id="scan-message" role="status" className="min-h-6 text-ink-muted">
        {message}
      </p>
      {pending && sent.address && (
        <WaitingPanel since={sent.at}>
          <RequestLog address={sent.address} />
        </WaitingPanel>
      )}
    </form>
  );
}
