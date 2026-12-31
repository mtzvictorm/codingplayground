import { createElement } from "../createElement.js";
import { createRobotHead } from "./robot.js";

/** Creates the robot's head with a speech bubble beside it. */
export function createRobotMessage(faceName, ...content) {
  return createElement("div", { className: "robot-message" },
    createRobotHead(faceName),
    createElement("div", { className: "bubble" }, ...content),
  );
}
