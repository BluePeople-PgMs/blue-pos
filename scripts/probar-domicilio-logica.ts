/**
 * Pruebas locales de transiciones y cálculo de total (espejo del servidor).
 * Ejecutar: npm run probar:domicilio
 */
import assert from "node:assert/strict";
import {
  ESTADOS_FLUJO,
  calcularTotalLineas,
  estadoSiguiente,
  transicionPermitida,
} from "../src/lib/domicilio-estados.ts";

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

console.log("Transiciones válidas (un paso adelante)");
prueba("recibido → en_preparacion", () => {
  assert.ok(transicionPermitida("recibido", "en_preparacion"));
  assert.equal(estadoSiguiente("recibido"), "en_preparacion");
});

prueba("en_preparacion → listo_para_recoger", () => {
  assert.ok(transicionPermitida("en_preparacion", "listo_para_recoger"));
});

prueba("listo_para_recoger → en_camino", () => {
  assert.ok(transicionPermitida("listo_para_recoger", "en_camino"));
});

prueba("en_camino → entregado", () => {
  assert.ok(transicionPermitida("en_camino", "entregado"));
  assert.equal(estadoSiguiente("entregado"), null);
});

console.log("\nTransiciones inválidas (saltos o retrocesos)");
prueba("no retroceder", () => {
  assert.equal(transicionPermitida("en_camino", "recibido"), false);
  assert.equal(transicionPermitida("entregado", "en_camino"), false);
});

prueba("no saltar estados", () => {
  assert.equal(transicionPermitida("recibido", "listo_para_recoger"), false);
  assert.equal(transicionPermitida("recibido", "entregado"), false);
});

prueba("cadena completa de estados", () => {
  let actual: (typeof ESTADOS_FLUJO)[number] = "recibido";
  for (let i = 0; i < ESTADOS_FLUJO.length - 1; i++) {
    const sig = estadoSiguiente(actual);
    assert.ok(sig);
    assert.ok(transicionPermitida(actual, sig));
    actual = sig;
  }
  assert.equal(actual, "entregado");
});

console.log("\nCálculo de total");
prueba("cantidad × precio redondeado", () => {
  assert.equal(
    calcularTotalLineas([
      { cantidad: 2, precioUnitario: 89.5 },
      { cantidad: 1, precioUnitario: 120 },
    ]),
    299,
  );
});

prueba("líneas vacías", () => {
  assert.equal(calcularTotalLineas([]), 0);
});

console.log(`\n${ok} pruebas OK`);