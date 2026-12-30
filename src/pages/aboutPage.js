/** Shows the page for parents and teachers. Its text is in index.html. */
export function showAboutPage(container) {
  const aboutTemplate = document.getElementById("about");
  container.replaceChildren(aboutTemplate.content.cloneNode(true));
}
