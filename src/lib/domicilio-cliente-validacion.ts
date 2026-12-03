export type ErroresEntrega = {
  nombre?: string;
  telefono?: string;
  domicilio?: string;
};

export function normalizarTelefono(valor: string) {
  const digitos = valor.replace(/\D/g, "");
  if (digitos.length === 12 && digitos.startsWith("52")) {
    return digitos.slice(2);
  }
  return digitos;
}

export function telefonoValido(valor: string) {
  const digitos = normalizarTelefono(valor);
  return digitos.length === 10;
}

export function validarDatosEntrega(input: {
  nombre: string;
  telefono: string;
  domicilio: string;
}): { valido: boolean; errores: ErroresEntrega } {
  const errores: ErroresEntrega = {};
  if (!input.nombre.trim()) {
    errores.nombre = "El nombre es obligatorio";
  }
  if (!input.domicilio.trim()) {
    errores.domicilio = "El domicilio es obligatorio";
  }
  if (!input.telefono.trim()) {
    errores.telefono = "El teléfono es obligatorio";
  } else if (!telefonoValido(input.telefono)) {
    errores.telefono = "Usa un teléfono de 10 dígitos (México)";
  }
  return { valido: Object.keys(errores).length === 0, errores };
}

export function telefonosCoinciden(a: string, b: string) {
  return normalizarTelefono(a) === normalizarTelefono(b);
}