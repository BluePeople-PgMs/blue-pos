import { getSupabaseBrowser } from "@/lib/supabase";

export const DIAS_SEMANA = [
  { id: "lunes", etiqueta: "Lunes" },
  { id: "martes", etiqueta: "Martes" },
  { id: "miercoles", etiqueta: "Miércoles" },
  { id: "jueves", etiqueta: "Jueves" },
  { id: "viernes", etiqueta: "Viernes" },
  { id: "sabado", etiqueta: "Sábado" },
  { id: "domingo", etiqueta: "Domingo" },
] as const;

export type DiaSemana = (typeof DIAS_SEMANA)[number]["id"];

export type HorarioDia = {
  dia: DiaSemana;
  cerrado: boolean;
  apertura: string;
  cierre: string;
};

export type Sucursal = {
  id: string;
  nombre: string;
  direccionLinea1: string;
  direccionLinea2: string;
  codigoPostal: string;
  ciudad: string;
  estado: string;
  pais: string;
  telefono: string;
  linkMapas: string;
  horarios: HorarioDia[];
};

export type DatosSucursalForm = Omit<Sucursal, "id">;

const SIN_SESION =
  "La sesión no autoriza la base. Entra de nuevo en /login con correo y contraseña.";

export function horariosVacios(): HorarioDia[] {
  return DIAS_SEMANA.map((dia) => ({
    dia: dia.id,
    cerrado: false,
    apertura: "11:00",
    cierre: "22:00",
  }));
}

export function formularioVacio(): DatosSucursalForm {
  return {
    nombre: "",
    direccionLinea1: "",
    direccionLinea2: "",
    codigoPostal: "",
    ciudad: "",
    estado: "",
    pais: "México",
    telefono: "",
    linkMapas: "",
    horarios: horariosVacios(),
  };
}

function mensajeLegible(mensaje: string) {
  if (
    mensaje.toLowerCase().includes("permission") ||
    mensaje.toLowerCase().includes("jwt") ||
    mensaje.toLowerCase().includes("row-level")
  ) {
    return SIN_SESION;
  }
  if (
    mensaje.toLowerCase().includes("sucursales") &&
    mensaje.toLowerCase().includes("does not exist")
  ) {
    return "Falta la tabla sucursales. Aplica la migración 20261216183000_sucursales.sql en Supabase.";
  }
  if (mensaje.includes("<") || mensaje.length > 200) {
    return "No se pudo guardar la sucursal. La base no respondió.";
  }
  return mensaje;
}

function normalizarHorarios(valor: unknown): HorarioDia[] {
  if (!Array.isArray(valor)) return horariosVacios();
  const porDia = new Map<DiaSemana, HorarioDia>();
  for (const fila of valor) {
    if (!fila || typeof fila !== "object") continue;
    const dia = (fila as HorarioDia).dia;
    if (!DIAS_SEMANA.some((d) => d.id === dia)) continue;
    porDia.set(dia, {
      dia,
      cerrado: Boolean((fila as HorarioDia).cerrado),
      apertura: String((fila as HorarioDia).apertura ?? ""),
      cierre: String((fila as HorarioDia).cierre ?? ""),
    });
  }
  return DIAS_SEMANA.map(
    (dia) =>
      porDia.get(dia.id) ?? {
        dia: dia.id,
        cerrado: false,
        apertura: "11:00",
        cierre: "22:00",
      },
  );
}

function mapearFila(fila: Record<string, unknown>): Sucursal {
  return {
    id: String(fila.id),
    nombre: String(fila.nombre ?? ""),
    direccionLinea1: String(fila.direccion_linea1 ?? ""),
    direccionLinea2: String(fila.direccion_linea2 ?? ""),
    codigoPostal: String(fila.codigo_postal ?? ""),
    ciudad: String(fila.ciudad ?? ""),
    estado: String(fila.estado ?? ""),
    pais: String(fila.pais ?? ""),
    telefono: String(fila.telefono ?? ""),
    linkMapas: String(fila.link_mapas ?? ""),
    horarios: normalizarHorarios(fila.horarios),
  };
}

function aFila(datos: DatosSucursalForm) {
  return {
    nombre: datos.nombre.trim(),
    direccion_linea1: datos.direccionLinea1.trim(),
    direccion_linea2: datos.direccionLinea2.trim(),
    codigo_postal: datos.codigoPostal.trim(),
    ciudad: datos.ciudad.trim(),
    estado: datos.estado.trim(),
    pais: datos.pais.trim() || "México",
    telefono: datos.telefono.trim(),
    link_mapas: datos.linkMapas.trim(),
    horarios: datos.horarios,
    updated_at: new Date().toISOString(),
  };
}

