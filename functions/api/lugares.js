// API de lugares respaldada por KV, con catálogo de demostración versionado.
import demoPlaces from "../../data/lugares.json";
import { isAdminRequest } from "../_admin-auth.js";
const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers },
  });

export async function onRequestGet({ request, env }) {
  const admin = isAdminRequest(request, env);
  if (request.headers.has("Authorization") && !admin) return json({ error: "Clave de administración incorrecta." }, 401, { "Cache-Control": "no-store" });
  if (!env.MAPA_KV) {
    if (admin) return json(demoPlaces, 200, { "Cache-Control": "no-store", "X-Turistea-ReadOnly": "1" });
    return json({ error: "El binding MAPA_KV no está configurado." }, 500);
  }
  const value = await env.MAPA_KV.get("LUGARES_JSON");
  let places;
  try { places = value === null ? demoPlaces : JSON.parse(value); } catch { return json({ error: "El catálogo no se pudo leer." }, 500); }
  const publicPlaces = admin ? places : places.map(({ ownerEmail, ...place }) => ({ ...place, ownerEmailExists: Boolean(ownerEmail) }));
  if (admin) return json(publicPlaces, 200, { "Cache-Control": "no-store" });
  if (value === null) return json(publicPlaces, 200, { "Cache-Control": "public, max-age=60, s-maxage=300", "X-Turistea-Demo": "1" });
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "public, max-age=60, s-maxage=300",
  };
  if (value === null) headers["X-Turistea-Demo"] = "1";
  return new Response(JSON.stringify(publicPlaces), { headers });
}
export async function onRequestPost({ request, env }) {
  if (!env.ADMIN_PASS) return json({ error: "Falta configurar ADMIN_PASS en el entorno de producción." }, 503, { "Cache-Control": "no-store" });
  if (!isAdminRequest(request, env)) return json({ error: "La clave de administración no coincide con ADMIN_PASS en producción." }, 401, { "Cache-Control": "no-store" });
  if (!env.MAPA_KV) return json({ error: "El binding MAPA_KV no está configurado." }, 500, { "Cache-Control": "no-store" });
  let body;
  try { body = await request.json(); } catch {
    return json({ error: "El cuerpo debe ser JSON válido." }, 400, { "Cache-Control": "no-store" });
  }
  if (!Array.isArray(body)) return json({ error: "Se esperaba un arreglo de lugares." }, 400, { "Cache-Control": "no-store" });
  if (body.length > 5000) return json({ error: "El arreglo supera el límite de 5.000 lugares." }, 413, { "Cache-Control": "no-store" });
  const valid = body.every((place) => place && typeof place === "object" && !Array.isArray(place)
    && typeof place.id === "string" && place.id.length <= 120
    && typeof place.name === "string" && place.name.trim().length > 0 && place.name.length <= 200
    && ((place.lat === null && place.lng === null)
      || (place.lat !== null && place.lng !== null
        && Number.isFinite(Number(place.lat)) && Number(place.lat) >= -90 && Number(place.lat) <= 90
        && Number.isFinite(Number(place.lng)) && Number(place.lng) >= -180 && Number(place.lng) <= 180)));
  if (!valid) return json({ error: "Uno o más lugares tienen datos inválidos." }, 400, { "Cache-Control": "no-store" });
  await env.MAPA_KV.put("LUGARES_JSON", JSON.stringify(body));
  return json({ ok: true, count: body.length }, 200, { "Cache-Control": "no-store" });
}
