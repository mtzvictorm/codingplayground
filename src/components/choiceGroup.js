import { createElement } from "../createElement.js";

/** Creates a question with a few choices. The type is "radio" for one answer, or "checkbox" for several. */
export function createChoiceGroup({ question, type, name, choices }) {
  const labels = choices.map((choice) =>
    createElement("label", { className: "choice" }, createElement("input", { type, name, value: choice }), choice),
  );

  return createElement("fieldset", {},
    createElement("legend", { textContent: question }),
    createElement("div", { className: "choices" }, ...labels),
  );
}
