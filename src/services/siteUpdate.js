// Moves a page that is still open, or that came from the browser's cache, to the newest version of the site.
// The build adds the version to the script's address, such as main.js?v=2565d4f0b0.

const VERSION_IN_PAGE = /main\.js\?v=(\w+)"/;
const LAST_UPDATE_KEY = "updated-to";

/** The version of the site that is running, or null while developing. */
export const siteVersion = new URL(import.meta.url).searchParams.get("v");

/** Refreshes the page if there is a newer version and canRefreshSafely() returns true. */
export async function checkForUpdate(canRefreshSafely) {
  if (!siteVersion || !canRefreshSafely()) {
    return;
  }

  try {
    const latestVersion = await fetchLatestVersion();
    const isNewer = latestVersion && latestVersion !== siteVersion;
    // Refreshing once for each version avoids an endless loop if the server keeps sending the old page.
    const hasAlreadyTried = sessionStorage.getItem(LAST_UPDATE_KEY) === latestVersion;

    // The student may have opened a challenge while we waited, so check again.
    if (isNewer && !hasAlreadyTried && canRefreshSafely()) {
      sessionStorage.setItem(LAST_UPDATE_KEY, latestVersion);
      location.reload();
    }
  } catch (error) {
    console.warn("Couldn't check for a new version, so this one stays open.", error);
  }
}

async function fetchLatestVersion() {
  const response = await fetch("./", { cache: "no-cache" });
  if (!response.ok) {
    return null;
  }

  const page = await response.text();
  return page.match(VERSION_IN_PAGE)?.[1] ?? null;
}
