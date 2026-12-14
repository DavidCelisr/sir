import { ErrorNegocio } from './errores.js';

// Se utiliza la API HTTPS de Resend porque Railway restringe el envío SMTP.
const URL_RESEND = 'https://api.resend.com/emails';
const TIEMPO_MAX_MS = 10_000;

export async function enviarCorreo({ para, asunto, texto }) {
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    console.log('\n--- CORREO (simulado) ---');
    console.log(`Para: ${para}`);
    console.log(`Asunto: ${asunto}`);
    console.log(texto);
    console.log('-------------------------\n');
    return;
  }

  const remitente = process.env.MAIL_FROM;
  if (!remitente) fallar('Falta la variable MAIL_FROM');

  let respuesta;
  try {
    respuesta = await fetch(URL_RESEND, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from: remitente, to: [para], subject: asunto, text: texto }),
      signal: AbortSignal.timeout(TIEMPO_MAX_MS),
    });
  } catch (error) {
    fallar(`No se pudo contactar a Resend: ${error.message}`);
  }

  if (!respuesta.ok) {
    const detalle = await respuesta.text().catch(() => '');
    fallar(`Resend respondió ${respuesta.status}: ${detalle.slice(0, 300)}`);
  }
}

// Registra el detalle técnico y devuelve un error seguro al llamador.
function fallar(motivo) {
  console.error(`[correo] ${motivo}`);
  throw new ErrorNegocio(503, 'No se pudo enviar el correo. Intente de nuevo en unos minutos.');
}