"use client";

import { useState } from "react";
import { Copy, Share2 } from "lucide-react";

/** Testo da copiare (codice o link) con Copia e, se il telefono lo permette, Condividi. */
export function CopyText({
  value,
  labels,
  testId,
  share = false,
}: {
  value: string;
  labels: { copy: string; copied: string; share?: string };
  testId?: string;
  share?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const canShare = share && typeof navigator !== "undefined" && "share" in navigator;
  return (
    <div className="flex flex-col gap-2">
      <code className="rounded-xl bg-surface px-3 py-2 text-base font-semibold break-all" data-testid={testId}>
        {value}
      </code>
      <div className="flex gap-2">
        <button
          type="button"
          className="ed-button flex-1"
          data-variant="soft"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(value);
              setCopied(true);
            } catch {
              setCopied(false);
            }
          }}
        >
          <Copy aria-hidden="true" className="size-4" />
          {copied ? labels.copied : labels.copy}
        </button>
        {canShare && labels.share ? (
          <button
            type="button"
            className="ed-button flex-1"
            data-variant="soft"
            onClick={() => navigator.share({ url: value }).catch(() => {})}
          >
            <Share2 aria-hidden="true" className="size-4" />
            {labels.share}
          </button>
        ) : null}
      </div>
    </div>
  );
}
