/**
 * Creates an HTML element with its properties and children in one step.
 * Use textContent for text, so that student code is never treated as HTML.
 */
export function createElement(tagName, properties = {}, ...children) {
  const element = Object.assign(document.createElement(tagName), properties);
  element.append(...children);
  return element;
}
