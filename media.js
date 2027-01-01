/* Local, progressively enhanced media. Only validated clips enter this manifest. */
(() => {
  "use strict";
  const assets = {
    menu: "./assets/opening-kling.mp4",
    scenes: { 0: "./assets/scene-01.mp4", 1: "./assets/scene-02.mp4", 2: "./assets/scene-03.mp4", 3: "./assets/scene-04.mp4", 4: "./assets/scene-05.mp4", 5: "./assets/scene-06.mp4", 6: "./assets/scene-07.mp4", 7: "./assets/scene-08.mp4", 8: "./assets/scene-09.mp4", 9: "./assets/scene-10.mp4" },
    report: "./assets/ending.mp4",
    music: "./assets/palace-theme.mp3",
    tension: "./assets/palace-tension.mp3",
    cues: {
      choice: "./assets/sfx-choice.mp3",
      feedback: "./assets/sfx-feedback.mp3",
      transition: "./assets/sfx-transition.mp3",
    },
  };
  const videos = {};
  const reduction = matchMedia("(prefers-reduced-motion: reduce)");
  const getPref = (key, fallback) => {
    try { const value = localStorage.getItem(key); return value === null ? fallback : value === "1"; }
    catch (_) { return fallback; }
  };
  const setPref = (key, value) => {
    try { localStorage.setItem(key, value ? "1" : "0"); } catch (_) {}
  };
  let motion = getPref("zh-motion", !reduction.matches && !navigator.connection?.saveData);
  let musicOn = false;
  let active = "menu";
  let sceneIndex = -1;
  let track;
  let fx;
  const tenseScenes = new Set([2, 3, 8, 9]);
  const trackSource = () => active === "play" && tenseScenes.has(sceneIndex) ? assets.tension : assets.music;
  const updateControls = () => {
    document.querySelectorAll("[data-media-toggle]").forEach(button => {
      const isMusic = button.dataset.mediaToggle === "music";
      const on = isMusic ? musicOn : motion;
      button.setAttribute("aria-pressed", String(on));
      button.textContent = (isMusic ? "声音" : "动效") + (on ? "开" : "关");
    });
  };
  const hide = (video, discard = false) => {
    video.pause();
    video.classList.remove("is-playing");
    video.closest(".screen").classList.remove("has-cinematic");
    if (discard && video.hasAttribute("src")) { video.removeAttribute("src"); video.load(); }
  };
  const getSource = name => name === "play" ? assets.scenes[sceneIndex] : assets[name];
  const refresh = () => {
    Object.entries(videos).forEach(([name, video]) => {
      const source = getSource(name);
      if (name !== active || document.hidden || !motion || !source) {
        hide(video, name !== active || !motion);
        return;
      }
      if (video.getAttribute("src") !== source) {
        hide(video);
        video.src = source;
        video.load();
      }
      if (video.ended) {
        video.classList.add("is-playing");
        video.closest(".screen").classList.add("has-cinematic");
        return;
      }
      if (video.paused) video.play().catch(() => hide(video));
    });
  };
  const refreshMusic = () => {
    if (!track) return;
    if (!musicOn || document.hidden) { track.pause(); if (fx) fx.pause(); return; }
    const source = trackSource();
    if (track.getAttribute("src") !== source) {
      track.pause();
      track.src = source;
    }
    track.play().catch(() => { musicOn = false; updateControls(); });
  };
  function cue(name) {
    if (!musicOn || document.hidden || !assets.cues[name]) return;
    if (!fx) { fx = new Audio(); fx.preload = "none"; fx.volume = 0.42; }
    fx.pause();
    fx.src = assets.cues[name];
    fx.play().catch(() => {});
  };
  function init() {
    Object.assign(videos, {
      menu: document.querySelector("#menuFilm"),
      play: document.querySelector("#sceneFilm"),
      report: document.querySelector("#reportFilm"),
    });
    Object.entries(videos).forEach(([name, video]) => {
      video.muted = true;
      video.addEventListener("playing", () => {
        if (active !== name || !motion || document.hidden) { hide(video); return; }
        video.classList.add("is-playing");
        video.closest(".screen").classList.add("has-cinematic");
      });
      video.addEventListener("error", () => hide(video));
    });
    track = new Audio();
    track.preload = "none";
    track.src = assets.music;
    track.loop = true;
    track.volume = 0.6;
    document.querySelectorAll("[data-media-toggle]").forEach(button => {
      button.addEventListener("click", () => {
        if (button.dataset.mediaToggle === "music") { musicOn = !musicOn; refreshMusic(); }
        else { motion = !motion; setPref("zh-motion", motion); refresh(); }
        updateControls();
      });
    });
    document.addEventListener("visibilitychange", () => { refresh(); refreshMusic(); });
    updateControls();
    refresh();
  }
  function screen(name) {
    if (name === "menu") sceneIndex = -1;
    active = name;
    refresh();
    refreshMusic();
  }
  function scene(index) {
    if (index === sceneIndex) return;
    sceneIndex = index;
    if (active === "play") { refresh(); refreshMusic(); }
  }
  window.ZH_MEDIA = { init, screen, scene, cue };
})();
