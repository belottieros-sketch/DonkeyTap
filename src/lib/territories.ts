/*
 * Zone per gli agenti territoriali (docs/PIANO-TERRITORI.md): paese → regione →
 * provincia. I dati stanno nella tabella territories.
 */

export type Territory = {
  id: string;
  country: string;
  code: string;
  level: "country" | "region" | "province";
  parent_id: string | null;
  name: string;
  names: Record<string, string>;
};

export const TERRITORY_COLUMNS = "id, country, code, level, parent_id, name, names";

export const territoryName = (t: Pick<Territory, "name" | "names">, lang: string) => t.names?.[lang] || t.name;

const byName = (lang: string) => (a: Territory, b: Territory) => territoryName(a, lang).localeCompare(territoryName(b, lang), lang);

export type TerritoryGroup = {
  label: string;
  options: { id: string; label: string }[];
};

/**
 * Gruppi per la scelta della zona di una pagina: un gruppo per regione (paese ·
 * regione), con la regione stessa e le sue province; il paese indicato va primo.
 * I paesi non si scelgono: una pagina sta in una provincia o in una regione.
 */
export function territoryGroups(all: Territory[], lang: string, firstCountry?: string): TerritoryGroup[] {
  const countries = all.filter((t) => t.level === "country").sort((a, b) => {
    if (a.country === firstCountry) return -1;
    if (b.country === firstCountry) return 1;
    return byName(lang)(a, b);
  });
  const groups: TerritoryGroup[] = [];
  for (const c of countries) {
    for (const r of all.filter((t) => t.parent_id === c.id).sort(byName(lang))) {
      const provinces = all.filter((t) => t.parent_id === r.id).sort(byName(lang));
      groups.push({
        label: `${territoryName(c, lang)} · ${territoryName(r, lang)}`,
        options: [
          { id: r.id, label: provinces.length > 0 ? `${territoryName(r, lang)} (${territoryName(c, lang)})` : territoryName(r, lang) },
          ...provinces.map((p) => ({ id: p.id, label: territoryName(p, lang) })),
        ],
      });
    }
  }
  return groups;
}

/** «Santa Cruz de Tenerife · Canarie · Spagna» per una zona. */
export function territoryPath(all: Territory[], id: string | null | undefined, lang: string): string {
  const parts: string[] = [];
  let cur = all.find((t) => t.id === id);
  while (cur) {
    parts.push(territoryName(cur, lang));
    const parent = cur.parent_id;
    cur = all.find((t) => t.id === parent);
  }
  return parts.join(" · ");
}
