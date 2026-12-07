export type PasoFlujo = "explorar" | "carrito" | "entrega" | "pago";

const PASOS: { id: PasoFlujo; label: string }[] = [
  { id: "explorar", label: "Menú" },
  { id: "carrito", label: "Pedido" },
  { id: "entrega", label: "Entrega" },
  { id: "pago", label: "Pago" },
];

export function PortalFlujoProgreso({ paso }: { paso: PasoFlujo }) {
  const idx = PASOS.findIndex((p) => p.id === paso);
  return (
    <ol
      className="flex items-center gap-1 px-1"
      aria-label="Progreso del pedido"
    >
      {PASOS.map((p, i) => {
        const activo = i === idx;
        const hecho = i < idx;
        return (
          <li key={p.id} className="flex min-w-0 flex-1 flex-col items-center gap-1">
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold ${
                hecho
                  ? "bg-olive text-white"
                  : activo
                    ? "bg-foreground text-card"
                    : "bg-line text-muted"
              }`}
            >
              {hecho ? "✓" : i + 1}
            </span>
            <span
              className={`truncate text-[9px] font-semibold ${
                activo ? "text-foreground" : "text-muted"
              }`}
            >
              {p.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}