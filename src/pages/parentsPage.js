/** Shows the page for parents and teachers. Its text is in index.html. */
export function showParentsPage(container) {
  const parentsTemplate = document.getElementById("parents-and-teachers");
  container.replaceChildren(parentsTemplate.content.cloneNode(true));
}
