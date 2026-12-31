import Link from "next/link";

import type { Translator } from "@/lib/i18n/translator";

const ITEMS = [
  ["/app/admin", "overview"],
  ["/app/admin/clienti", "customers"],
  ["/app/admin/fatture", "invoices"],
  ["/app/admin/costi", "costs"],
  ["/app/admin/territori", "territories"],
  ["/app/admin/provvigioni", "commissions"],
  ["/app/admin/codici", "invites"],
  ["/app/admin/pagine", "pages"],
  ["/app/admin/partner", "partners"],
  ["/app/admin/bozze", "gifts"],
  ["/app/admin/segnalazioni", "reports"],
  ["/app/admin/licenze", "licences"],
  ["/app/admin/messaggi", "messages"],
  ["/app/admin/sito", "site"],
  ["/app/admin/registro", "log"],
  ["/app/admin/impostazioni", "settings"],
] as const;

/** Menù dell'area admin (T6): una riga che scorre di lato sul telefono. */
export function AdminNav({ t, current }: { t: Translator; current: string }) {
  return (
    <nav aria-label={t("editor.adm.nav.home")} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" data-testid="admin-nav">
      {ITEMS.map(([href, key]) => (
        <Link
          key={href}
          href={href}
          className="ed-button shrink-0 whitespace-nowrap"
          data-variant={href === current ? undefined : "soft"}
          aria-current={href === current ? "page" : undefined}
        >
          {t(`editor.adm.nav.${key}`)}
        </Link>
      ))}
    </nav>
  );
}
