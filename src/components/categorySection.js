import { createElement } from "../createElement.js";
import { getChallenges } from "../services/challenges.js";
import { countSolved, isSolved } from "../services/progress.js";

let openCategoryIds; // which categories are open on the challenge list, while the site is open

/** Makes a category open the next time the challenge list appears. */
export function openCategory(categoryId) {
  getOpenCategoryIds().add(categoryId);
}

/** Creates a section that opens and closes, with every challenge in one category. */
export function createCategorySection(category) {
  const categoryChallenges = getChallenges().filter((challenge) => challenge.category === category.id);
  const openIds = getOpenCategoryIds();

  const section = createElement("details", { className: "category-box", open: openIds.has(category.id) },
    createElement("summary", {},
      createElement("h2", { textContent: category.name }),
      createSolvedCount(categoryChallenges),
    ),
    createElement("ul", { className: "list" }, ...categoryChallenges.map(createChallengeLink)),
  );

  section.addEventListener("toggle", () => {
    if (section.open) {
      openIds.add(category.id);
    } else {
      openIds.delete(category.id);
    }
  });

  return section;
}

// The first category that isn't finished starts open.
function getOpenCategoryIds() {
  if (!openCategoryIds) {
    const challenges = getChallenges();
    const firstUnsolved = challenges.find((challenge) => !isSolved(challenge.id)) ?? challenges[0];
    openCategoryIds = new Set([firstUnsolved.category]);
  }
  return openCategoryIds;
}

function createSolvedCount(categoryChallenges) {
  const solved = countSolved(categoryChallenges);
  if (solved === categoryChallenges.length) {
    return createElement("span", { className: "good", textContent: `✓ All ${solved} solved` });
  }
  return createElement("span", { className: "mute", textContent: `${solved} of ${categoryChallenges.length} solved` });
}

function createChallengeLink({ id, title }) {
  const status = isSolved(id)
    ? createElement("span", { className: "good", textContent: "✓ Solved" })
    : createElement("span", { className: "mute", textContent: "Not solved" });

  return createElement("li", {},
    createElement("a", { href: `#/challenge/${id}` }, createElement("span", { textContent: title }), status),
  );
}
