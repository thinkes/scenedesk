import { defineFilm } from "/@scenedesk/engine/runtime/film.js";
import { plainStyle } from "/@scenedesk/engine/runtime/plain.js";
import { makeCanvas } from "/@scenedesk/engine/runtime/canvas.js";
const shots = [
  { id: "s01", from: "film.start", module: "./shots/s01.js", scene: "farm", size: "wide", angle: "eye" },
  { id: "s02", from: "l02", module: "./shots/s02.js", scene: "road", size: "medium", angle: "eye" },
];
const { ctx } = makeCanvas(16, 16, "webgl2");
ctx.getExtension("WEBGL_lose_context").loseContext();
defineFilm({ style: plainStyle(), shots });
