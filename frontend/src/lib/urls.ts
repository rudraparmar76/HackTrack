export function safeWebUrl(value: string | null | undefined) {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (["http:", "https:"].includes(url.protocol) && !url.username && !url.password) return url.href;
  } catch {}
  return undefined;
}

export function returnPath(value: string | null) {
  if (value?.startsWith("/") && !value.startsWith("//")) {
    const origin = "https://hacktrack.invalid";
    try {
      const path = new URL(value, origin);
      if (path.origin === origin && !path.pathname.startsWith("//")) return path.pathname + path.search + path.hash;
    } catch {}
  }
  return "/dashboard";
}
