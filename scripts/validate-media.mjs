// Browser-independent controller contract test. Actual decoding/rendering requires a browser.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const code = fs.readFileSync(path.join(root, "media.js"), "utf8");
const classList = () => {
  const items = new Set();
  return { add: n => items.add(n), remove: n => items.delete(n), contains: n => items.has(n) };
};
class Target {
  constructor() { this.events = {}; this.attrs = {}; this.classList = classList(); }
  addEventListener(name, fn) { (this.events[name] ??= []).push(fn); }
  emit(name) { for (const fn of this.events[name] ?? []) fn(); }
  setAttribute(name, value) { this.attrs[name] = String(value); }
  getAttribute(name) { return this.attrs[name] ?? null; }
  hasAttribute(name) { return name in this.attrs; }
  removeAttribute(name) { delete this.attrs[name]; }
}
class Video extends Target {
  constructor() { super(); this.paused = true; this.ended = false; this.parent = new Target(); }
  set src(value) { this.setAttribute("src", value); this.ended = false; }
  get src() { return this.getAttribute("src"); }
  load() { this.paused = true; this.ended = false; }
  play() { this.paused = false; this.emit("playing"); return Promise.resolve(); }
  pause() { this.paused = true; }
  closest() { return this.parent; }
}
function boot({ reduce = false, saveData = false } = {}) {
  const videos = { "#menuFilm": new Video(), "#sceneFilm": new Video(), "#reportFilm": new Video() };
  const buttons = ["music", "motion"].map(key => Object.assign(new Target(), {dataset: { mediaToggle: key }}));
  const document = Object.assign(new Target(), {
    hidden: false, querySelector: key => videos[key],
    querySelectorAll: () => buttons,
  });
  let track;
  const audioInstances = [];
  class Audio extends Video { constructor() { super(); audioInstances.push(this); track ??= this; } }
  const context = vm.createContext({
    window: {}, document, Audio, matchMedia: () => ({matches: reduce}), navigator: {connection: {saveData}},
    localStorage: {getItem: () => null, setItem: () => {}},
  });
  vm.runInContext(code, context);
  const media = context.window.ZH_MEDIA;
  media.init();
  return { media, videos, buttons, document, track, audioInstances };
}
const app = boot();
const {media, videos, buttons, document, track} = app;
const menu = videos["#menuFilm"], scene = videos["#sceneFilm"];
assert.equal(menu.src, "./assets/opening-kling.mp4");
assert.equal(menu.paused, false);
assert.equal(track.paused, true, "music must be off before user gesture");
media.scene(0);
media.screen("play");
assert.equal(menu.src, null);
assert.equal(scene.src, "./assets/scene-01.mp4");
assert.equal(scene.classList.contains("is-playing"), true);
for (let i = 1; i < 10; i++) {
  media.scene(i);
  assert.equal(scene.src, "./assets/scene-" + String(i + 1).padStart(2, "0") + ".mp4");
}
scene.emit("error");
assert.equal(scene.classList.contains("is-playing"), false, "failed clip falls back to static art");
media.scene(8);
assert.equal(scene.src, "./assets/scene-09.mp4");
buttons[1].emit("click");
assert.equal(scene.src, null);
assert.equal(scene.parent.classList.contains("has-cinematic"), false);
buttons[1].emit("click");
assert.equal(scene.src, "./assets/scene-09.mp4");
buttons[0].emit("click");
assert.equal(track.paused, false);
assert.equal(track.src, "./assets/palace-tension.mp3");
media.scene(4);
assert.equal(track.src, "./assets/palace-theme.mp3");
media.cue("choice");
assert.equal(app.audioInstances[1].src, "./assets/sfx-choice.mp3");
assert.equal(app.audioInstances[1].paused, false);
document.hidden = true;
document.emit("visibilitychange");
assert.equal(track.paused, true);
assert.equal(app.audioInstances[1].paused, true);
assert.equal(scene.paused, true);
document.hidden = false;
document.emit("visibilitychange");
assert.equal(track.paused, false);
assert.equal(scene.paused, false);
media.screen("report");
assert.equal(scene.src, null);
assert.equal(videos["#reportFilm"].src, "./assets/ending.mp4");
assert.equal(videos["#reportFilm"].paused, false);
buttons[0].emit("click");
assert.equal(track.paused, true);
for (const opts of [{reduce:true}, {saveData:true}]) {
  const a = boot(opts);
  assert.equal(a.videos["#menuFilm"].src, null);
  assert.equal(a.buttons[1].getAttribute("aria-pressed"), "false");
}
const assetRefs = [...code.matchAll(/"\.\/assets\/([^"]+)"/g)].map(match => match[1]);
for(const file of assetRefs) assert.ok(fs.statSync(path.join(root, "assets", file)).size > 0, file);
console.log(`Media controller contract passed; ${assetRefs.length} referenced files exist. Browser playback and A/V perception not covered.`);
