export function isAdminRequest(request, env) {
  const expected = typeof env.ADMIN_PASS === "string" ? env.ADMIN_PASS.trim() : "";
  const authorization = request.headers.get("Authorization") || "";
  const supplied = /^Bearer\s+/i.test(authorization) ? authorization.replace(/^Bearer\s+/i, "").trim() : "";
  return Boolean(expected && supplied === expected);
}
