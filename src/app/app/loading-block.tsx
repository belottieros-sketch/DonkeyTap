/** Segnaposto mentre una pagina dell'editor legge la sessione e i dati. */
export function LoadingBlock() {
  return (
    <div className="ed-page" aria-busy="true">
      <div className="h-8 w-2/3 animate-pulse rounded-lg bg-line" />
      <div className="h-32 animate-pulse rounded-2xl bg-line" />
    </div>
  );
}
