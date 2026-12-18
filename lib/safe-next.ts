/** Keep post-login redirects on this site. */
export function safeNextPath(value: string | null | undefined, fallback: string) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return fallback;
  }
  if (value.includes("\\") || value.includes("://") || value.includes("\n") || value.includes("\r")) {
    return fallback;
  }

  return value;
}
