"use client";

import Link from "next/link";
import { useState } from "react";

import {
  bestYearlySaving,
  formatPrice,
  planCurrencies,
  type KnownPlan,
  type Plan,
} from "@/lib/site/plans";

export type PlanText = {
  name: string;
  /** «Gratis» o «Su richiesta»; vuoto per i piani con prezzo. */
  price?: string;
  note: string;
  /** «Tutto il Pro, più:» per i piani che ne contengono un altro. */
  intro?: string;
  items: string[];
  cta: { label: string; href: string };
};

export type PlansLabels = {
  billing: string;
  yearly: string;
  monthly: string;
  /** Con {n}: «−17%». */
  save: string;
  currency: string;
  perMonth: string;
  billedYearly: string;
  billedMonthly: string;
  vat: string;
  vatNote: string;
  noPrice: string;
};

/**
 * Piani del sito (decisione di Eros del 2026-12-24): Free, Pro, Business,
 * Enterprise. Prezzi dal database, per valuta (la sceglie il visitatore) e
 * per modo di pagamento (annuale o mensile), IVA esclusa.
 */
export function PlanCards({
  plans,
  texts,
  labels,
  lang,
}: {
  plans: Plan[];
  texts: Record<KnownPlan, PlanText>;
  labels: PlansLabels;
  lang: string;
}) {
  const currencies = planCurrencies(plans);
  const [currency, setCurrency] = useState(currencies[0] ?? "EUR");
  const [yearly, setYearly] = useState(true);
  const saving = bestYearlySaving(plans, currency);

  return (
    <div className="site-plans-box">
      {currencies.length > 0 ? (
        <div className="site-plans-controls">
          <div role="group" aria-label={labels.billing} className="site-switch">
            <button type="button" aria-pressed={yearly} onClick={() => setYearly(true)} data-testid="billing-yearly">
              {labels.yearly}
              {saving > 0 ? <span className="site-switch-save">{labels.save.replace("{n}", String(saving))}</span> : null}
            </button>
            <button type="button" aria-pressed={!yearly} onClick={() => setYearly(false)} data-testid="billing-monthly">
              {labels.monthly}
            </button>
          </div>
          {currencies.length > 1 ? (
            <label className="site-currency">
              <span>{labels.currency}</span>
              <select value={currency} onChange={(event) => setCurrency(event.target.value)} data-testid="plan-currency">
                {currencies.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>
      ) : null}
      <div className="site-plans">
        {plans.map((plan) => {
          const text = texts[plan.key as KnownPlan];
          const price = plan.prices.find((p) => p.currency === currency);
          return (
            <article key={plan.key} className="site-card site-plan" data-plan={plan.key} data-testid={`plan-${plan.key}`}>
              <h3 className="site-h3">{text.name}</h3>
              {text.price ? (
                <p className={plan.contactOnly ? "site-plan-price site-plan-price-text" : "site-plan-price"} data-testid={`plan-${plan.key}-price`}>
                  {text.price}
                </p>
              ) : price ? (
                <>
                  <p className="site-plan-price" data-testid={`plan-${plan.key}-price`}>
                    {formatPrice(yearly ? price.yearly : price.monthly, currency, lang)}
                    <span className="site-plan-per"> {labels.perMonth}</span>
                  </p>
                  <p className="site-plan-billing">
                    {yearly ? labels.billedYearly : labels.billedMonthly} · {labels.vat}
                  </p>
                </>
              ) : (
                <p className="site-plan-price site-plan-price-text">{labels.noPrice}</p>
              )}
              <p className="site-small">{text.note}</p>
              {text.intro ? <p className="site-plan-intro">{text.intro}</p> : null}
              <ul className="site-plan-list">
                {text.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <Link
                href={text.cta.href}
                className={plan.key === "free" ? "site-button" : "site-button site-button-ghost"}
                data-testid={`plan-${plan.key}-cta`}
              >
                {text.cta.label}
              </Link>
            </article>
          );
        })}
      </div>
      <p className="site-small site-plans-vat" data-testid="plan-vat">
        {labels.vatNote}
      </p>
    </div>
  );
}
