"use client";

import { useRef, useState } from "react";

import { createBrowserSessionClient } from "@/lib/supabase/browser-client";

import { setLogo } from "../../../actions";

export type LogoLabels = Record<"choose" | "uploading" | "remove" | "hint" | "tooBig" | "type" | "error", string>;

const MAX_INPUT = 15 * 1024 * 1024;
const SIZE = 512;

/** Riduce la foto a 512×512 (ritaglio centrale) in WebP, nel telefono. */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.85));
  if (blob && blob.type === "image/webp") return blob;
  const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!png) throw new Error("toBlob");
  return png;
}

/**
 * Logo del profilo: la foto va direttamente nello Storage dal browser, con la
 * sessione dell'utente (le regole RLS controllano la cartella del profilo);
 * poi il server salva il percorso.
 */
export function LogoUploader({
  profileId,
  currentUrl,
  supabaseUrl,
  publishableKey,
  labels,
}: {
  profileId: string;
  currentUrl: string | null;
  supabaseUrl: string;
  publishableKey: string;
  labels: LogoLabels;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState(currentUrl);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "error" | "ok"; text: string } | null>(null);

  async function upload(file: File) {
    setMessage(null);
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setMessage({ kind: "error", text: labels.type });
      return;
    }
    if (file.size > MAX_INPUT) {
      setMessage({ kind: "error", text: labels.tooBig });
      return;
    }
    setBusy(true);
    try {
      const blob = await shrink(file);
      const ext = blob.type === "image/webp" ? "webp" : "png";
      const path = `${profileId}/logo-${Math.random().toString(36).slice(2, 12).padEnd(6, "0")}.${ext}`;
      const supabase = createBrowserSessionClient(supabaseUrl, publishableKey);
      const { error } = await supabase.storage.from("logos").upload(path, blob, { contentType: blob.type, cacheControl: "31536000" });
      if (error) throw error;
      const result = await setLogo(profileId, path);
      if (result?.error) throw new Error(result.error);
      setPreview(`${supabaseUrl}/storage/v1/object/public/logos/${path}`);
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
    const result = await setLogo(profileId, null);
    setBusy(false);
    if (result?.error) setMessage({ kind: "error", text: result.error });
    else setPreview(null);
  }

  return (
    <div className="flex flex-col gap-3" data-testid="logo-uploader">
      <div className="flex items-center gap-3">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- anteprima del logo appena caricato
          <img src={preview} alt="" className="size-16 rounded-full border border-line object-cover" data-testid="logo-preview" />
        ) : (
          <div aria-hidden="true" className="size-16 rounded-full border border-dashed border-line" />
        )}
        <div className="flex flex-col gap-2">
          <label className="ed-button" data-variant="soft" aria-busy={busy}>
            {busy ? labels.uploading : labels.choose}
            <input
              ref={input}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              disabled={busy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void upload(file);
              }}
              data-testid="logo-input"
            />
          </label>
          {preview ? (
            <button type="button" className="text-left text-sm font-semibold text-error" onClick={() => void remove()} disabled={busy}>
              {labels.remove}
            </button>
          ) : null}
        </div>
      </div>
      <p className="ed-hint">{labels.hint}</p>
      {message ? (
        <p className="ed-message" data-kind={message.kind} role={message.kind === "error" ? "alert" : "status"} data-testid="logo-message">
          {message.text}
        </p>
      ) : null}
    </div>
  );
}