export function resumenDireccion(sucursal: Sucursal) {
  const lineas = [
    sucursal.direccionLinea1,
    sucursal.direccionLinea2,
    [sucursal.codigoPostal, sucursal.ciudad, sucursal.estado]
      .filter(Boolean)
      .join(" "),
    sucursal.pais,
  ].filter(Boolean);
  return lineas.join(" · ");
}

export function resumenHorario(horarios: HorarioDia[]) {
  const abiertos = horarios.filter((h) => !h.cerrado);
  if (abiertos.length === 0) return "Cerrada toda la semana";
  const muestra = abiertos[0];
  const etiqueta = DIAS_SEMANA.find((d) => d.id === muestra.dia)?.etiqueta ?? "";
  return `${etiqueta} ${muestra.apertura}–${muestra.cierre} (y más días)`;
}

export async function listarSucursales() {
  const supabase = getSupabaseBrowser();
  if (!supabase) {
    return { error: "Faltan las variables de Supabase.", sucursales: [] as Sucursal[] };
  }

  const { data, error } = await supabase
    .from("sucursales")
    .select(
      "id, nombre, direccion_linea1, direccion_linea2, codigo_postal, ciudad, estado, pais, telefono, link_mapas, horarios",
    )
    .order("nombre");

  if (error) {
    return { error: mensajeLegible(error.message), sucursales: [] as Sucursal[] };
  }

  return {
    error: null,
    sucursales: (data ?? []).map((fila) => mapearFila(fila as Record<string, unknown>)),
  };
}

const SUCURSALES_DEMO: DatosSucursalForm[] = [
  {
    nombre: "Pizza Loka Centro",
    direccionLinea1: "Av. Juárez 215",
    direccionLinea2: "Local 3",
    codigoPostal: "64000",
    ciudad: "Monterrey",
    estado: "Nuevo León",
    pais: "México",
    telefono: "81 8123 4500",
    linkMapas: "https://maps.example.com/pizza-loka-centro",
    horarios: [
      { dia: "lunes", cerrado: false, apertura: "11:00", cierre: "22:00" },
      { dia: "martes", cerrado: false, apertura: "11:00", cierre: "22:00" },
      { dia: "miercoles", cerrado: false, apertura: "11:00", cierre: "22:00" },
      { dia: "jueves", cerrado: false, apertura: "11:00", cierre: "23:00" },
      { dia: "viernes", cerrado: false, apertura: "11:00", cierre: "23:30" },
      { dia: "sabado", cerrado: false, apertura: "10:00", cierre: "23:30" },
      { dia: "domingo", cerrado: false, apertura: "10:00", cierre: "22:00" },
    ],
  },
  {
    nombre: "Pizza Loka Valle",
    direccionLinea1: "Blvd. Antonio L. Rodríguez 4500",
    direccionLinea2: "Planta baja",
    codigoPostal: "66220",
    ciudad: "San Pedro Garza García",
    estado: "Nuevo León",
    pais: "México",
    telefono: "81 8123 4501",
    linkMapas: "https://maps.example.com/pizza-loka-valle",
    horarios: [
      { dia: "lunes", cerrado: false, apertura: "12:00", cierre: "22:00" },
      { dia: "martes", cerrado: false, apertura: "12:00", cierre: "22:00" },
      { dia: "miercoles", cerrado: false, apertura: "12:00", cierre: "22:00" },
      { dia: "jueves", cerrado: false, apertura: "12:00", cierre: "22:00" },
      { dia: "viernes", cerrado: false, apertura: "12:00", cierre: "23:00" },
      { dia: "sabado", cerrado: false, apertura: "11:00", cierre: "23:00" },
      { dia: "domingo", cerrado: true, apertura: "", cierre: "" },
    ],
  },
  {
    nombre: "Pizza Loka Condesa",
    direccionLinea1: "Av. Ámsterdam 132",
    direccionLinea2: "",
    codigoPostal: "06140",
    ciudad: "Ciudad de México",
    estado: "CDMX",
    pais: "México",
    telefono: "55 8123 4502",
    linkMapas: "https://maps.example.com/pizza-loka-condesa",
    horarios: [
      { dia: "lunes", cerrado: false, apertura: "13:00", cierre: "23:00" },
      { dia: "martes", cerrado: false, apertura: "13:00", cierre: "23:00" },
      { dia: "miercoles", cerrado: false, apertura: "13:00", cierre: "23:00" },
      { dia: "jueves", cerrado: false, apertura: "13:00", cierre: "23:00" },
      { dia: "viernes", cerrado: false, apertura: "13:00", cierre: "00:00" },
      { dia: "sabado", cerrado: false, apertura: "12:00", cierre: "00:00" },
      { dia: "domingo", cerrado: false, apertura: "12:00", cierre: "22:00" },
    ],
  },
  {
    nombre: "Pizza Loka Guadalajara Sur",
    direccionLinea1: "Av. López Mateos Sur 3131",
    direccionLinea2: "Esquina con Moctezuma",
    codigoPostal: "44510",
    ciudad: "Guadalajara",
    estado: "Jalisco",
    pais: "México",
    telefono: "33 8123 4503",
    linkMapas: "https://maps.example.com/pizza-loka-gdl-sur",
    horarios: [
      { dia: "lunes", cerrado: false, apertura: "11:30", cierre: "22:30" },
      { dia: "martes", cerrado: false, apertura: "11:30", cierre: "22:30" },
      { dia: "miercoles", cerrado: false, apertura: "11:30", cierre: "22:30" },
      { dia: "jueves", cerrado: false, apertura: "11:30", cierre: "22:30" },
      { dia: "viernes", cerrado: false, apertura: "11:30", cierre: "23:30" },
      { dia: "sabado", cerrado: false, apertura: "11:00", cierre: "23:30" },
      { dia: "domingo", cerrado: false, apertura: "11:00", cierre: "21:30" },
    ],
  },
  {
    nombre: "Pizza Loka Puebla Angelópolis",
    direccionLinea1: "Blvd. del Niño Poblano 2510",
    direccionLinea2: "Local 12",
    codigoPostal: "72450",
    ciudad: "Puebla",
    estado: "Puebla",
    pais: "México",
    telefono: "222 8123 4504",
    linkMapas: "https://maps.example.com/pizza-loka-puebla",
    horarios: [
      { dia: "lunes", cerrado: false, apertura: "12:00", cierre: "22:00" },
      { dia: "martes", cerrado: false, apertura: "12:00", cierre: "22:00" },
      { dia: "miercoles", cerrado: false, apertura: "12:00", cierre: "22:00" },
      { dia: "jueves", cerrado: false, apertura: "12:00", cierre: "22:00" },
      { dia: "viernes", cerrado: false, apertura: "12:00", cierre: "23:00" },
      { dia: "sabado", cerrado: false, apertura: "11:30", cierre: "23:00" },
      { dia: "domingo", cerrado: false, apertura: "11:30", cierre: "21:00" },
    ],
  },
];

