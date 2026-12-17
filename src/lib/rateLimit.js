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

/** ¿La dirección es de una red privada o local (no enrutable desde internet)? */
function esIpPrivada(ip) {
  const v4 = ip.startsWith("::ffff:") ? ip.slice(7) : ip;
  return (
    /^(10\.|127\.|192\.168\.)/.test(v4) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(v4) ||
    v4 === "::1" ||
    /^f[cd][0-9a-f]{2}:/i.test(v4)
  );
}

/**
 * Extrae la IP del visitante.
 *
 * Traefik (sin forwardedHeaders de confianza) descarta el X-Forwarded-For que
 * mande el cliente y pone la dirección desde la que le llegó la conexión, así
 * que esa cabecera no se puede falsificar.
 *
 * Excepción: lo que entra por namsiku.sefraur.dpdns.org pasa por el túnel de
 * Cloudflare (cloudflared corre en el mismo servidor), y Traefik ve una IP
 * privada/local igual para todos los visitantes. Sin este ajuste todos
 * compartían un solo contador y una persona podía bloquear el formulario a
 * todo el mundo. En ese caso, y solo en ese, se usa CF-Connecting-IP (la IP
 * real que pone Cloudflare). Si la conexión viene de una IP pública (entrada
 * directa por sslip.io), CF-Connecting-IP se ignora porque el cliente podría
 * inventarla.
 */
export function getClientIp(request) {
  const forwardedFor = request.headers.get("x-forwarded-for");
  const ip = forwardedFor
    ? forwardedFor.split(",").pop().trim()
    : request.headers.get("x-real-ip") || "unknown";

  if (esIpPrivada(ip)) {
    const cfIp = request.headers.get("cf-connecting-ip");
    if (cfIp) return cfIp.trim();
  }
  return ip;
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
