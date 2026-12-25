import { describe, expect, it } from "vitest";

import { csvCell, moveQuestion, newFieldId, presetConfig, putQuestion, questionFromForm, readNotifyEmail, removeQuestion, applyTexts } from "@/lib/editor/form-editor";
import { tileFromForm } from "@/lib/editor/tiles";
import { checkAnswer, formConfigSchema, presetFields, readAnswers, FORM_KINDS, type FormConfig } from "@/lib/tiles/form";
import { toPublicTile, opensPanel } from "@/lib/screen-data";

// Icona Modulo (decisioni di Eros del 2026-12-25): configurazione, risposte e
// editor, con le stesse regole di public.is_valid_form_config e submit_form.

const form = (entries: Record<string, string>) => {
  const data = new FormData();
  for (const [k, v] of Object.entries(entries)) data.set(k, v);
  return data;
};

describe("configurazione", () => {
  it("i 4 tipi pronti sono validi, nelle 5 lingue e in una sola", () => {
    for (const kind of FORM_KINDS) {
      expect(formConfigSchema.safeParse({ kind, fields: presetFields(kind) }).success).toBe(true);
      const one = presetConfig(kind, ["it"]);
      expect(formConfigSchema.safeParse(one).success).toBe(true);
      for (const f of one.fields) expect(Object.keys(f.label)).toEqual(["it"]);
    }
    expect(presetConfig("booking", ["it"]).fields.map((f) => f.type)).toEqual(["text", "phone", "email", "date", "time", "number", "textarea"]);
  });

  it("rifiuta tipi, scelte e identificativi non ammessi", () => {
    const base = { kind: "custom", fields: [{ id: "a", type: "text", label: { it: "A" } }] };
    expect(formConfigSchema.safeParse(base).success).toBe(true);
    expect(formConfigSchema.safeParse({ ...base, kind: "order" }).success).toBe(false);
    expect(formConfigSchema.safeParse({ ...base, fields: [{ id: "a", type: "file", label: { it: "A" } }] }).success).toBe(false);
    expect(formConfigSchema.safeParse({ ...base, fields: [{ id: "a", type: "choice", label: { it: "A" }, options: [{ it: "x" }] }] }).success).toBe(false);
    expect(formConfigSchema.safeParse({ ...base, fields: [{ id: "a", type: "text", label: { it: "A" }, options: [{ it: "x" }, { it: "y" }] }] }).success).toBe(false);
    expect(formConfigSchema.safeParse({ ...base, fields: [base.fields[0], base.fields[0]] }).success).toBe(false);
    expect(formConfigSchema.safeParse({ ...base, extra: 1 }).success).toBe(false);
  });

  it("nella schermata il modulo si apre nella sua scheda", () => {
    const tile = toPublicTile({
      id: "t1",
      type: "form",
      label: { it: "Prenota" },
      icon: "calendar-check",
      color: null,
      in_action_bar: false,
      service: null,
      config: presetConfig("booking", ["it"]),
    } as Parameters<typeof toPublicTile>[0]);
    expect(tile?.action.kind).toBe("form");
    expect(opensPanel(tile!)).toBe(true);
  });
});

describe("risposte", () => {
  const now = new Date("2027-03-10T12:00:00Z");
  const config: FormConfig = {
    kind: "booking",
    fields: [
      { id: "name", type: "text", label: { it: "Nome" }, required: true },
      { id: "email", type: "email", label: { it: "Email" } },
      { id: "date", type: "date", label: { it: "Data" }, required: true },
      { id: "area", type: "choice", label: { it: "Dove" }, options: [{ it: "Dentro" }, { it: "Fuori" }] },
      { id: "kids", type: "checkbox", label: { it: "Bambini" } },
    ],
  };

  it("controlla obbligatori, email, date e scelte come il database", () => {
    const get = (v: Record<string, string>) => (name: string) => v[name] ?? "";
    expect(readAnswers(config, get({ f_name: " Ana ", f_date: "2027-03-12", f_area: "1", f_kids: "on" }), now)).toEqual({
      answers: { name: "Ana", date: "2027-03-12", area: "1", kids: "on" },
      errors: {},
    });
    expect(readAnswers(config, get({ f_date: "2020-01-01", f_email: "no", f_area: "5" }), now).errors).toEqual({
      name: "required",
      date: "invalid",
      email: "invalid",
      area: "invalid",
    });
  });

  it("tipi singoli", () => {
    const f = (type: Parameters<typeof checkAnswer>[0]["type"]) => ({ id: "x", type, label: { it: "X" } });
    expect(checkAnswer(f("phone"), "+34 600 12 34 56")).toBeNull();
    expect(checkAnswer(f("phone"), "abc")).toBe("invalid");
    expect(checkAnswer(f("time"), "21:30")).toBeNull();
    expect(checkAnswer(f("time"), "25:00")).toBe("invalid");
    expect(checkAnswer(f("number"), "4")).toBeNull();
    expect(checkAnswer(f("number"), "-1")).toBe("invalid");
    expect(checkAnswer(f("text"), "x".repeat(201))).toBe("invalid");
    expect(checkAnswer(f("textarea"), "riga\nriga")).toBeNull();
    expect(checkAnswer(f("text"), "a\u0007b")).toBe("invalid");
  });
});

