import { createElement } from "../createElement.js";

/** Creates a colored badge for a level. Without a level, it says "No level yet". */
export function createLevelBadge(level) {
  const colorClass = level ? level.name.toLowerCase() : "none";
  return createElement("span", {
    className: `badge ${colorClass}`,
    textContent: level?.name ?? "No level yet",
  });
}
