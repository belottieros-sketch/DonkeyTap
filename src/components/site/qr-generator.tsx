"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";

import { normalizeQrLink, qrFileName } from "@/lib/site/qr-link";

/**
 * Generatore di QR gratuito (fase 3): tutto nel browser, il link non va al
 * server. QR fisso (contiene il link), correzione d'errore M, margine 4 moduli.
 */
export function QrGenerator({
  labels,
}: {
  labels: Record<
    | "label"
    | "placeholder"
    | "invalid"
    | "preview"
    | "empty"
    | "png"
    | "svg"
    | "fixed",
    string
  >;
}) {
  const [raw, setRaw] = useState("");
  const [result, setResult] = useState<{
    link: string;
    svg: string;
    png: string;
  } | null>(null);
  const link = normalizeQrLink(raw);
  const invalid = raw.trim() !== "" && !link;

  useEffect(() => {
    if (!link) return;
    let alive = true;
    const options = {
      errorCorrectionLevel: "M" as const,
      margin: 4,
      color: { dark: "#000000", light: "#ffffff" },
    };
    Promise.all([
      QRCode.toString(link, { ...options, type: "svg" }),
      QRCode.toDataURL(link, { ...options, width: 1024 }),
    ]).then(([svg, png]) => {
      if (alive) setResult({ link, svg, png });
    });
    return () => {
      alive = false;
    };
  }, [link]);

  const shown = link && result?.link === link ? result : null;
  const svgHref = shown
    ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(shown.svg)}`
    : "";

  return (
    <div className="site-qr" data-testid="qr-generator">
      <form
        className="site-qr-form"
        onSubmit={(event) => event.preventDefault()}
      >
        <label htmlFor="qr-link" className="font-semibold">
          {labels.label}
        </label>
        <input
          id="qr-link"
          type="url"
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={2000}
          value={raw}
          onChange={(event) => setRaw(event.target.value)}
          placeholder={labels.placeholder}
          aria-invalid={invalid || undefined}
          aria-describedby="qr-status"
          className="site-qr-input"
          data-testid="qr-input"
        />
        <p
          id="qr-status"
          role="status"
          className="site-name-status"
          data-status={invalid ? "invalid" : undefined}
        >
          {invalid ? labels.invalid : ""}
        </p>
      </form>
      <div className="site-qr-out">
        <div className="site-qr-preview" data-testid="qr-preview">
          {shown ? (
            // Immagine generata nel browser: niente next/image.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={shown.png}
              alt={labels.preview.replace("{link}", shown.link)}
              width={240}
              height={240}
            />
          ) : (
            <span className="site-small">{labels.empty}</span>
          )}
        </div>
        <div className="site-qr-actions">
          {shown ? (
            <>
              <a
                href={shown.png}
                download={qrFileName(shown.link, "png")}
                className="site-button"
                data-testid="qr-png"
              >
                {labels.png}
              </a>
              <a
                href={svgHref}
                download={qrFileName(shown.link, "svg")}
                className="site-button site-button-ghost"
                data-testid="qr-svg"
              >
                {labels.svg}
              </a>
            </>
          ) : null}
        </div>
        <p className="site-small">{labels.fixed}</p>
      </div>
    </div>
  );
}
