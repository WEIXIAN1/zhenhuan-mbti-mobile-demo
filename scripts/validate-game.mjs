// Deterministic interaction/logic regression checks using a minimal DOM mock.
// This is not a real-browser layout, media decoding, or accessibility test.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url));
const nodes = new Map();
const makeNode = () => ({
  hidden: true, innerHTML: "", textContent: "", dataset: {},
  style: {setProperty() {}},
  classList: {add() {}, remove() {}, toggle() {}},
  setAttribute() {}, addEventListener() {}, contains() { return false; },
  querySelectorAll() { return []; },
});
const document = {
  documentElement: makeNode(),
  querySelector(selector) {
    if (!nodes.has(selector)) nodes.set(selector, makeNode());
    return nodes.get(selector);
  },
  querySelectorAll() { return []; },
  addEventListener() {},
};
const location = {hash:"", href:"https://example.test/"};
const media = {
  active:"menu", index:null, init(){},
  screen(name){ this.active = name; },
  scene(index){ this.index = index; },
  cue(){},
};
const env = vm.createContext({
  assert, document, location,
  window: {ZH_MEDIA: media, setInterval: () => 1, clearInterval: () => {}},
  history: {replaceState(_a, _b, value) {
    location.hash = value.startsWith("#") ? value : "";
    location.href = "https://example.test/" + location.hash;
  }},
  btoa, atob, escape, unescape,
});
vm.runInContext(fs.readFileSync(root + "content.js","utf8"), env);
vm.runInContext(fs.readFileSync(root + "app.js","utf8"), env);
const result = vm.runInContext(`
  (() => {
    const covered = new Set();
    let combinations = 0, turns = 0, pairScores = 0;
    for (let c = 0; c < 16; c++) {
      state.currentIndex = c;
      state.targetIndex = c;
      normalizeTargetSelection();
      assert.notEqual(state.currentIndex, state.targetIndex);
      const options = getSelectableTargetEntries();
      assert.equal(options.length, 15);
      assert.ok(!options.some(x => x.index === c));
      for (const {index:t} of options) {
        state.currentIndex = c;
        state.targetIndex = t;
        startGame();
        assert.equal(state.rounds.length, 10);
        assert.equal(window.ZH_MEDIA.active, "play");
        for (let r = 0; r < 10; r++) {
          assert.equal(state.roundIndex, r);
          assert.equal(window.ZH_MEDIA.index, state.rounds[r].sceneArt);
          finishTyping();
          const choice = (c + t + r) % 4;
          covered.add(r + ":" + choice);
          chooseOption(choice, r);
          assert.equal(state.recaps.length, r + 1);
          chooseOption(choice, r); // rapid/stale click
          assert.equal(state.recaps.length, r + 1);
          finishTyping();
          nextRound();
          turns++;
        }
        assert.equal(window.ZH_MEDIA.active, "report");
        assert.equal(state.recaps.length, 10);
        const report = getReportData();
        assert.ok(Number.isFinite(report.score) && report.score >= 0 && report.score <= 100);
        assert.equal(Object.keys(report.traitScores).length, 8);
        const roundtrip = parseShareHash();
        assert.equal(roundtrip.currentIndex, c);
        assert.equal(roundtrip.targetIndex, t);
        assert.equal(roundtrip.score, report.score);
        assert.equal(roundtrip.recaps.length, 10);
        assert.equal(JSON.stringify(roundtrip.traitScores), JSON.stringify(report.traitScores));
        assert.equal(roundtrip.xp, report.xp);
        assert.equal(JSON.stringify(roundtrip.recaps), JSON.stringify(report.recaps));
        assert.ok(location.hash.length <= 80, "choice-only hash should stay compact");
        combinations++;
      }
    }
    for (const target of mbtiCast) for (const round of contentBundle.rounds) for (const choice of round.choices) {
      const score = scoreChoiceForTarget(choice, target);
      assert.ok(Number.isFinite(score) && score >= 0 && score <= 100);
      const feedback = buildMbtiFeedback(round, choice, score, target);
      if (score === 100) assert.ok(!feedback.short.includes("存在偏差"));
      if (choice === getTargetChoice(round, target)) assert.ok(feedback.yourChoice.includes("正是本轮模型推荐"));
      pairScores++;
    }
    const previousHash = location.hash;
    const payload = JSON.parse(decodeURIComponent(escape(atob(previousHash.slice(7)))));
    assert.equal(payload.v, 3);
    const badChoices = {...payload, q:"9999999999"};
    location.hash = "#share=" + btoa(JSON.stringify(badChoices));
    assert.equal(parseShareHash(), null);
    payload.c = -1;
    location.hash = "#share=" + btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
    assert.equal(parseShareHash(), null);
    location.hash = "#share=not-base64!";
    assert.equal(parseShareHash(), null);
    location.hash = previousHash;
    const decoded = parseShareHash();
    const legacy = {v:2,c:decoded.currentIndex,t:decoded.targetIndex,s:decoded.score,x:decoded.xp,ts:decoded.traitScores,r:decoded.recaps.map(item=>({...item,feedback:"旧版反馈"}))};
    location.hash = "#share=" + btoa(unescape(encodeURIComponent(JSON.stringify(legacy))));
    const old = parseShareHash();
    assert.equal(old.score, decoded.score);
    assert.equal(old.recaps.length, 10);
    assert.equal(old.recaps[0].feedback, decoded.recaps[0].feedback);
    location.hash = previousHash;
    decoded.recaps[0].feedback = '<img src=x onerror=alert(1)>';
    renderReport(decoded);
    assert.ok(el.recapList.innerHTML.includes("&lt;img"));
    assert.ok(!el.recapList.innerHTML.includes("<img src=x"));
    return {combinations, turns, uniqueBranches: covered.size, pairScores};
  })()
`, env);
console.log("Game logic regression passed:", result, "(mock DOM; browser playback/layout untested)");
