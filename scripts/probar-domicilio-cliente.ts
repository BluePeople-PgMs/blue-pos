/**
 * Pruebas de folio, totales e IVA del flujo cliente.
 * Ejecutar: npm run probar:cliente
 */
import assert from "node:assert/strict";
import { calcularTotalesDomicilio } from "../src/lib/domicilio-totales.ts";
import {
  codigosEntregaCoinciden,
  siguienteFolioDomicilio,
} from "../src/lib/domicilio-local.ts";
import {
  normalizarTelefono,
  telefonoValido,
  telefonosCoinciden,
} from "../src/lib/domicilio-cliente-validacion.ts";

let ok = 0;

function prueba(nombre: string, fn: () => void) {
  try {
    fn();
    ok += 1;
    console.log(`  ✓ ${nombre}`);
  } catch (e) {
    console.error(`  ✗ ${nombre}`);
    throw e;
  }
}

const yy = String(new Date().getFullYear()).slice(-2);

console.log("Folio YY-DOM-00001");
prueba("primer folio del año", () => {
  assert.equal(siguienteFolioDomicilio([]), `${yy}-DOM-00001`);
});

prueba("secuencia incrementa", () => {
  const folio = siguienteFolioDomicilio([
    {
      id: "1",
      folio: `${yy}-DOM-00003`,
      cliente: "",
      telefono: null,
      domicilio: "",
      notas: null,
      estado: "recibido",
      subtotalProductos: 0,
      iva: 0,
      comisionEntrega: 0,
      total: 0,
      repartidor: null,
      creadoEn: "",
      lineas: [],
      historial: [],
    },
  ]);
  assert.equal(folio, `${yy}-DOM-00004`);
});

console.log("\nTotales (IVA 16 %, entrega 50 + 5 %)");
prueba("subtotal 100", () => {
  const t = calcularTotalesDomicilio(100);
  assert.equal(t.iva, 16);
  assert.equal(t.comisionEntrega, 55);
  assert.equal(t.total, 171);
});

console.log("\nTeléfono");
prueba("10 dígitos", () => {
  assert.ok(telefonoValido("5512345678"));
  assert.ok(telefonosCoinciden("55 1234 5678", "5512345678"));
});

prueba("prefijo +52", () => {
  assert.equal(normalizarTelefono("+52 55 1234 5678"), "5512345678");
});

console.log("\nCódigo de entrega");
prueba("comparación 4 dígitos", () => {
  assert.ok(codigosEntregaCoinciden("1234", "1234"));
  assert.ok(codigosEntregaCoinciden("0123", "123"));
  assert.equal(codigosEntregaCoinciden("1234", "9999"), false);
});

console.log(`\n${ok} pruebas OK`);