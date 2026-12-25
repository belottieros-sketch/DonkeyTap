"use client";

import { KeyRound, ShieldAlert, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { toPublicTile } from "@/lib/screen-data";
import { EMBED_NAMES, type EmbedShape } from "@/lib/tiles/embed";

/*
 * Parti del T7 (passaggio da Linktree) che vivono nel telefono:
 * cartelle che si aprono sopra la schermata (L1), avvisi prima di aprire una
 * pagina o un'icona (L4), codice di una sola icona (L4) e lettore di video,
 * musica e prenotazioni (L3).
 */

/* ------------------------------------------------------------------------ */
/* L1: cartella                                                              */
/* ------------------------------------------------------------------------ */

export function FolderTile({
  title,
  glyph,
  label,
  items,
  highlight,
  warning,
  labels,
}: {
  title: string;
  glyph: ReactNode;
  label: ReactNode;
  /** Le icone della cartella, già disegnate. */
  items: { key: string; node: ReactNode }[];
  highlight?: "pulse" | "large" | null;
  /** Avviso (L4) da confermare prima di vedere le icone. */
  warning?: ReactNode;
  labels: { close: string; open: string };
}) {
  // Dove si apre la cartella: sopra tutta la schermata (la griglia che scorre di lato la taglierebbe).
  const [host, setHost] = useState<Element | null>(null);
  const open = host !== null;
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => {
    setHost(null);
    button.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  return (
    <>
      <button
        ref={button}
        type="button"
        className="dt-tile"
        data-tile-type="folder"
        data-highlight={highlight ?? undefined}
        aria-haspopup="dialog"
        aria-label={`${title} (${labels.open})`}
        data-ev="panel"
        onClick={(event) => setHost(event.currentTarget.closest(".dt-phone") ?? document.body)}
      >
        {glyph}
        {label}
      </button>
      {host
        ? createPortal(
        <div className="dt-folder-backdrop" onClick={close} data-testid="folder-sheet">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={id}
            className="dt-folder dt-glass"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 px-1">
              <h2 id={id} className="dt-break text-xl font-bold">
                {title}
              </h2>
              <button type="button" className="dt-folder-close" onClick={close} aria-label={labels.close} autoFocus>
                <X aria-hidden="true" className="size-5" />
              </button>
            </div>
            {warning ?? (
              <ul className="dt-grid dt-folder-grid">
                {items.map((item) => (
                  <li key={item.key}>{item.node}</li>
                ))}
              </ul>
            )}
          </div>
        </div>,
            host,
          )
        : null}
    </>
  );
}

/* ------------------------------------------------------------------------ */
/* L4: avviso per contenuti sensibili o per adulti                           */
/* ------------------------------------------------------------------------ */

export type WarningLabels = { title: string; body: string; yes: string; no: string };

const accepted = (key: string) => {
  try {
    return sessionStorage.getItem(`dt-cw:${key}`) === "1";
  } catch {
    return false;
  }
};

/**
 * `overlay`: sopra tutta la pagina (avviso del profilo). Altrimenti al posto
 * del contenuto, che compare dopo la conferma. La risposta vale per la visita.
 */
export function ContentGate({
  storageKey,
  labels,
  backHref,
  overlay = false,
  children,
}: {
  storageKey: string;
  labels: WarningLabels;
  /** Dove porta «No»; senza, torna alla pagina precedente. */
  backHref?: string;
  overlay?: boolean;
  children?: ReactNode;
}) {
  const [ok, setOk] = useState(false);
  const router = useRouter();
  useEffect(() => {
    // Risposta già data in questa visita (sessionStorage, solo nel browser).
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lettura una tantum della memoria del browser
    if (accepted(storageKey)) setOk(true);
  }, [storageKey]);

  if (ok) return <>{children}</>;
  const yes = () => {
    try {
      sessionStorage.setItem(`dt-cw:${storageKey}`, "1");
    } catch {}
    setOk(true);
  };
  const no = () => {
    if (backHref) router.push(backHref);
    else if (window.history.length > 1) window.history.back();
    else router.push("/");
  };
  const card = (
    <div
      className={overlay ? "dt-warning dt-glass" : "dt-warning dt-card"}
      role={overlay ? "dialog" : "region"}
      aria-modal={overlay ? true : undefined}
      aria-label={labels.title}
      data-testid="content-warning"
    >
      <ShieldAlert aria-hidden="true" className="size-9" />
      <h2 className="dt-break text-xl font-bold">{labels.title}</h2>
      <p className="dt-break leading-relaxed">{labels.body}</p>
      <div className="flex w-full flex-col gap-2">
        <button type="button" className="dt-button" onClick={yes} data-testid="warning-yes" autoFocus={overlay}>
          {labels.yes}
        </button>
        <button type="button" className="dt-button" data-variant="soft" onClick={no} data-testid="warning-no">
          {labels.no}
        </button>
      </div>
    </div>
  );
  return overlay ? <div className="dt-warning-backdrop">{card}</div> : card;
}

/* ------------------------------------------------------------------------ */
/* L4: codice di una sola icona                                              */
/* ------------------------------------------------------------------------ */

export type TileCodeLabels = {
  title: string;
  hint: string;
  code: string;
  submit: string;
  wrong: string;
  wait: string;
  error: string;
  open: string;
  newWindow: string;
  /** Con il segnaposto {service}. */
  embedFrom: string;
  embedOpen: string;
};

/** Dati dell'icona senza configurazione (la configurazione arriva col codice). */
export type CodedTile = { id: string; type: string; label: Record<string, string>; icon: string; color: string | null; title: string };

/** Contenuto dell'icona dopo il codice: pulsante Apri o lettore. */
function Unlocked({ tile, config, labels }: { tile: CodedTile; config: unknown; labels: TileCodeLabels }) {
  const open = toPublicTile({ id: tile.id, type: tile.type, label: tile.label, icon: tile.icon, color: tile.color, in_action_bar: false, config });
  if (!open) return <p role="status">{labels.error}</p>;
  const action = open.action;
  if (action.kind === "embed") {
    const name = EMBED_NAMES[action.provider];
    return (
      <div className="flex flex-col gap-2">
        <EmbedFrame src={action.src} shape={action.shape} title={tile.title || name} />
        <p className="text-center text-xs text-[var(--dt-muted)]">{labels.embedFrom.replace("{service}", name)}</p>
        <a href={action.url} target="_blank" rel="noopener noreferrer" className="dt-button" data-variant="soft">
          {labels.embedOpen.replace("{service}", name)}
          <span className="sr-only"> ({labels.newWindow})</span>
        </a>
      </div>
    );
  }
  if (action.kind === "external" || action.kind === "file") {
    const phoneOrMail = action.href.startsWith("tel:") || action.href.startsWith("mailto:");
    const internal = action.href.startsWith("/");
    return (
      <a
        href={action.href}
        className="dt-button"
        data-testid="panel-open"
        data-ev="link"
        data-ev-tile={tile.id}
        {...(phoneOrMail || internal ? {} : { target: "_blank", rel: "noopener noreferrer" })}
      >
        {labels.open}
        {phoneOrMail || internal ? null : <span className="sr-only"> ({labels.newWindow})</span>}
      </a>
    );
  }
  return null;
}

/**
 * L'icona arriva senza configurazione: il visitatore scrive il codice,
 * /api/tile-pin chiede a reveal_tile() la configurazione e `Unlocked` la
 * disegna (pulsante Apri o lettore). Il codice resta solo per la visita.
 */
export function TileCodeGate({
  slug,
  tile,
  labels,
}: {
  slug: string;
  tile: CodedTile;
  labels: TileCodeLabels;
}) {
  const tileId = tile.id;
  const key = `dt-tc:${slug}:${tileId}`;
  const [config, setConfig] = useState<unknown>(null);
  const [state, setState] = useState<"idle" | "busy" | "wrong" | "wait" | "error">("idle");

  const send = useCallback(
    async (pin: string): Promise<boolean> => {
      setState("busy");
      try {
        const response = await fetch("/api/tile-pin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ s: slug, t: tileId, p: pin }),
        });
        const data = (await response.json().catch(() => ({}))) as { status?: string; config?: unknown };
        if (data.status === "ok") {
          setConfig(data.config ?? {});
          setState("idle");
          try {
            sessionStorage.setItem(key, pin);
          } catch {}
          return true;
        }
        setState(response.status === 429 || data.status === "wait" ? "wait" : data.status === "wrong" ? "wrong" : "error");
      } catch {
        setState("error");
      }
      return false;
    },
    [slug, tileId, key],
  );

  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = sessionStorage.getItem(key);
    } catch {}
    if (!saved) return;
    const pin = saved;
    // Codice già scritto in questa visita: lo si riprova subito, fuori dal disegno.
    const timer = window.setTimeout(() => void send(pin), 0);
    return () => window.clearTimeout(timer);
  }, [key, send]);

  if (config !== null) return <Unlocked tile={tile} config={config} labels={labels} />;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const pin = String(new FormData(event.currentTarget).get("code") ?? "").trim();
    if (pin) void send(pin);
  }

  const message = state === "wrong" ? labels.wrong : state === "wait" ? labels.wait : state === "error" ? labels.error : null;
  return (
    <form className="dt-card flex flex-col gap-3 p-4" onSubmit={onSubmit} data-testid="tile-code">
      <p className="flex items-center gap-2 font-semibold">
        <KeyRound aria-hidden="true" className="size-5" />
        {labels.title}
      </p>
      <p className="text-sm text-[var(--dt-muted)]">{labels.hint}</p>
      <label className="flex flex-col gap-1 text-sm font-medium">
        {labels.code}
        <input
          name="code"
          className="dt-pin-input"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={20}
          required
          data-testid="tile-code-input"
        />
      </label>
      <button type="submit" className="dt-button" disabled={state === "busy"} data-testid="tile-code-submit">
        {labels.submit}
      </button>
      <p role="status" className="min-h-5 text-sm font-medium" data-testid="tile-code-note">
        {message}
      </p>
    </form>
  );
}

/* ------------------------------------------------------------------------ */
/* L3: lettore di video, musica e prenotazioni                               */
/* ------------------------------------------------------------------------ */

export function EmbedFrame({ src, shape, title }: { src: string; shape: EmbedShape; title: string }) {
  return (
    <div className="dt-embed" data-shape={shape} data-testid="embed-frame">
      <iframe
        src={src}
        title={title}
        loading="lazy"
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen; clipboard-write"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
      />
    </div>
  );
}
