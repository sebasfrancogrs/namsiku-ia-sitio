// Opciones del campo "Tipo de proyecto" del formulario de contacto.
// Se comparten entre el formulario (client) y la validación server-side
// (src/lib/schemas.js) para que la lista sea una sola fuente de verdad:
// el backend solo acepta exactamente estos valores, nunca texto libre.
export const TIPOS_PROYECTO = [
  "Automatización de procesos",
  "Agente conversacional",
  "Documentos con IA",
  "Análisis de datos / modelo predictivo",
  "Otro",
];
