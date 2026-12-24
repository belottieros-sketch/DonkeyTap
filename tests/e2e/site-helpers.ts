import type { Page } from "@playwright/test";

/**
 * La finestra delle licenze gratuite compare una volta per visita: nei test
 * che non la riguardano la si segna come già vista, così non copre la pagina.
 */
export async function skipLicencePopup(page: Page) {
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem("dt_licence_seen", "1");
    } catch {
      // nessuna memoria della sessione: la finestra comparirebbe, ma i test la chiudono
    }
  });
}
