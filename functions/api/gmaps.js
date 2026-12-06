// Extrae coordenadas de URL de Google Maps sin depender de una API de pago.
const COORD = /(?:@|[?&](?:q|ll)=|!3d)(-?\d{1,2}(?:\.\d+)?)[,!]\s*(?:!4d)?(-?\d{1,3}(?:\.\d+)?)/i;
function coordinates(text) {
  const match = String(text).match(COORD);
  if (!match) return null;
  const lat = Number(match[1]), lng = Number(match[2]);
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? [lat, lng] : null;
}
const reply = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
});

export async function onRequestGet({ request }) {
  const rawUrl = new URL(request.url).searchParams.get("url");
  if (!rawUrl || rawUrl.length > 2048) return reply({ error: "Indica un enlace de Google Maps válido." }, 400);
  let input;
  try { input = new URL(rawUrl); } catch { return reply({ error: "La URL no es válida." }, 400); }
  if (input.protocol !== "https:" || !["google.com", "www.google.com", "maps.google.com", "maps.app.goo.gl", "goo.gl"].includes(input.hostname)) {
    return reply({ error: "Solo se aceptan enlaces HTTPS de Google Maps." }, 400);
  }
  let coords = coordinates(rawUrl);
  if (coords) return reply({ coords, resolvedUrl: rawUrl });
  const shortLink = input.hostname === "maps.app.goo.gl" || (input.hostname === "goo.gl" && input.pathname.startsWith("/maps"));
  if (!shortLink) return reply({ error: "No se encontraron coordenadas en el enlace." }, 422);
  try {
    let res = await fetch(rawUrl, { method: "HEAD", redirect: "follow", signal: AbortSignal.timeout(8000) });
    let resolvedUrl = res.url || rawUrl;
    coords = coordinates(resolvedUrl);
    if (!coords && resolvedUrl === rawUrl) {
      res = await fetch(rawUrl, { redirect: "follow", signal: AbortSignal.timeout(8000) });
      resolvedUrl = res.url || rawUrl;
      coords = coordinates(resolvedUrl);
      if (!coords && res.ok) coords = coordinates((await res.text()).slice(0, 500000));
    }
    return coords ? reply({ coords, resolvedUrl }) : reply({ error: "No fue posible encontrar coordenadas en el enlace." }, 422);
  } catch {
    return reply({ error: "No se pudo resolver el enlace corto. Intenta con la URL larga de Google Maps." }, 502);
  }
}
<<<<<<< HEAD
=======

>>>>>>> 25666a31cf114b1b06a9b8cf3c51f693ec8d5718
