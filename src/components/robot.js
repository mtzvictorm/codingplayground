/**
 * Creates a picture of the robot teacher, whose drawing is in index.html.
 * Screen readers skip it, so the text beside it has to say everything important.
 */
export function createRobot() {
  const robotTemplate = document.getElementById("robot");
  return robotTemplate.content.cloneNode(true);
}
