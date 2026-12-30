import { challenges } from "../challenges.js";
import { createElement } from "../createElement.js";
import { countSolved, isSolved } from "../services/progress.js";

// Remembers which topics are open while the site is open. It starts with the first unfinished one.
const firstUnsolved = challenges.find((challenge) => !isSolved(challenge.id)) ?? challenges[0];
const openTopics = new Set([firstUnsolved.topic]);

/** Makes a topic open the next time the challenge list appears. */
export function openTopic(topic) {
  openTopics.add(topic);
}

/** Creates a section that opens and closes, with every challenge in one topic. */
export function createTopicSection(topic) {
  const topicChallenges = challenges.filter((challenge) => challenge.topic === topic);

  const section = createElement("details", { className: "topic-box", open: openTopics.has(topic) },
    createElement("summary", {},
      createElement("h2", { textContent: topic }),
      createSolvedCount(topicChallenges),
    ),
    createElement("ul", { className: "list" }, ...topicChallenges.map(createChallengeLink)),
  );

  section.addEventListener("toggle", () => {
    if (section.open) {
      openTopics.add(topic);
    } else {
      openTopics.delete(topic);
    }
  });

  return section;
}

function createSolvedCount(topicChallenges) {
  const solved = countSolved(topicChallenges);
  if (solved === topicChallenges.length) {
    return createElement("span", { className: "good", textContent: `✓ All ${solved} solved` });
  }
  return createElement("span", { className: "mute", textContent: `${solved} of ${topicChallenges.length} solved` });
}

function createChallengeLink({ id, title }) {
  const status = isSolved(id)
    ? createElement("span", { className: "good", textContent: "✓ Solved" })
    : createElement("span", { className: "mute", textContent: "Not solved" });

  return createElement("li", {},
    createElement("a", { href: `#/challenge/${id}` }, createElement("span", { textContent: title }), status),
  );
}
