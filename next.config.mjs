const isDev = process.env.NODE_ENV === "development";

// Content-Security-Policy sin nonces (ver node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md,
// sección "Without Nonces") — mantiene el prerenderizado estático de las páginas,
// que un CSP con nonces rompería al forzar renderizado dinámico en todo el sitio.
//
// 'unsafe-inline' en script-src/style-src es necesario porque:
// - next/image (usado en todo el sitio) inyecta estilos inline en las imágenes.
// - CursorGlow.js usa un estilo inline (gradiente que sigue el cursor en Inicio).
// No es una política "estricta" con nonces, pero sí bloquea scripts/estilos/iframes
// de otros orígenes, que es la superficie de ataque real para este sitio.
//
// No se incluyen fonts.googleapis.com/fonts.gstatic.com ni la API de Claude/
// OpenRouter/el webhook de n8n: las fuentes se auto-hospedan en el build vía
// next/font (el navegador nunca pide nada a Google en vivo), y esos otros
// servicios los llama nuestro servidor (Node), nunca el navegador del
// visitante — así que no necesitan permiso en una política que gobierna al
// navegador.
//
// "upgrade-insecure-requests" QUITADA a propósito (2026-09-09) — mismo motivo
// de fondo que se quitó Strict-Transport-Security (ver más abajo y el README,
// sección "Estado de HTTPS"): esta directiva le ordena al navegador convertir
// a HTTPS cada recurso estático (CSS, JS, imágenes, fuentes) aunque la página
// se haya cargado por HTTP, y este dominio temporal sslip.io no tiene HTTPS
// real. Volver a agregarla junto con HSTS cuando namsiku.com esté conectado.
const cspHeader = `
  default-src 'self';
  script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""};
  style-src 'self' 'unsafe-inline';
  img-src 'self' blob: data:;
  font-src 'self';
  connect-src 'self';
  object-src 'none';
  base-uri 'self';
  form-action 'self';
  frame-ancestors 'none';
`
  .replace(/\s{2,}/g, " ")
  .trim();

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Build para Docker/Coolify: bundle mínimo con server.js autosuficiente.
  output: "standalone",

  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: cspHeader },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Strict-Transport-Security: QUITADA a propósito (2026-09-09) y se queda
          // así mientras el sitio viva en el dominio temporal sslip.io. Detalle
          // completo (por qué no hay HTTPS real acá, y por qué no forzarlo) en el
          // README, sección "Estado de HTTPS". Resumen: sslip.io es un dominio
          // público compartido y Let's Encrypt lo rate-limita, así que Coolify
          // nunca emitió un certificado real — el puerto 443 solo devuelve el
          // certificado de relleno de Traefik, y con HSTS activo eso bloquea todos
          // los recursos estáticos con net::ERR_CERT_AUTHORITY_INVALID sin opción
          // de continuar. Volver a agregarla recién cuando namsiku.com esté
          // conectado con un certificado Let's Encrypt confirmado y funcionando.
        ],
      },
    ];
  },
};

export default nextConfig;
