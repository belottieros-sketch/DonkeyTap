"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { TileIcon } from "@/components/phone-screen/tile-icon";

export type NavItem = { key: string; href: string; title: string; text: string; icon: string; external?: boolean };
export type NavGroup = { key: string; label: string; items: NavItem[] };

/**
 * Menu in alto da computer, a tendine come i siti di prodotto (decisione di
 * Eros del 2026-12-24, ispirato a Linktree): ogni voce ha titolo e una riga di
 * spiegazione. Si apre al passaggio del mouse o al tocco; si chiude con Esc,
 * toccando fuori o scegliendo una voce. Su telefono c'è la tendina in shell.tsx.
 */
export function MegaNav({ groups, links }: { groups: NavGroup[]; links: { key: string; href: string; label: string; external?: boolean }[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const root = useRef<HTMLUListElement>(null);
  // Col mouse la tendina è già aperta dal passaggio: il clic non deve chiuderla.
  const pointer = useRef<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(null);
    };
    const onDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  return (
    <ul className="site-nav-links" ref={root}>
      {groups.map((group) => {
        const expanded = open === group.key;
        return (
          <li
            key={group.key}
            className="site-mega-item"
            onPointerEnter={(event) => event.pointerType === "mouse" && setOpen(group.key)}
            onPointerLeave={(event) => event.pointerType === "mouse" && setOpen((current) => (current === group.key ? null : current))}
          >
            <button
              type="button"
              className="site-nav-link site-mega-toggle"
              aria-expanded={expanded}
              aria-controls={`site-mega-${group.key}`}
              onPointerDown={(event) => {
                pointer.current = event.pointerType;
              }}
              onClick={() => {
                const mouse = pointer.current === "mouse";
                pointer.current = null;
                setOpen(expanded && !mouse ? null : group.key);
              }}
              data-testid={`site-mega-${group.key}`}
            >
              {group.label}
              <span aria-hidden="true" className="site-mega-caret" />
            </button>
            <div id={`site-mega-${group.key}`} className="site-mega" hidden={!expanded}>
              <ul className="site-mega-grid">
                {group.items.map((item) => (
                  <li key={item.key}>
                    <NavLink item={item} className="site-mega-link" onClick={() => setOpen(null)}>
                      <span className="site-mega-icon" aria-hidden="true">
                        <TileIcon name={item.icon} className="size-5" colored />
                      </span>
                      <span className="min-w-0">
                        <span className="site-mega-title">
                          {item.title}
                          {item.external ? <span aria-hidden="true"> ↗</span> : null}
                        </span>
                        <span className="site-mega-text">{item.text}</span>
                      </span>
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          </li>
        );
      })}
      {links.map((link) => (
        <li key={link.key}>
          {link.external ? (
            <a href={link.href} target="_blank" rel="noopener" className="site-nav-link" data-testid={`site-nav-${link.key}`}>
              {link.label}
              <span aria-hidden="true"> ↗</span>
            </a>
          ) : (
            <Link href={link.href} className="site-nav-link">
              {link.label}
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Voce del menu: le pagine del sito con Link, i siti esterni (Donkey Lab) in una scheda nuova. */
export function NavLink({ item, className, onClick, children }: { item: NavItem; className?: string; onClick?: () => void; children: ReactNode }) {
  if (item.external)
    return (
      <a href={item.href} className={className} onClick={onClick} target="_blank" rel="noopener" data-testid={`site-nav-${item.key}`}>
        {children}
      </a>
    );
  return (
    <Link href={item.href} className={className} onClick={onClick} data-testid={`site-nav-${item.key}`}>
      {children}
    </Link>
  );
}
