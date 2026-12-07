export async function onRequestGet({ env }) {
  const clientId = env.GOOGLE_CLIENT_ID || "";
  return new Response(JSON.stringify({ clientId, enabled: Boolean(clientId && env.ADMIN_EMAIL) }), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
