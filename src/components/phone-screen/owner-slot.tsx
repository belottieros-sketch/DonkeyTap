"use client";

import { BarChart3, Check, ChevronDown, Inbox, LayoutGrid, LayoutList, Pencil, QrCode } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { checkHref, initials, type OwnerLabels, type OwnerPanel } from "@/lib/owner";

/*
 * Tasto del titolare nella barra (T6.1, docs/PIANO-T6.1.md). La schermata
 * pubblica è uguale per tutti e in cache: il tasto si chiede dopo il
 * caricamento, e solo se il browser ha una sessione. Il database risponde
 * solo ai membri dell'organizzazione; ai visitatori la barra resta com'è.
 */

function hasSession(): boolean {
  return document.cookie.split(";").some((part) => /^\s*sb-[^=]*-auth-token/.test(part));
}

export function OwnerSlot({
  slug,
  order,
  labels,
  demo,
  pad = false,
}: {
  slug: string;
  order: number;
  labels: OwnerLabels;
  /** Telefono d'esempio del sito: pannello finto, nessuna richiesta al server. */
  demo?: OwnerPanel;
  /** Azioni dispari: un posto vuoto a sinistra tiene il tasto al centro della barra. */
  pad?: boolean;
}) {
  const [fetched, setPanel] = useState<OwnerPanel | null>(null);
  // Nel telefono d'esempio il pannello segue l'esempio scelto (iniziali comprese).
  const panel = demo ?? fetched;
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const first = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (demo || !hasSession()) return;
    let alive = true;
    fetch(`/api/owner?s=${encodeURIComponent(slug)}`, { cache: "no-store", credentials: "same-origin" })
      .then((res) => (res.status === 200 ? (res.json() as Promise<OwnerPanel>) : null))
      .then((data) => {
        if (alive && data?.id) setPanel(data);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [slug, demo]);

  const close = useCallback(() => {
    setOpen(false);
    opener.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    first.current?.focus();
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  if (!panel) return null;
  const name = panel.name[panel.default_language] ?? Object.values(panel.name)[0] ?? "";
  const done = panel.checklist.filter((c) => c.done).length;
  const total = panel.checklist.length;
  const base = `/app/p/${panel.id}`;
  const fresh = panel.requests_new ?? 0;
  const options: { href: string; label: string; icon: ReactNode; testid: string }[] = [
    { href: base, label: labels.edit, icon: <Pencil aria-hidden="true" />, testid: "owner-edit" },
    { href: `${base}/icone`, label: labels.tiles, icon: <LayoutGrid aria-hidden="true" />, testid: "owner-tiles" },
    { href: `${base}/statistiche`, label: labels.stats, icon: <BarChart3 aria-hidden="true" />, testid: "owner-stats" },
    { href: `${base}/richieste`, label: fresh ? `${labels.requests} (${fresh})` : labels.requests, icon: <Inbox aria-hidden="true" />, testid: "owner-requests" },
    { href: `${base}/qr`, label: labels.qr, icon: <QrCode aria-hidden="true" />, testid: "owner-qr" },
    { href: "/app", label: labels.pages, icon: <LayoutList aria-hidden="true" />, testid: "owner-pages" },
  ];

  return (
    <>
    {pad ? <li aria-hidden="true" className="min-w-0 flex-1" style={{ order: -2 }} /> : null}
    <li className="dt-owner-slot" style={{ order }}>
      <button
        ref={opener}
        type="button"
        onClick={() => setOpen(true)}
        className="dt-owner"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={fresh ? `${labels.open} · ${labels.requests} (${fresh})` : labels.open}
        data-testid="owner-button"
      >
        {fresh ? (
          <span className="dt-owner-badge" aria-hidden="true" data-testid="owner-badge">
            {fresh > 99 ? "99+" : fresh}
          </span>
        ) : null}
        {panel.logo ? (
          // eslint-disable-next-line @next/next/no-img-element -- logo del titolare dallo Storage
          <img src={panel.logo} alt="" className="dt-owner-logo" />
        ) : (
          <span className="dt-owner-initials">{initials(name)}</span>
        )}
      </button>
      {open ? (
        <div className="dt-sheet-backdrop" onClick={close}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="dt-owner-title"
            className="dt-sheet dt-owner-sheet"
            data-testid="owner-sheet"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="dt-owner-title" className="dt-break text-xl font-bold">
                {labels.title}
              </h2>
              <button type="button" onClick={close} className="dt-sheet-close">
                {labels.close}
              </button>
            </div>

            {done < total ? (
              <details className="dt-start" data-testid="owner-start">
                <summary>
                  <span className="flex items-center justify-between gap-2">
                    <b>{labels.start}</b>
                    <span className="dt-start-count">
                      {done}/{total}
                      <ChevronDown aria-hidden="true" className="dt-start-chevron size-4" />
                    </span>
                  </span>
                  <span className="dt-start-bar" aria-hidden="true">
                    {panel.checklist.map((c) => (
                      <i key={c.key} data-done={c.done || undefined} />
                    ))}
                  </span>
                </summary>
                <ul>
                  {panel.checklist.map((c) => (
                    <li key={c.key}>
                      <a href={checkHref(panel.id, c.key)} className="dt-start-item" data-done={c.done || undefined} data-testid={`owner-check-${c.key}`}>
                        <span className="dt-start-tick" aria-hidden="true">
                          {c.done ? <Check className="size-4" /> : null}
                        </span>
                        <span>{labels.checks[c.key]}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}

            <p className="dt-owner-week" data-testid="owner-week">
              {labels.week.replace("{scan}", String(panel.week.scan)).replace("{taps}", String(panel.week.taps))}
            </p>

            <nav className="dt-owner-grid">
              {options.map((option, index) => (
                <a key={option.testid} ref={index === 0 ? first : undefined} href={option.href} className="dt-owner-option" data-testid={option.testid}>
                  {option.icon}
                  <span>{option.label}</span>
                </a>
              ))}
            </nav>
          </div>
        </div>
      ) : null}
    </li>
    </>
  );
}
