function bearerToken(request) {
  const authorization = request.headers.get("Authorization") || "";
  return /^Bearer\s+/i.test(authorization) ? authorization.replace(/^Bearer\s+/i, "").trim() : "";
}

export async function isAdminRequest(request, env) {
  const supplied = bearerToken(request);
  const expected = typeof env.ADMIN_PASS === "string" ? env.ADMIN_PASS.trim() : "";
  if (expected && supplied === expected) return true;

  const clientId = typeof env.GOOGLE_CLIENT_ID === "string" ? env.GOOGLE_CLIENT_ID.trim() : "";
  const allowedEmail = typeof env.ADMIN_EMAIL === "string" ? env.ADMIN_EMAIL.trim().toLowerCase() : "";
  if (!clientId || !allowedEmail || !supplied) return false;

  try {
    const response = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(supplied)}`);
    if (!response.ok) return false;
    const claims = await response.json();
    return claims.aud === clientId
      && String(claims.email || "").toLowerCase() === allowedEmail
      && String(claims.email_verified).toLowerCase() === "true"
      && Number(claims.exp) > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}
