type Paso = "menu" | "entrega" | "confirmar";

const PASOS: { id: Paso; etiqueta: string }[] = [
  { id: "menu", etiqueta: "Menú" },
  { id: "entrega", etiqueta: "Entrega" },
  { id: "confirmar", etiqueta: "Confirmar" },
];

export function IndicadorPasosPedir({ paso }: { paso: Paso }) {
  const indice = PASOS.findIndex((p) => p.id === paso);

  return (
    <ol
      className="flex items-center justify-between gap-1 rounded-2xl bg-line/15 px-2 py-2"
      aria-label="Pasos del pedido"
    >
      {PASOS.map((p, i) => {
        const activo = p.id === paso;
        const hecho = i < indice;
        return (
          <li key={p.id} className="flex flex-1 flex-col items-center gap-1">
            <span
              className={`flex size-8 items-center justify-center rounded-full text-xs font-bold ${
                activo
                  ? "bg-accent text-white"
                  : hecho
                    ? "bg-olive/25 text-olive"
                    : "bg-card text-muted ring-1 ring-line"
              }`}
            >
              {hecho ? "✓" : i + 1}
            </span>
            <span
              className={`text-[0.65rem] font-semibold uppercase tracking-wide ${
                activo ? "text-accent" : "text-muted"
              }`}
            >
              {p.etiqueta}
            </span>
          </li>
        );
      })}
    </ol>
  );
}