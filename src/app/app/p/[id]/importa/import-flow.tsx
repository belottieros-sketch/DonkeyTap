"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";

import type { ImportItem } from "@/lib/editor/linktree";

import { confirmImport, previewImport, type ImportPreview } from "../../../import-actions";

type Labels = {
  url: string;
  placeholder: string;
  read: string;
  reading: string;
  found: string;
  truncated: string;
  folder: string;
  embed: string;
  adult: string;
  sensitive: string;
  note: string;
  confirm: string;
  adding: string;
};

/** Due passi (L12): si legge la pagina Linktree, poi si scelgono le icone da aggiungere. */
export function ImportFlow({ profileId, initialUrl, labels }: { profileId: string; initialUrl: string | null; labels: Labels }) {
  const [preview, read, reading] = useActionState(previewImport.bind(null, profileId), null as ImportPreview);
  // Link arrivato dalla registrazione: si legge una volta sola, senza toccare niente.
  const started = useRef(false);
  useEffect(() => {
    if (!initialUrl || started.current) return;
    started.current = true;
    const data = new FormData();
    data.set("url", initialUrl);
    startTransition(() => read(data));
  }, [initialUrl, read]);
  const [saved, save, saving] = useActionState(confirmImport.bind(null, profileId), null as ImportPreview);
  const items = preview?.items ?? [];

  const detail = (item: ImportItem) => {
    const parts: string[] = [];
    if (item.kind === "folder") parts.push(labels.folder.replace("{count}", String(item.children.length)));
    else {
      if (item.kind === "embed") parts.push(labels.embed);
      else parts.push(item.url.replace(/^https:\/\//, ""));
      if (item.warning) parts.push(item.warning === "adult" ? labels.adult : labels.sensitive);
    }
    return parts.join(" · ");
  };

  return (
    <div className="flex flex-col gap-4">
      <form
        className="ed-card flex flex-col gap-3"
        data-testid="import-read"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          startTransition(() => read(data));
        }}
      >
        <label className="ed-field">
          {labels.url}
          <input className="ed-input" name="url" required inputMode="url" autoCapitalize="none" spellCheck={false} placeholder={labels.placeholder} defaultValue={initialUrl ?? ""} data-testid="import-url" />
        </label>
        {preview?.error ? (
          <p className="ed-message" data-kind="error" role="alert" data-testid="form-error">
            {preview.error}
          </p>
        ) : null}
        <button type="submit" className="ed-button" disabled={reading} aria-busy={reading}>
          {reading ? labels.reading : labels.read}
        </button>
      </form>

      {items.length ? (
        <form
          className="ed-card flex flex-col gap-3"
          data-testid="import-pick"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            startTransition(() => save(data));
          }}
        >
          <h2 className="font-semibold" role="status">
            {labels.found.replace("{count}", String(items.length)).replace("{title}", preview?.title ?? "")}
          </h2>
          {preview?.truncated ? <p className="ed-hint">{labels.truncated}</p> : null}
          <input type="hidden" name="items" value={JSON.stringify(items)} />
          <ul className="flex flex-col divide-y divide-line">
            {items.map((item, index) => (
              <li key={index}>
                <label className="ed-check items-start py-2">
                  <input type="checkbox" name="pick" value={index} defaultChecked data-testid="import-item" />
                  <span className="min-w-0">
                    <span className="block font-medium">{item.label}</span>
                    <span className="block truncate text-sm text-muted">{detail(item)}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <p className="ed-hint">{labels.note}</p>
          {saved?.error ? (
            <p className="ed-message" data-kind="error" role="alert" data-testid="form-error">
              {saved.error}
            </p>
          ) : null}
          <button type="submit" className="ed-button" disabled={saving} aria-busy={saving} data-testid="import-confirm">
            {saving ? labels.adding : labels.confirm}
          </button>
        </form>
      ) : null}
    </div>
  );
}
