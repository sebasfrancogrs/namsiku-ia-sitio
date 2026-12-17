import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { contactoSchema, primerMensajeDeError } from "@/lib/schemas";

// 5 envíos por IP cada 10 minutos — un formulario de contacto no necesita
// más que eso incluso para una persona insistente.
const RATE_LIMIT = { limit: 5, windowMs: 10 * 60 * 1000 };

export async function POST(request) {
  const ip = getClientIp(request);
  const rate = checkRateLimit(`contacto:${ip}`, RATE_LIMIT);
  if (!rate.allowed) {
    return Response.json(
      { error: "Demasiadas solicitudes, intenta de nuevo en unos minutos." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  const webhookUrl = process.env.N8N_CONTACT_WEBHOOK_URL;

  if (!webhookUrl) {
    console.error("N8N_CONTACT_WEBHOOK_URL no está configurada");
    return Response.json(
      { error: "El formulario no está configurado todavía." },
      { status: 500 }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Cuerpo inválido." }, { status: 400 });
  }

  // Validación server-side (ver src/lib/schemas.js): nombre y mensaje
  // obligatorios y con largo acotado, email con formato válido, y tipo de
  // proyecto limitado a las opciones reales del formulario.
  const parsed = contactoSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        error: primerMensajeDeError(
          parsed.error,
          "Revisa los datos del formulario e intenta de nuevo."
        ),
      },
      { status: 400 }
    );
  }

  const { nombre, email, tipoProyecto, mensaje } = parsed.data;

  // Sello compartido con n8n: si N8N_CONTACT_WEBHOOK_SECRET está definida, se
  // envía en la cabecera X-Namsiku-Secret y n8n rechaza todo envío que no la
  // traiga (el webhook deja de aceptar peticiones anónimas). Si no está
  // definida no se envía nada, así que el código puede desplegarse antes de
  // activar la autenticación en n8n sin romper el formulario.
  const headers = { "Content-Type": "application/json" };
  const webhookSecret = process.env.N8N_CONTACT_WEBHOOK_SECRET;
  if (webhookSecret) {
    headers["X-Namsiku-Secret"] = webhookSecret;
  }

  try {
    const webhookRes = await fetch(webhookUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({
        nombre,
        email,
        tipoProyecto: tipoProyecto ?? "",
        mensaje,
        origen: "namsiku-ia-sitio",
        enviadoEn: new Date().toISOString(),
      }),
      // Sin tope, si n8n no responde el visitante queda esperando sin fin.
      signal: AbortSignal.timeout(20_000),
    });

    if (!webhookRes.ok) {
      throw new Error(`n8n respondió ${webhookRes.status}`);
    }
  } catch (err) {
    console.error("Error reenviando al webhook de n8n:", err);
    return Response.json(
      { error: "No se pudo enviar el mensaje. Intenta más tarde." },
      { status: 502 }
    );
  }

  return Response.json({ ok: true });
}
