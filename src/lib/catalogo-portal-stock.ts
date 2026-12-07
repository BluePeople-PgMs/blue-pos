import type { SupabaseClient } from "@supabase/supabase-js";
import { evaluarStockParaLineas } from "@/lib/inventario-venta";

const LOTE = 12;

/** Marca enStock por producto (misma regla que al cobrar). */
export async function marcarStockCatalogo(
  supabase: SupabaseClient,
  productoIds: string[],
): Promise<Map<string, boolean>> {
  const map = new Map<string, boolean>();
  for (let i = 0; i < productoIds.length; i += LOTE) {
    const slice = productoIds.slice(i, i + LOTE);
    await Promise.all(
      slice.map(async (id) => {
        const { error } = await evaluarStockParaLineas(supabase, [
          { productoId: id, cantidad: 1 },
        ]);
        map.set(id, !error);
      }),
    );
  }
  return map;
}