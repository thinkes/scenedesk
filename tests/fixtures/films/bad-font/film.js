import { defineFilm } from "/@scenedesk/engine/runtime/film.js";
import { plainStyle } from "/@scenedesk/engine/runtime/plain.js";
const shots = [
  { id: "s01", from: "film.start", module: "./shots/s01.js", scene: "farm", size: "wide", angle: "eye" },
  { id: "s02", from: "l02", module: "./shots/s02.js", scene: "road", size: "medium", angle: "eye" },
];
const face = new FontFace("Broken", "url(/no-such-font.ttf)");
document.fonts.add(face);
face.load().catch(() => {});
defineFilm({ style: plainStyle(), shots });
