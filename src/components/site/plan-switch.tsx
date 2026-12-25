"use client";

import { useState } from "react";

type Key = "free" | "pro" | "business";

export type PlanSwitchText = Record<Key, { name: string; note: string; items: string[] }>;

const KEYS: Key[] = ["free", "pro", "business"];

// Colori delle icone disegnate: solo forme, nessun marchio di terzi.
const TILES = ["#f97316", "#22c55e", "#3b82f6", "#ec4899", "#eab308", "#14b8a6", "#8b5cf6", "#ef4444", "#0ea5e9", "#84cc16", "#f43f5e", "#6366f1"];

/**
 * Interruttore dei piani in home (fase Estetica, scelta di Eros del
 * 2026-12-25): tocchi Free, Pro o Business e il telefono disegnato cambia,
 * mentre a fianco compaiono le funzioni di quel piano. Solo CSS: con «meno
 * movimento» cambia senza animazioni.
 */
export function PlanSwitch({ label, texts }: { label: string; texts: PlanSwitchText }) {
  const [plan, setPlan] = useState<Key>("free");
  const text = texts[plan];
  return (
    <div className="site-pswitch" data-plan={plan} data-testid="plan-switch">
      <div role="group" aria-label={label} className="site-pswitch-tabs">
        {KEYS.map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={plan === key}
            onClick={() => setPlan(key)}
            data-testid={`plan-switch-${key}`}
          >
            {texts[key].name}
          </button>
        ))}
      </div>
      <div className="site-pswitch-body">
        <div className="site-pswitch-stage" aria-hidden="true">
          {/* Business: altre due sedi dietro, come la vetrina. */}
          <div className="site-mini site-mini-back site-mini-left" />
          <div className="site-mini site-mini-back site-mini-right" />
          <div className="site-mini site-mini-front">
            <div className="site-mini-card" />
            <div key={plan} className="site-mini-grid">
              {TILES.map((color, i) => (
                <span key={i} style={{ background: color, animationDelay: `${i * 30}ms` }} />
              ))}
            </div>
            {/* Marchio originale di Eros, mai ridisegnato. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="site-mini-brand" src="/brand/donkeytap-negativo.svg" alt="" />
            <div className="site-mini-bar" />
          </div>
        </div>
        <div className="site-pswitch-info" aria-live="polite">
          <p className="site-pswitch-name">{text.name}</p>
          <p className="site-small">{text.note}</p>
          <ul key={plan} className="site-pswitch-list" data-testid="plan-switch-items">
            {text.items.map((item, i) => (
              <li key={item} style={{ animationDelay: `${i * 90}ms` }}>
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
