import { createElement } from "../createElement.js";
import { createRobot } from "./robot.js";

/** Creates the classroom board with the robot teacher beside it: a whiteboard by day and a chalkboard at night. */
export function createLessonBoard(...content) {
  return createElement("div", { className: "lesson" },
    createElement("div", { className: "robot" }, createRobot()),
    createElement("div", { className: "board" }, ...content),
  );
}
