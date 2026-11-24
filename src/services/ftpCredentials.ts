/**
 * Normaliza passwords FTP leídas de .env.
 * FileZilla usa el literal; en .env a menudo queda "\$" por escape manual.
 */
export function resolveFtpPassword(
  raw: string | undefined | null,
): string {
  if (raw == null) return "";

  let value = String(raw).trim();

  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1);
  }

  // "\$" en .env → "$" real (lo que FileZilla acepta)
  value = value.replace(/\\\$/g, "$");
  // Doble backslash residual
  value = value.replace(/\\\\/g, "\\");

  return value;
}
