import { defineFilm } from "/@scenedesk/engine/runtime/film.js";
import { plainStyle } from "/@scenedesk/engine/runtime/plain.js";
const shots = [
  { id: "s01", from: "film.start", module: "./shots/s01.js", scene: "farm", size: "wide", angle: "eye" },
  { id: "s02", from: "l02", module: "./shots/s02.js", scene: "road", size: "medium", angle: "eye" },
];
defineFilm({ style: plainStyle(), shots }).ready.then(() => setTimeout(() => { throw new Error("boom after ready"); }, 0));