describe("editor", () => {
  it("nuova icona: parte dalle domande del tipo scelto nella lingua della pagina", () => {
    const result = tileFromForm("form", form({ label: "Prenota", form_kind: "signup" }), "it", []);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.tile.type).toBe("form");
    expect(result.tile.icon).toBe("clipboard-list");
    const config = result.tile.config as FormConfig;
    expect(config.kind).toBe("signup");
    expect(config.fields.map((f) => f.label)).toEqual([{ it: "Nome" }, { it: "Email" }]);
  });

  it("domanda: testo nella lingua della pagina, le altre lingue restano; scelte una per riga", () => {
    const previous = { id: "q1", type: "choice" as const, label: { it: "Dove", en: "Where" }, options: [{ it: "Dentro", en: "Inside" }, { it: "Fuori", en: "Outside" }] };
    const result = questionFromForm(form({ label: "Dove preferisci", type: "choice", options: "Sala\nTerrazza\nBancone", required: "on" }), "it", previous, "q1");
    expect(result).toEqual({
      ok: true,
      field: {
        id: "q1",
        type: "choice",
        required: true,
        label: { it: "Dove preferisci", en: "Where" },
        options: [{ it: "Sala", en: "Inside" }, { it: "Terrazza", en: "Outside" }, { it: "Bancone" }],
      },
    });
    expect(questionFromForm(form({ label: "", type: "text" }), "it", null, "q2")).toEqual({ ok: false, error: "errLabel" });
    expect(questionFromForm(form({ label: "Dove", type: "choice", options: "solo" }), "it", null, "q2")).toEqual({ ok: false, error: "errOptions" });
  });

  it("aggiungi, sposta, togli; al massimo 12 e mai zero domande", () => {
    let config = presetConfig("signup", ["it"]);
    const id = newFieldId(config);
    expect(id).toBe("q1");
    const added = putQuestion(config, { id, type: "text", label: { it: "Città" } });
    expect(added.ok).toBe(true);
    if (added.ok) config = added.config;
    expect(moveQuestion(config, "q1", "up").fields.map((f) => f.id)).toEqual(["name", "q1", "email"]);
    expect(removeQuestion(config, "q1").fields).toHaveLength(2);
    expect(removeQuestion({ ...config, fields: [config.fields[0]] }, "name").fields).toHaveLength(1);
    const full = { ...config, fields: Array.from({ length: 12 }, (_, i) => ({ id: `f${i}`, type: "text" as const, label: { it: "X" } })) };
    expect(putQuestion(full, { id: "nuova", type: "text", label: { it: "Y" } })).toEqual({ ok: false, error: "errFull" });
  });

  it("introduzione e conferma: vuote si tolgono, lunghe no", () => {
    const config = { ...presetConfig("info", ["it"]), intro: { it: "Vecchia", en: "Old" } };
    const result = applyTexts(config, form({ intro: "", thanks: "Grazie!" }), "it");
    expect(result.ok && result.config.intro).toEqual({ en: "Old" });
    expect(result.ok && result.config.thanks).toEqual({ it: "Grazie!" });
    expect(applyTexts(config, form({ intro: "x".repeat(501) }), "it")).toEqual({ ok: false, error: "errIntro" });
  });

  it("email di avviso e celle del CSV", () => {
    expect(readNotifyEmail(form({ notify_email: " Info@Locale.ES " }))).toEqual({ ok: true, email: "info@locale.es" });
    expect(readNotifyEmail(form({ notify_email: "" }))).toEqual({ ok: true, email: null });
    expect(readNotifyEmail(form({ notify_email: "no" }))).toEqual({ ok: false, error: "errEmail" });
    expect(csvCell('Ana "la" Rossa')).toBe('"Ana ""la"" Rossa"');
    expect(csvCell("=SUM(A1)")).toBe(`"'=SUM(A1)"`);
  });
});
