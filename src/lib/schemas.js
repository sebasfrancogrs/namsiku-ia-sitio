import { z } from "zod";
import { TIPOS_PROYECTO } from "./opcionesProyecto";

/**
 * Validación de entrada server-side con Zod (recomendada por Next.js).
 * Toda petición a /api/contacto y /api/chat pasa por acá antes de tocar
 * el webhook de n8n o el proveedor de IA. Los mensajes de error son en
 * español y sin detalle técnico: se muestran tal cual al visitante.
 */

// --- /api/contacto -----------------------------------------------------------

export const CONTACTO_LIMITES = { nombre: 100, email: 254, mensaje: 2000 };

export const contactoSchema = z.object({
  nombre: z
    .string({ error: "Ingresa tu nombre." })
    .trim()
    .min(1, "Ingresa tu nombre.")
    .max(CONTACTO_LIMITES.nombre, "El nombre es demasiado largo."),
  email: z
    .string({ error: "Ingresa un email válido." })
    .trim()
    .min(1, "Ingresa un email válido.")
    .max(CONTACTO_LIMITES.email, "El email es demasiado largo.")
    .pipe(z.email("Ingresa un email válido.")),
  // Solo se aceptan las opciones reales del formulario, nunca texto libre.
  tipoProyecto: z
    .enum(TIPOS_PROYECTO, { error: "Elige un tipo de proyecto de la lista." })
    .optional(),
  mensaje: z
    .string({ error: "Cuéntanos brevemente tu proyecto." })
    .trim()
    .min(1, "Cuéntanos brevemente tu proyecto.")
    .max(
      CONTACTO_LIMITES.mensaje,
      "El mensaje es demasiado largo (máximo 2000 caracteres)."
    ),
});

// --- /api/chat -------------------------------------------------------------

export const CHAT_MAX_CONTENIDO = 2000;
// Cota de historial para acotar el tamaño del cuerpo de la petición. Un chat
// de soporte de un sitio no necesita más; si se alcanza, el visitante recarga.
export const CHAT_MAX_MENSAJES = 100;

const chatMensajeSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z
    .string()
    .trim()
    .min(1)
    .max(CHAT_MAX_CONTENIDO),
});

export const chatRequestSchema = z.object({
  messages: z.array(chatMensajeSchema).min(1).max(CHAT_MAX_MENSAJES),
});

/**
 * Devuelve el primer mensaje de error del schema (todos están redactados en
 * español y sin tecnicismos), o el fallback si no hay uno utilizable.
 */
export function primerMensajeDeError(error, fallback) {
  const issue = error?.issues?.[0];
  const msg = issue?.message;
  if (!msg || /invalid|expected|required|string|number|array/i.test(msg)) {
    return fallback;
  }
  return msg;
}
