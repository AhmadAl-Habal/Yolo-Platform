/** Keep local auth origins aligned with the listener before starting either service. */
export function validateLocalWebOrigin(baseUrl, webPort) {
  if (!baseUrl) return;
  let url;
  try { url = new URL(baseUrl); } catch { throw new Error("BETTER_AUTH_URL must be a valid URL."); }
  if (!["localhost", "127.0.0.1"].includes(url.hostname)) return;
  const originPort = url.port || (url.protocol === "https:" ? "443" : "80");
  if (originPort !== String(webPort)) throw new Error("BETTER_AUTH_URL and WEB_PORT use different local ports. Set them to the same port in .env before starting LocalVision.");
}
