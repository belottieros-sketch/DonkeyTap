import { territoryGroups, type Territory } from "@/lib/territories";

/* Scelta della provincia di una pagina (agenti territoriali, docs/PIANO-TERRITORI.md). */
export function TerritorySelect({
  territories,
  value,
  lang,
  country,
  label,
  none,
  hint,
  name = "territory",
  testId = "territory-select",
}: {
  territories: Territory[];
  value: string | null;
  lang: string;
  country?: string;
  label: string;
  none: string;
  hint?: string;
  name?: string;
  testId?: string;
}) {
  return (
    <label className="ed-field">
      {label}
      <select className="ed-input" name={name} defaultValue={value ?? ""} data-testid={testId}>
        <option value="">{none}</option>
        {territoryGroups(territories, lang, country).map((g) => (
          <optgroup key={g.label} label={g.label}>
            {g.options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      {hint ? <span className="ed-hint">{hint}</span> : null}
    </label>
  );
}
