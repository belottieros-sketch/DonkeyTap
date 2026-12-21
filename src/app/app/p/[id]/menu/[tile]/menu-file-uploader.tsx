"use client";

import { useRef, useState } from "react";

import { createBrowserSessionClient } from "@/lib/supabase/browser-client";

import { setItemPhoto, setMenuPdf } from "../../../../menu-actions";

export type UploaderLabels = Record<"choose" | "uploading" | "remove" | "hint" | "tooBig" | "type" | "error" | "open", string>;

const MAX_PHOTO_INPUT = 15 * 1024 * 1024;
const MAX_PDF = 10 * 1024 * 1024;
const PHOTO_SIDE = 800;

/** Foto del piatto ridotta nel telefono: lato lungo 800 px, WebP (o PNG). */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, PHOTO_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.82));
  if (blob && blob.type === "image/webp") return blob;
  const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!png) throw new Error("toBlob");
  return png;
}

const randomName = () => Math.random().toString(36).slice(2, 12).padEnd(6, "0");

/**
 * Foto di un piatto (bucket menu-photos) o menù in PDF (menu-files, R2): il
 * file va nello Storage dal browser con la sessione dell'utente (le regole
 * controllano la cartella del profilo), poi il server salva il percorso.
 */
export function MenuFileUploader({
  mode,
  profileId,
  tileId,
  itemId,
  currentUrl,
  supabaseUrl,
  publishableKey,
  labels,
}: {
  mode: "photo" | "pdf";
  profileId: string;
  tileId: string;
  itemId?: string;
  currentUrl: string | null;
  supabaseUrl: string;
  publishableKey: string;
  labels: UploaderLabels;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [current, setCurrent] = useState(currentUrl);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "error" | "ok"; text: string } | null>(null);
  const bucket = mode === "photo" ? "menu-photos" : "menu-files";

  const save = (path: string | null) =>
    mode === "photo" ? setItemPhoto(profileId, tileId, itemId ?? "", path) : setMenuPdf(profileId, tileId, path);

  async function upload(file: File) {
    setMessage(null);
    const types = mode === "photo" ? ["image/jpeg", "image/png", "image/webp"] : ["application/pdf"];
    if (!types.includes(file.type)) return setMessage({ kind: "error", text: labels.type });
    if (file.size > (mode === "photo" ? MAX_PHOTO_INPUT : MAX_PDF)) return setMessage({ kind: "error", text: labels.tooBig });
    setBusy(true);
    try {
      const blob = mode === "photo" ? await shrink(file) : file;
      const ext = mode === "pdf" ? "pdf" : blob.type === "image/webp" ? "webp" : "png";
      const path = `${profileId}/${mode === "photo" ? "dish" : "menu"}-${randomName()}.${ext}`;
      const supabase = createBrowserSessionClient(supabaseUrl, publishableKey);
      const { error } = await supabase.storage.from(bucket).upload(path, blob, { contentType: blob.type, cacheControl: "31536000" });
      if (error) throw error;
      const result = await save(path);
      if (result?.error) throw new Error(result.error);
      setCurrent(`${supabaseUrl}/storage/v1/object/public/${bucket}/${path}`);
      setMessage(result?.ok ? { kind: "ok", text: result.ok } : null);
    } catch {
      setMessage({ kind: "error", text: labels.error });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function remove() {
    setBusy(true);
    const result = await save(null);
    setBusy(false);
    if (result?.error) setMessage({ kind: "error", text: result.error });
    else setCurrent(null);
  }

  return (
    <div className="flex flex-col gap-3" data-testid={`menu-${mode}-uploader`}>
      <div className="flex items-center gap-3">
        {mode === "photo" ? (
          current ? (
            // eslint-disable-next-line @next/next/no-img-element -- anteprima della foto appena caricata
            <img src={current} alt="" className="size-16 rounded-xl border border-line object-cover" data-testid="photo-preview" />
          ) : (
            <div aria-hidden="true" className="size-16 rounded-xl border border-dashed border-line" />
          )
        ) : null}
        <div className="flex flex-wrap items-center gap-3">
          <label className="ed-button" data-variant="soft" aria-busy={busy}>
            {busy ? labels.uploading : labels.choose}
            <input
              ref={input}
              type="file"
              accept={mode === "photo" ? "image/jpeg,image/png,image/webp" : "application/pdf"}
              className="sr-only"
              disabled={busy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void upload(file);
              }}
              data-testid={`menu-${mode}-input`}
            />
          </label>
          {mode === "pdf" && current ? (
            <a href={current} target="_blank" rel="noopener" className="text-sm font-semibold underline" data-testid="pdf-link">
              {labels.open}
            </a>
          ) : null}
          {current ? (
            <button type="button" className="min-h-11 text-left text-sm font-semibold text-error" onClick={() => void remove()} disabled={busy}>
              {labels.remove}
            </button>
          ) : null}
        </div>
      </div>
      <p className="ed-hint">{labels.hint}</p>
      {message ? (
        <p className="ed-message" data-kind={message.kind} role={message.kind === "error" ? "alert" : "status"} data-testid={`menu-${mode}-message`}>
          {message.text}
        </p>
      ) : null}
    </div>
  );
}
