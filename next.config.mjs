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
// "upgrade-insecure-requests" y Strict-Transport-Security: se quitaron el
// 2026-09-09 porque el dominio sslip.io no tenía certificado válido. Desde el
// 2026-11-25 ambos dominios (sslip.io con Let's Encrypt y
// namsiku.sefraur.dpdns.org detrás de Cloudflare) tienen HTTPS real y HTTP
// redirige a HTTPS, así que se vuelven a activar (2026-12-17).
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
  upgrade-insecure-requests;
`
  .replace(/\s{2,}/g, " ")
  .trim();

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Build para Docker/Coolify: bundle mínimo con server.js autosuficiente.
  output: "standalone",

  // No anunciar "X-Powered-By: Next.js" (le ahorra un dato a quien escanea).
  poweredByHeader: false,

  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: cspHeader },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Sin includeSubDomains ni preload: solo protege el host que responde.
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
