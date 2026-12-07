const limitePorMinuto = new Map<string, number[]>();

export function rateLimitPedido(ip: string, max = 8): boolean {
  const ahora = Date.now();
  const ventana = 60_000;
  const lista = (limitePorMinuto.get(ip) ?? []).filter((t) => ahora - t < ventana);
  if (lista.length >= max) return false;
  lista.push(ahora);
  limitePorMinuto.set(ip, lista);
  return true;
}

export function ipDesdeRequest(request: Request): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local"
  );
}