import { TileIcon } from "@/components/phone-screen/tile-icon";

type Labels = { copied: string; menu: string; offer: string; gluten: string; save: string; saved: string };
type Item = { key: "wifi" | "qr" | "menu" | "save"; title: string; text: string };

// QR disegnato a mano (solo decorazione: non porta da nessuna parte).
const QR = [
  "1111111001111111",
  "1000001010100001",
  "1011101001101101",
  "1011101110101101",
  "1000001011100001",
  "1111111010111111",
  "0000000111000000",
  "1101011010110110",
  "0110100101011010",
  "1011011100101101",
  "0000000101010100",
  "1111111011101011",
  "1000001001010110",
  "1011101110101001",
  "1000001010110101",
  "1111111011011011",
];

/** QR finto per le illustrazioni del sito. */
export function QrArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges">
      {QR.flatMap((row, y) =>
        [...row].map((cell, x) => (cell === "1" ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" /> : null)),
      )}
    </svg>
  );
}

function Scene({ name, labels }: { name: Item["key"]; labels: Labels }) {
  if (name === "wifi")
    return (
      <div className="site-scene site-scene-wifi">
        <span className="site-scene-tile">
          <TileIcon name="wifi" className="size-7" />
        </span>
        <span className="site-scene-finger" />
        <span className="site-scene-toast">✓ {labels.copied}</span>
      </div>
    );
  if (name === "qr")
    return (
      <div className="site-scene site-scene-qr">
        <svg viewBox="0 0 16 16" className="site-scene-code" shapeRendering="crispEdges">
          {QR.flatMap((row, y) =>
            [...row].map((cell, x) => (cell === "1" ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" /> : null)),
          )}
        </svg>
        <span className="site-scene-arrow">→</span>
        <span className="site-scene-dest">
          <span>{labels.menu}</span>
          <span>{labels.offer}</span>
        </span>
      </div>
    );
  if (name === "menu")
    return (
      <div className="site-scene site-scene-menu">
        <span className="site-scene-chip">{labels.gluten}</span>
        <span className="site-scene-dishes">
          <i />
          <i className="site-scene-off" />
          <i />
          <i className="site-scene-off" />
        </span>
      </div>
    );
  return (
    <div className="site-scene site-scene-save">
      <span className="site-scene-contact">
        <TileIcon name="contact" className="size-6" />
        <i />
      </span>
      <span className="site-scene-button">
        <span>{labels.save}</span>
        <span>✓ {labels.saved}</span>
      </span>
    </div>
  );
}

/**
 * Quattro funzioni spiegate con piccole animazioni (fase Estetica, richiesta di
 * Eros del 2026-12-25, «semplici e dirette come Linktree»): solo CSS, ferme
 * con «meno movimento»; il testo vero è sotto ogni scena.
 */
export function SiteLive({ items, labels }: { items: Item[]; labels: Labels }) {
  return (
    <ul className="site-live" data-testid="site-live">
      {items.map((item) => (
        <li key={item.key} className="site-card site-live-card">
          <div aria-hidden="true">
            <Scene name={item.key} labels={labels} />
          </div>
          <h3 className="site-h3">{item.title}</h3>
          <p>{item.text}</p>
        </li>
      ))}
    </ul>
  );
}
