/**
 * Rate limiter en memoria, por IP — sin Redis ni ninguna infraestructura externa.
 *
 * Decisión consciente, no un descuido: el sitio corre en un solo contenedor,
 * sin múltiples instancias detrás de un balanceador, así que un Map en memoria
 * del propio proceso de Node alcanza para este caso.
 *
 * Limitación conocida y aceptada: el conteo vive solo en memoria del proceso,
 * así que se reinicia a cero cada vez que el contenedor se reinicia (deploy,
 * crash, etc.) — no persiste en disco ni se comparte entre instancias. Si en
 * algún momento el sitio corre en más de un contenedor a la vez, esto deja de
 * ser suficiente y hay que migrar a un store compartido (Redis/Upstash).
 */

const buckets = new Map();

// Limpieza periódica para no acumular entradas de IPs viejas para siempre.
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;
const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}, CLEANUP_INTERVAL_MS);
// No debe mantener vivo el proceso solo por este timer.
cleanupTimer.unref?.();

/** Extrae la IP del visitante desde los headers que reenvía Traefik/Coolify. */
export function getClientIp(request) {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) return forwardedFor.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "unknown";
}

/**
 * @param {string} key Identificador único del bucket, ej. `chat:203.0.113.4`.
 * @param {{ limit: number, windowMs: number }} options
 * @returns {{ allowed: boolean, retryAfterSeconds: number }}
 */
export function checkRateLimit(key, { limit, windowMs }) {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (bucket.count >= limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    };
  }

  bucket.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}
