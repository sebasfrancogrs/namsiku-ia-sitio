# Namsiku IA — Sitio web

Sitio de portafolio y consultoría para Namsiku IA, construido con Next.js (App
Router), React y Tailwind CSS. Práctica final del programa StudIA.

## Desarrollo local

```bash
npm install
cp .env.example .env.local   # completar las variables (ver abajo)
npm run dev
```

Abrir [http://localhost:3000](http://localhost:3000).

## Variables de entorno

| Variable | Dónde se usa | Notas |
|---|---|---|
| `AI_PROVIDER` | `src/lib/ai/index.js` | `anthropic` (default) u `openrouter`. Cambiar de proveedor no requiere tocar código. |
| `ANTHROPIC_API_KEY` / `ANTHROPIC_MODEL` | `src/lib/ai/anthropic.js` | Requeridas si `AI_PROVIDER=anthropic`. Modelo default: `claude-opus-5`. |
| `OPENROUTER_API_KEY` / `OPENROUTER_MODEL` | `src/lib/ai/openrouter.js` | Requeridas si `AI_PROVIDER=openrouter`. `OPENROUTER_MODEL` es el slug del modelo (ver [openrouter.ai/models](https://openrouter.ai/models)) — sin default, hay que fijarlo explícitamente. |
| `N8N_CONTACT_WEBHOOK_URL` | `src/app/api/contacto/route.js` | URL del webhook de n8n que recibe el formulario de contacto. |
| `N8N_CONTACT_WEBHOOK_SECRET` | `src/app/api/contacto/route.js` | Opcional. Sello compartido con n8n: se envía en la cabecera `X-Namsiku-Secret`. Debe coincidir con la credencial *Header Auth* del webhook en n8n. Si no está definida, no se envía cabecera. |

Sin estas variables, el sitio corre igual — el chat y el formulario responden
con un error controlado hasta que se configuren.

### ⚠️ Pendiente de decisión: chatbot en `openrouter/free`

Configurado hoy (`.env.local`, no versionado) con `AI_PROVIDER=openrouter` y
`OPENROUTER_MODEL=openrouter/free` — ese slug es un router que elige al azar
cualquier modelo gratuito disponible en OpenRouter en cada request, no un
modelo fijo. Costo $0, pero calidad de respuesta variable (algunos modelos no
siguen bien el tono/instrucciones del system prompt). Decisión consciente
para esta etapa — antes de que un cliente real use el chatbot en serio,
conviene fijar un modelo concreto (pagado, aunque sea barato) en
`OPENROUTER_MODEL`, o volver a `AI_PROVIDER=anthropic`. Ver detalle en
`.env.example`.

### Agregar un proveedor de IA nuevo

`src/lib/ai/` es un adaptador simple: cada proveedor es un archivo con
`isConfigured()`, `getReply(systemPrompt, messages)`, `isAuthError(error)` e
`isRateLimitError(error)`. Para sumar uno, crear el archivo y registrarlo en
`PROVIDERS` dentro de `src/lib/ai/index.js`.

## Estructura

```
src/
├── app/
│   ├── page.js                 # Inicio
│   ├── servicios/               # Los 4 servicios + FAQ (una sola página)
│   ├── portafolio/page.js       # Vitrina de capacidades (no proyectos)
│   ├── casos-de-exito/page.js   # Proyectos reales, con resultados medidos
│   ├── nosotros/page.js
│   ├── contacto/
│   │   ├── page.js
│   │   └── ContactForm.js       # Client component con validación
│   └── api/
│       ├── chat/route.js        # POST → proveedor de IA (ver AI_PROVIDER)
│       └── contacto/route.js    # POST → webhook de n8n
├── components/                  # Header, Footer, ChatWidget, Logo
└── lib/
    ├── casos.js                 # Los 5 casos reales de /casos-de-exito
    └── capacidades.js           # Las capacidades de /portafolio
```

`/portafolio` y `/casos-de-exito` son conceptos separados a propósito: portafolio
muestra qué se puede construir (sin nombrar clientes ni resultados), casos de
éxito muestra proyectos reales ya entregados con su resultado medido.

## Contenido pendiente de reemplazo

- **Caso 5 de "Casos de éxito"**: "Asistente de documentación clínica" está
  marcado como `enDesarrollo: true` en `src/lib/casos.js` — es un caso
  conceptual a definir, no un proyecto entregado.

Ya resueltos: el logo real está en `public/logo-mark.svg` (además de
`src/app/favicon.ico` y `src/app/apple-icon.png`, generados a partir del
mismo archivo), y las imágenes de los 5 casos reales — ASAPP, ProtoCertIA
(`public/portafolio/protocertia.png`), Apnea Performance Tracker y Windows
Audit Toolkit (estas dos generadas con Nano Banana 2 siguiendo la paleta de
marca). El bloque de "Resultado del modelo de ML (Google Colab)" del caso
Apnea se quitó del sitio por pedido del usuario, al no contar con ese dato —
no quedó como placeholder, se eliminó la sección entera.

## Deploy (Coolify)

El proyecto incluye `Dockerfile` con build multi-stage y salida `standalone`
de Next.js, listo para desplegarse como **Application** en Coolify:

1. Subir el repo a git (ver más abajo).
2. En Coolify: New Resource → Application → conectar el repo.
3. Build pack: Dockerfile (detectado automáticamente).
4. Configurar `ANTHROPIC_API_KEY` y `N8N_CONTACT_WEBHOOK_URL` como variables de
   entorno del recurso en Coolify (no van en el repo).
5. Dominio: usar el `sslip.io` que Coolify asigna automáticamente — no
   requiere tocar el Cloudflare Tunnel del servidor. Ver `CLAUDE.md` en la raíz
   del servidor (`/home/ubuntu/CLAUDE.md`) para el detalle de esa decisión.

### Estado de HTTPS (actualizado 2026-12-17)

- Desde el 2026-11-25 el dominio sslip.io
  (`https://lrzwty89qvki0rna42ujm6vz.158.101.97.195.sslip.io`) tiene
  certificado de Let's Encrypt y HTTP redirige a HTTPS.
- `https://namsiku.sefraur.dpdns.org` llega por el túnel de Cloudflare, que
  pone el HTTPS ("Always Use HTTPS" activo).
- Por eso el 2026-12-17 se volvieron a activar `Strict-Transport-Security`
  (`max-age=31536000`, sin `includeSubDomains`) y `upgrade-insecure-requests`
  en `next.config.mjs`. Se habían quitado el 2026-09-09, cuando sslip.io aún
  no tenía certificado válido.
- Si algún día se vuelve a servir el sitio por HTTP sin certificado, hay que
  quitar las dos de nuevo: con HSTS activo el navegador bloquea la página sin
  opción de continuar.

