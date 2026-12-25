/** Esempi del telefono del sito: solo i nomi, senza i dati (che si caricano dopo). */
export const DEMO_KEYS = ["restaurant", "rental", "town", "person", "business"] as const;

export type DemoKey = (typeof DEMO_KEYS)[number] | "hotel";
