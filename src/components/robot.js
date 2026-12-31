const HEAD_ONLY_VIEW = "30 0 170 148"; // the part of the drawing with the head: left, top, width and height

/**
 * Creates a picture of the robot teacher, whose drawing is in index.html.
 * The face is "hello", "loading", "happy", "thinking", "confused" or "endless".
 * Screen readers skip the picture, so the text beside it has to say everything important.
 */
export function createRobot(faceName = "hello") {
  const robotTemplate = document.getElementById("robot");
  const robot = robotTemplate.content.firstElementChild.cloneNode(true);

  for (const face of robot.querySelectorAll("[data-face]")) {
    if (face.dataset.face !== faceName) {
      face.remove();
    }
  }
  return robot;
}

/** Creates a picture of only the robot's head. */
export function createRobotHead(faceName) {
  const robot = createRobot(faceName);
  robot.querySelector(".robot-body").remove();
  robot.setAttribute("viewBox", HEAD_ONLY_VIEW);
  return robot;
}
