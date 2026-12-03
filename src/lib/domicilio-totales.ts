const IVA_TASA = 0.16;
const COMISION_BASE = 50;
const COMISION_PORCENTAJE = 0.05;

export function redondearMoneda(n: number) {
  return Math.round(n * 100) / 100;
}

export type TotalesDomicilio = {
  subtotalProductos: number;
  iva: number;
  comisionEntrega: number;
  total: number;
};

/** Subtotal líneas + IVA 16 % + comisión entrega (50 + 5 % del subtotal de productos). */
export function calcularTotalesDomicilio(subtotalProductos: number): TotalesDomicilio {
  const sub = redondearMoneda(subtotalProductos);
  const iva = redondearMoneda(sub * IVA_TASA);
  const comisionEntrega = redondearMoneda(
    COMISION_BASE + sub * COMISION_PORCENTAJE,
  );
  const total = redondearMoneda(sub + iva + comisionEntrega);
  return { subtotalProductos: sub, iva, comisionEntrega, total };
}

export { IVA_TASA, COMISION_BASE, COMISION_PORCENTAJE };