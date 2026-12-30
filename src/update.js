// Moves a page that is still open, or came from the browser's cache, to the newest version of the site.
export const version = new URL(import.meta.url).searchParams.get("v");

// Reloads only when canReload() is true, and only once for each new version, so it can't loop.
export async function checkForUpdate(canReload) {
  if (!version || !canReload()) return;
  try {
    const page = await fetch("./", { cache: "no-cache" });
    const latest = page.ok && (await page.text()).match(/main\.js\?v=(\w+)"/)?.[1];
    if (!latest || latest === version || sessionStorage.getItem("updated-to") === latest || !canReload()) return;
    sessionStorage.setItem("updated-to", latest);
    location.reload();
  } catch { /* offline, or storage is blocked: keep using this version */ }
}