/** Si la tabla existe y está vacía, carga cinco sucursales de ejemplo. */
export async function sembrarSucursalesDemo() {
  const supabase = getSupabaseBrowser();
  if (!supabase) {
    return { error: "Faltan las variables de Supabase.", creadas: 0 };
  }

  const { count, error: cuentaError } = await supabase
    .from("sucursales")
    .select("id", { count: "exact", head: true });

  if (cuentaError) {
    return { error: mensajeLegible(cuentaError.message), creadas: 0 };
  }
  if ((count ?? 0) > 0) {
    return { error: null, creadas: 0 };
  }

  const filas = SUCURSALES_DEMO.map((datos) => aFila(datos));
  const { error } = await supabase.from("sucursales").insert(filas);
  if (error) {
    return { error: mensajeLegible(error.message), creadas: 0 };
  }
  return { error: null, creadas: filas.length };
}

export async function guardarSucursal(
  datos: DatosSucursalForm,
  id?: string | null,
) {
  const supabase = getSupabaseBrowser();
  if (!supabase) {
    return { error: "Faltan las variables de Supabase.", id: null as string | null };
  }

  const { data: sesionData } = await supabase.auth.getSession();
  if (!sesionData.session) {
    return { error: SIN_SESION, id: null };
  }

  if (!datos.nombre.trim()) {
    return { error: "Escribe el nombre de la sucursal.", id: null };
  }
  if (!datos.direccionLinea1.trim()) {
    return { error: "La dirección (línea 1) es obligatoria.", id: null };
  }

  const fila = aFila(datos);

  if (id) {
    const { error } = await supabase.from("sucursales").update(fila).eq("id", id);
    if (error) return { error: mensajeLegible(error.message), id: null };
    return { error: null, id };
  }

  const { data, error } = await supabase
    .from("sucursales")
    .insert(fila)
    .select("id")
    .single();

  if (error) return { error: mensajeLegible(error.message), id: null };
  return { error: null, id: data?.id ?? null };
}