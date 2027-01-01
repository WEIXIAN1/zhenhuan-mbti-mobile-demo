const contentBundle = window.ZH_CONTENT;
if (!contentBundle || !Array.isArray(contentBundle.cast) ||
    !Array.isArray(contentBundle.rounds) || !contentBundle.functionMap) {
  throw new Error("Content bundle is missing or invalid. Run node scripts/build-content.mjs.");
}

const { traits, functionBrief, choiceFunctionMap } = contentBundle.functionMap;
const mbtiCast = contentBundle.cast.map((item) => ({ ...item }));

const byId = Object.fromEntries(mbtiCast.map((item) => [item.id, item]));

const statMeta = [
  { key: "heart", label: "帝心" },
  { key: "prestige", label: "威信" },
  { key: "clarity", label: "清醒" },
];

const state = {
  currentIndex: 2,
  targetIndex: 0,
  roundIndex: 0,
  rounds: [],
  stats: { heart: 46, prestige: 42, clarity: 44 },
  traitScores: makeTraitScores(),
  xp: 0,
  recaps: [],
  activeSpeakerId: "zhenhuan",
};

let typingTimer = null;
let isTyping = false;
let fullDialogueText = "";
let afterTyping = null;

const $ = (selector) => document.querySelector(selector);

const el = {
  currentTypeGrid: $("#currentTypeGrid"),
  typePicker: $("#typePicker"),
  currentTypeButton: $("#currentTypeButton"),
  currentTypeLabel: $("#currentTypeLabel"),
  currentTypeMenu: $("#currentTypeMenu"),
  targetGrid: $("#targetGrid"),
  targetPrev: $("#targetPrev"),
  targetNext: $("#targetNext"),
  targetCounter: $("#targetCounter"),
  startBtn: $("#startBtn"),
  menuBtn: $("#menuBtn"),
  chapterName: $("#chapterName"),
  sceneName: $("#sceneName"),
  statStrip: $("#statStrip"),
  playSceneBg: $("#playSceneBg"),
  palacePlaque: $("#palacePlaque"),
  goalAvatar: $("#goalAvatar"),
  goalName: $("#goalName"),
  goalTrait: $("#goalTrait"),
  analysisPanel: $("#analysisPanel"),
  analysisVerdict: $("#analysisVerdict"),
  analysisScore: $("#analysisScore"),
  analysisBody: $("#analysisBody"),
  feedbackToast: $("#feedbackToast"),
  speakerAvatar: $("#speakerAvatar"),
  speakerName: $("#speakerName"),
  roundTag: $("#roundTag"),
  dialogueText: $("#dialogueText"),
  choicePanel: $("#choicePanel"),
  nextBtn: $("#nextBtn"),
  reportAvatar: $("#reportAvatar"),
  reportTitle: $("#reportTitle"),
  reportSubtitle: $("#reportSubtitle"),
  compatScore: $("#compatScore"),
  radarBars: $("#radarBars"),
  shareLine: $("#shareLine"),
  recapList: $("#recapList"),
  growthBox: $("#growthBox"),
  copyLinkBtn: $("#copyLinkBtn"),
  againBtn: $("#againBtn"),
  copyStatus: $("#copyStatus"),
};

const spriteEls = {
  zhenhuan: $("#sprite-zhenhuan"),
  anlingrong: $("#sprite-anlingrong"),
  huafei: $("#sprite-huafei"),
  emperor: $("#sprite-emperor"),
};

function init() {
  renderMenu();
  bindEvents();
  window.ZH_MEDIA.init();
  const shared = parseShareHash();
  if (shared) {
    applySharedReport(shared);
    showScreen("report");
  }
}

function bindEvents() {
  el.startBtn.addEventListener("click", startGame);
  el.menuBtn.addEventListener("click", () => showScreen("menu"));
  el.nextBtn.addEventListener("click", nextRound);
  el.currentTypeButton.addEventListener("click", toggleTypeMenu);
  document.addEventListener("click", closeTypeMenuFromOutside);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeTypeMenu();
  });
  el.againBtn.addEventListener("click", () => {
    history.replaceState(null, "", location.href.split("#")[0]);
    renderMenu();
    showScreen("menu");
  });
  el.copyLinkBtn.addEventListener("click", copyShareLink);
}

function renderMenu() {
  normalizeTargetSelection();
  renderCurrentTypePicker();

  const target = mbtiCast[state.targetIndex];
  const targetEntries = getSelectableTargetEntries();
  const targetOrder = targetEntries.findIndex((entry) => entry.index === state.targetIndex);
  el.targetCounter.textContent = `${targetOrder + 1} / ${targetEntries.length}`;
  el.targetGrid.innerHTML = `
    <article class="target-card is-selected menu-hero-card">
      <span class="avatar atlas-avatar" style="${atlasStyle(target.portrait)}"></span>
      <div class="target-card-copy">
        <strong>${target.character} · <span class="latin-token">${target.mbti}</span></strong>
        <span>${target.title}</span>
        <p>${renderMenuTargetBrief(target)}</p>
      </div>
    </article>
  `;

  el.targetPrev.onclick = () => {
    moveTarget(-1);
    renderMenu();
  };
  el.targetNext.onclick = () => {
    moveTarget(1);
    renderMenu();
  };
}

function getSelectableTargetEntries() {
  return mbtiCast
    .map((item, index) => ({ item, index }))
    .filter((entry) => entry.index !== state.currentIndex);
}

function normalizeTargetSelection() {
  if (state.targetIndex !== state.currentIndex) return;
  for (let offset = 1; offset < mbtiCast.length; offset += 1) {
    const nextIndex = (state.currentIndex + offset) % mbtiCast.length;
    if (nextIndex !== state.currentIndex) {
      state.targetIndex = nextIndex;
      return;
    }
  }
}

function moveTarget(direction) {
  const entries = getSelectableTargetEntries();
  if (!entries.length) return;
  const currentOrder = entries.findIndex((entry) => entry.index === state.targetIndex);
  const safeOrder = currentOrder === -1 ? 0 : currentOrder;
  const nextOrder = (safeOrder + direction + entries.length) % entries.length;
  state.targetIndex = entries[nextOrder].index;
}

function renderCurrentTypePicker() {
  const current = mbtiCast[state.currentIndex];
  el.currentTypeLabel.innerHTML = `<span class="latin-token">${current.mbti}</span> · ${current.character}`;
  el.currentTypeMenu.innerHTML = mbtiCast
    .map(
      (item, index) => `
        <button
          class="type-option ${index === state.currentIndex ? "is-selected" : ""}"
          data-index="${index}"
          role="option"
          aria-selected="${index === state.currentIndex}"
          type="button"
        >
          <span><b class="latin-token">${item.mbti}</b> · ${item.character}</span>
          <small>${item.title}</small>
        </button>
      `,
    )
    .join("");
  el.currentTypeMenu.querySelectorAll(".type-option").forEach((button) => {
    button.addEventListener("click", () => {
      state.currentIndex = Number(button.dataset.index);
      normalizeTargetSelection();
      closeTypeMenu();
      renderMenu();
    });
  });
}

function toggleTypeMenu(event) {
  event.stopPropagation();
  const nextOpen = el.currentTypeMenu.hidden;
  el.currentTypeMenu.hidden = !nextOpen;
  el.typePicker.classList.toggle("is-open", nextOpen);
  el.currentTypeButton.setAttribute("aria-expanded", String(nextOpen));
}

function closeTypeMenu() {
  if (!el.currentTypeMenu || el.currentTypeMenu.hidden) return;
  el.currentTypeMenu.hidden = true;
  el.typePicker.classList.remove("is-open");
  el.currentTypeButton.setAttribute("aria-expanded", "false");
}

function closeTypeMenuFromOutside(event) {
  if (!el.typePicker || el.typePicker.contains(event.target)) return;
  closeTypeMenu();
}

function renderMenuTargetBrief(target) {
  const [dominant, auxiliary] = target.stack;
  return `主导 ${traits[dominant]}，辅助 ${traits[auxiliary]}。${functionBrief[dominant]}。`;
}

function startGame() {
  normalizeTargetSelection();
  state.roundIndex = 0;
  state.rounds = buildRounds();
  state.stats = { heart: 46, prestige: 42, clarity: 44 };
  state.traitScores = makeTraitScores();
  state.xp = 0;
  state.recaps = [];
  renderGoal();
  renderRound();
  showScreen("play");
}

function buildRounds() {
  return contentBundle.rounds.map((round) => ({
    ...round,
    cast: { ...round.cast },
    choices: round.choices.map((choice) => ({
      ...choice,
      traits: [...choice.traits],
      principles: [...(choice.principles || [])],
      delta: { ...choice.delta },
    })),
  }));
}

function renderGoal() {
  const target = mbtiCast[state.targetIndex];
  setAtlas(el.goalAvatar, target.portrait);
  el.goalName.innerHTML = `${target.character} · <span class="latin-token">${target.mbti}</span>`;
  el.goalTrait.innerHTML = renderTargetBrief(target);
  const goalCard = document.querySelector("#goalCard");
  if (goalCard) goalCard.open = false;
}

function renderTargetBrief(target) {
  const [dominant, auxiliary] = target.stack;
  return `
    <span class="target-function">
      <span class="latin-token">${target.mbti}</span>：主导 ${traits[dominant]}，辅助 ${traits[auxiliary]}。
    </span>
    <span class="target-function">
      先${functionBrief[dominant]}，再${functionBrief[auxiliary]}。
    </span>
  `;
}

function renderRound() {
  const round = state.rounds[state.roundIndex];
  if (!round) {
    renderReport();
    showScreen("report");
    window.ZH_MEDIA.cue("feedback");
    return;
  }

  el.chapterName.textContent = `第 ${state.roundIndex + 1} / ${state.rounds.length} 轮`;
  el.sceneName.textContent = `${round.title} · ${round.scene}`;
  el.speakerName.textContent = round.speaker;
  el.roundTag.textContent = `名场面：${round.scene}`;
  el.palacePlaque.textContent = round.palace;
  state.activeSpeakerId = round.speakerId;
  setSpeakerAvatar(round.speakerId);
  setSceneArt(round.sceneArt);
  renderCast(round.cast, round.focus);
  renderStats();

  el.analysisPanel.hidden = true;
  el.nextBtn.hidden = true;
  el.choicePanel.hidden = true;
  el.choicePanel.innerHTML = "";
  typeDialogue(round.text, () => renderChoices(round));
}

function renderChoices(round) {
  if (state.rounds[state.roundIndex] !== round) return;
  const expectedRoundIndex = state.roundIndex;
  const keys = ["A", "B", "C", "D"];
  el.choicePanel.hidden = false;
  el.choicePanel.innerHTML = round.choices
    .map(
      (choice, index) => `
        <button class="choice-btn" data-choice="${index}" type="button">
          <span><i class="choice-key">${keys[index]}</i>${choice.text}</span>
        </button>
      `,
    )
    .join("");

  el.choicePanel.querySelectorAll("button").forEach((button) => {
    button.addEventListener("click", () => chooseOption(Number(button.dataset.choice), expectedRoundIndex));
  });
}

function chooseOption(choiceIndex, expectedRoundIndex = state.roundIndex) {
  const round = state.rounds[state.roundIndex];
  if (!round || isTyping || el.choicePanel.hidden ||
      expectedRoundIndex !== state.roundIndex ||
      !Number.isInteger(choiceIndex) || !round.choices[choiceIndex]) return;
  // Lock immediately: stale or rapid duplicate clicks must not score the next round.
  el.choicePanel.hidden = true;
  const choice = round.choices[choiceIndex];
  window.ZH_MEDIA.cue("choice");
  const target = mbtiCast[state.targetIndex];
  const alignment = scoreChoiceForTarget(choice, target);
  const gained = Math.round(alignment / 5);

  applyDelta(choice.delta);
  choice.traits.forEach((trait) => {
    state.traitScores[trait] += choice.fit * 6 + getFunctionWeight(trait, target);
  });
  state.xp += gained;
  const feedback = buildMbtiFeedback(round, choice, alignment);
  state.recaps.push({
    round: round.scene,
    label: choice.label,
    recap: choice.recap,
    traits: choice.traits,
    gained,
    alignment,
    feedback: feedback.short,
  });

  state.roundIndex += 1;
  renderChoiceFeedback(round, choice, feedback);
}

function nextRound() {
  if (el.nextBtn.hidden) return;
  if (isTyping) {
    finishTyping();
    return;
  }
  window.ZH_MEDIA.cue("transition");
  renderRound();
}

function renderChoiceFeedback(round, choice, feedback) {
  el.chapterName.textContent = `第 ${Math.min(state.roundIndex, state.rounds.length)} / ${state.rounds.length} 轮`;
  el.sceneName.textContent = `${round.title} · 分支回响`;
  el.speakerName.textContent = round.speaker;
  el.roundTag.textContent = `分支回响`;
  el.palacePlaque.textContent = round.palace;
  state.activeSpeakerId = round.speakerId;
  setSpeakerAvatar(round.speakerId);
  setSceneArt(round.sceneArt);
  renderCast(round.cast, round.focus);
  renderStats();
  el.choicePanel.hidden = true;
  el.choicePanel.innerHTML = "";
  el.nextBtn.hidden = false;
  el.nextBtn.textContent = state.roundIndex >= state.rounds.length ? "查看报告" : "进入下一幕";
  renderAnalysisPanel(feedback);
  typeDialogue(choice.recap);
}

function renderAnalysisPanel(feedback) {
  el.analysisPanel.hidden = false;
  el.analysisVerdict.textContent = "人格拆解";
  el.analysisScore.textContent = `契合 ${feedback.alignment}%`;
  el.analysisBody.innerHTML = `
    <div class="analysis-meter" aria-label="目标人格契合度 ${feedback.alignment}%">
      <i style="width:${feedback.alignment}%"></i>
    </div>
    <p><b>你的反应路径</b>${feedback.yourChoice}</p>
    <p><b>目标人格会先看</b>${feedback.targetThinking}</p>
    <p><b>如果按 TA 的思路</b>${feedback.targetChoice}</p>
    <p><b>名场面推理</b>${feedback.sceneReason}</p>
    <small>${feedback.note}</small>
  `;
}

function scoreChoiceForTarget(choice, target) {
  const weights = [34, 26, 16, 8];
  const stackScore = choice.traits.reduce((sum, fn) => sum + getFunctionWeight(fn, target), 0);
  const fitScore = choice.fit * 11;
  return clamp(Math.round(18 + fitScore + stackScore), 0, 100);
}

function getFunctionWeight(fn, target) {
  const index = target.stack.indexOf(fn);
  if (index === -1) return 4;
  return [34, 26, 16, 8][index];
}

function getTargetChoice(round, target) {
  return round.choices
    .slice()
    .sort((a, b) => scoreChoiceForTarget(b, target) - scoreChoiceForTarget(a, target))[0];
}

function buildMbtiFeedback(round, choice, alignment, target = mbtiCast[state.targetIndex]) {
  const ideal = getTargetChoice(round, target);
  const gap = clamp(100 - alignment, 0, 100);
  const idealScore = scoreChoiceForTarget(ideal, target);
  const verdict = alignment === 100 ? "达到满分契合度" : alignment === idealScore ? "本轮最高契合度" : alignment >= 80 ? "较接近目标人格" : "与目标人格存在偏差";
  const dominant = target.stack[0];
  const auxiliary = target.stack[1];
  const used = choice.traits.map((fn) => traits[fn]).join("、");
  const idealUsed = ideal.traits.map((fn) => traits[fn]).join("、");
  const lesson = round.lesson || "这个场景考验的是在压力下如何选择信息、关系和行动顺序。";
  const targetThinking = `${target.mbti} 通常先动用 ${traits[dominant]}，再由 ${traits[auxiliary]} 辅助。`;
  const targetChoice = `放在“${round.scene}”里，${target.character} 更可能选择「${ideal.label}」：${ideal.text}`;
  const contrast = ideal === choice
    ? "这正是本轮模型推荐的选择。"
    : alignment === idealScore
      ? `它和推荐选择（${idealUsed}）走的是不同决策路径，但综合契合度相同。`
      : `与推荐选择（${idealUsed}）相比，这一路径的综合契合度较低，但不代表选择本身有对错。`;
  const yourChoice = `你选择了「${choice.label}」，主要动用了 ${used}。${contrast}`;
  const note = "这里用 MBTI / 荣格功能作为大众化性格理解框架，不是临床诊断；重点是模拟“另一种人会优先看见什么”。";

  return {
    short: `${verdict}：本题契合度 ${alignment}%，差距 ${gap}%。`,
    verdict,
    alignment,
    gap,
    targetThinking,
    targetChoice,
    yourChoice,
    sceneReason: lesson,
    note,
    body: `【${verdict}】本题契合度 ${alignment}%，与 ${target.character}（${target.mbti}）差 ${gap}%。

【目标人格会怎么想】${targetThinking} ${targetChoice}

【你的选择】${yourChoice}

【情景推理】${lesson}

提示：${note}`,
  };
}



function renderReport(data = getReportData()) {
  const target = mbtiCast[data.targetIndex];
  const current = mbtiCast[data.currentIndex];
  const score = data.score;
  const missing = getMissingTraits(data.traitScores, target);
  const best = data.recaps
    .slice()
    .sort((a, b) => b.gained - a.gained)
    .slice(0, 3);

  setAtlas(el.reportAvatar, target.portrait);
  el.reportTitle.innerHTML = `<span class="latin-token">${current.mbti}</span> 的你，距离 ${target.character} 还有 ${100 - score}%`;
  el.reportSubtitle.innerHTML = `目标人格：${target.character} · <span class="latin-token">${target.mbti}</span> · ${target.title}`;
  el.compatScore.textContent = `${score}%`;
  document.documentElement.style.setProperty("--score-angle", `${Math.round(score * 3.6)}deg`);

  el.radarBars.innerHTML = renderRadar(data.traitScores, target);

  el.recapList.innerHTML = data.recaps
    .map(
      (item, index) => `
        <div class="recap-item">
          <strong>${index + 1}. ${escapeHtml(item.round)} · ${escapeHtml(item.label)} · 契合 ${item.alignment ?? item.gained * 5}%</strong>
          ${escapeHtml(item.feedback || item.recap)}
        </div>
      `,
    )
    .join("");

  el.growthBox.innerHTML =
    missing.length > 0
      ? `你最接近 ${target.character} 的名场面是：${best.map((item) => escapeHtml(item.round)).join("、")}。<br>下一步要补的是目标功能栈里的：${missing.map((key) => traits[key]).join("、")}。`
      : `这一局已经覆盖 ${target.character} 的前两位功能：${target.virtues.map((key) => traits[key]).join("、")}。`;

  el.shareLine.textContent = makeShareCopy(data);
  updateShareHash(data);
  el.copyStatus.textContent = "";
}

function renderRadar(scores, target) {
  const keys = Object.keys(traits);
  const center = { x: 160, y: 150 };
  const radius = 94;
  const playerPoints = keys.map((key, index) =>
    radarPoint(index, keys.length, clamp(scores[key] || 0, 0, 100), center, radius),
  );
  const targetPoints = keys.map((key, index) => {
    const stackIndex = target.stack.indexOf(key);
    const value = stackIndex === -1 ? 12 : [96, 80, 45, 25][stackIndex];
    return radarPoint(index, keys.length, value, center, radius);
  });
  const rings = [25, 50, 75, 100]
    .map((value) => {
      const points = keys.map((_, index) => radarPoint(index, keys.length, value, center, radius));
      return `<polygon class="radar-grid" points="${pointsToString(points)}"></polygon>`;
    })
    .join("");
  const axes = keys
    .map((key, index) => {
      const end = radarPoint(index, keys.length, 100, center, radius);
      const label = radarPoint(index, keys.length, 118, center, radius);
      return `
        <line class="radar-axis" x1="${center.x}" y1="${center.y}" x2="${end.x}" y2="${end.y}"></line>
        <text class="radar-label" x="${label.x}" y="${label.y}" text-anchor="middle" dominant-baseline="middle">${traits[key]}</text>
      `;
    })
    .join("");
  const dots = playerPoints
    .map((point) => `<circle class="radar-dot" cx="${point.x}" cy="${point.y}" r="4"></circle>`)
    .join("");

  return `
    <svg viewBox="0 0 320 300" role="img" aria-label="目标人格能力雷达图">
      ${rings}
      ${axes}
      <polygon class="radar-target" points="${pointsToString(targetPoints)}"></polygon>
      <polygon class="radar-player" points="${pointsToString(playerPoints)}"></polygon>
      ${dots}
    </svg>
    <div class="radar-legend">
      <span><i class="player-key"></i>本局表现</span>
      <span><i class="target-key"></i>目标人格</span>
    </div>
  `;
}

function radarPoint(index, total, value, center, radius) {
  const angle = -Math.PI / 2 + (index * Math.PI * 2) / total;
  const distance = (value / 100) * radius;
  return {
    x: Number((center.x + Math.cos(angle) * distance).toFixed(2)),
    y: Number((center.y + Math.sin(angle) * distance).toFixed(2)),
  };
}

function pointsToString(points) {
  return points.map((point) => `${point.x},${point.y}`).join(" ");
}

function getReportData() {
  return {
    currentIndex: state.currentIndex,
    targetIndex: state.targetIndex,
    score: calculateScore(),
    xp: state.xp,
    traitScores: state.traitScores,
    recaps: state.recaps,
  };
}

function applySharedReport(data) {
  state.currentIndex = data.currentIndex ?? state.currentIndex;
  state.targetIndex = data.targetIndex ?? state.targetIndex;
  renderReport(data);
}

function calculateScore(recaps = state.recaps) {
  const alignments = recaps.map((item) => item.alignment).filter(Number.isFinite);
  if (!alignments.length) return 0;
  const total = alignments.reduce((sum, value) => sum + clamp(value, 0, 100), 0);
  return Math.round(total / alignments.length);
}

function getMissingTraits(scores, target) {
  return target.virtues.filter((trait) => (scores[trait] || 0) < 58);
}

function makeShareCopy(data) {
  const current = mbtiCast[data.currentIndex];
  const target = mbtiCast[data.targetIndex];
  const top = data.recaps
    .slice()
    .sort((a, b) => b.gained - a.gained)[0];
  return `我用 ${current.mbti} 的自己挑战了“成为 ${target.character}”。目标人格契合度 ${data.score}%，最高光选择在【${top?.round || "名场面"}】：${top?.label || "稳住局面"}。`;
}

function updateShareHash(data) {
  const payload = encodeShare(data);
  history.replaceState(null, "", `#share=${payload}`);
}

async function copyShareLink() {
  const link = location.href;
  try {
    await navigator.clipboard.writeText(link);
    el.copyStatus.textContent = "可视化报告链接已复制。";
  } catch {
    el.copyStatus.textContent = link;
  }
}

function encodeShare(data) {
  const choices = data.recaps.map((item, i) => contentBundle.rounds[i]?.choices.findIndex(choice => choice.label === item.label));
  if (choices.length === contentBundle.rounds.length && choices.every(i => Number.isInteger(i) && i >= 0 && i <= 3)) {
    const rebuilt = rebuildSharedReport(data.currentIndex, data.targetIndex, choices.join(""));
    // Keep legacy snapshots if they use an older scoring/content revision.
    if (rebuilt.score === data.score && rebuilt.xp === data.xp &&
        Object.keys(traits).every(key => rebuilt.traitScores[key] === data.traitScores[key]) &&
        rebuilt.recaps.every((item, i) => item.alignment === data.recaps[i].alignment)) {
      return btoa(JSON.stringify({v: 3, c: data.currentIndex, t: data.targetIndex, q: choices.join("")}));
    }
  }
  const compact = {
    v: 2,
    c: data.currentIndex,
    t: data.targetIndex,
    s: data.score,
    x: data.xp,
    ts: data.traitScores,
    r: data.recaps.map((item) => ({
      round: item.round,
      label: item.label,
      recap: item.recap,
      gained: item.gained,
      alignment: item.alignment,
      feedback: item.feedback,
    })),
  };
  const json = JSON.stringify(compact);
  return btoa(unescape(encodeURIComponent(json)));
}

function rebuildSharedReport(currentIndex, targetIndex, choices) {
  const target = mbtiCast[targetIndex];
  const traitScores = makeTraitScores();
  let xp = 0;
  const recaps = contentBundle.rounds.map((round, i) => {
    const choice = round.choices[Number(choices[i])];
    const alignment = scoreChoiceForTarget(choice, target);
    const gained = Math.round(alignment / 5);
    xp += gained;
    choice.traits.forEach(trait => { traitScores[trait] += choice.fit * 6 + getFunctionWeight(trait, target); });
    return {
      round: round.scene, label: choice.label, recap: choice.recap,
      traits: choice.traits, gained, alignment,
      feedback: buildMbtiFeedback(round, choice, alignment, target).short,
    };
  });
  return {currentIndex, targetIndex, score: calculateScore(recaps), xp, traitScores, recaps};
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
}

function parseShareHash() {
  if (!location.hash.startsWith("#share=") || location.hash.length > 24000) return null;
  try {
    const compact = JSON.parse(decodeURIComponent(escape(atob(location.hash.slice(7)))));
    const validPersona = (index) => Number.isInteger(index) && index >= 0 && index < mbtiCast.length;
    const inRange = (value, lower, upper) => Number.isFinite(value) && value >= lower && value <= upper;
    const safeText = (value, max) => typeof value === "string" && value.length <= max;
    if (!compact || !validPersona(compact.c) || !validPersona(compact.t) || compact.c === compact.t) return null;
    if (compact.v === 3) {
      if (typeof compact.q !== "string" || compact.q.length !== contentBundle.rounds.length || !/^[0-3]+$/.test(compact.q)) return null;
      return rebuildSharedReport(compact.c, compact.t, compact.q);
    }
    if (compact.v !== 2 || !inRange(compact.s, 0, 100) || !inRange(compact.x, 0, 200) ||
        !Array.isArray(compact.r) || compact.r.length !== contentBundle.rounds.length ||
        !compact.ts || typeof compact.ts !== "object" || Array.isArray(compact.ts)) return null;
    if (!Object.values(compact.ts).every((value) => inRange(value, -100, 1000))) return null;
    if (!compact.r.every((item, i) => item &&
        item.round === contentBundle.rounds[i].scene &&
        contentBundle.rounds[i].choices.some(choice => choice.label === item.label) &&
        inRange(item.gained, 0, 20) && inRange(item.alignment, 0, 100) &&
        safeText(item.recap, 2000) && safeText(item.feedback, 400))) return null;
    return {
      currentIndex: compact.c,
      targetIndex: compact.t,
      score: compact.s,
      xp: compact.x,
      traitScores: normalizeTraitScores(compact.ts),
      recaps: compact.r.map((item, i) => {
        const round = contentBundle.rounds[i];
        const choice = round.choices.find(c => c.label === item.label);
        const target = mbtiCast[compact.t];
        return scoreChoiceForTarget(choice, target) === item.alignment
          ? {...item, feedback: buildMbtiFeedback(round, choice, item.alignment, target).short}
          : item;
      }),
    };
  } catch {
    return null;
  }
}

function normalizeTraitScores(raw = {}) {
  const scores = makeTraitScores();
  Object.entries(raw || {}).forEach(([key, value]) => {
    if (Object.hasOwn(scores, key)) {
      scores[key] += value;
      return;
    }
    const mapped = Object.hasOwn(choiceFunctionMap, key) ? choiceFunctionMap[key] : [];
    mapped.forEach((fn) => {
      scores[fn] += Math.round(value / mapped.length);
    });
  });
  return scores;
}

function applyDelta(delta) {
  Object.entries(delta).forEach(([key, value]) => {
    state.stats[key] = clamp(state.stats[key] + value, 0, 100);
  });
}

function renderStats() {
  el.statStrip.innerHTML = "";
}

function renderCast(cast = {}, focus) {
  Object.entries(spriteEls).forEach(([actor, node]) => {
    node.className = "sprite";
    const position = Object.entries(cast).find(([, value]) => value === actor)?.[0];
    if (!position) return;
    node.classList.add("is-visible", `pos-${position}`);
    if (actor === focus) node.classList.add("is-focus");
  });
}

function setSceneArt(index = 0) {
  const col = index % 5;
  const row = Math.floor(index / 5);
  el.playSceneBg.style.setProperty("--scene-x", `${(col * 100) / 4}%`);
  el.playSceneBg.style.setProperty("--scene-y", `${row * 100}%`);
  window.ZH_MEDIA.scene(index);
}

function setSpeakerAvatar(id) {
  const item = byId[id] || byId.zhenhuan;
  setAtlas(el.speakerAvatar, item.portrait);
}

function setAtlas(node, index) {
  node.style.cssText = atlasStyle(index);
}

function atlasStyle(index) {
  const col = index % 4;
  const row = Math.floor(index / 4);
  return `background-position:${(col * 100) / 3}% ${(row * 100) / 3}%;`;
}

function toggleSystemDrawer() {
  el.systemDrawer.hidden = !el.systemDrawer.hidden;
}

function toggleVoice() {
  audio.voiceOn = !audio.voiceOn;
  el.voiceBtn.classList.toggle("is-on", audio.voiceOn);
  el.voiceBtn.textContent = `配音：${audio.voiceOn ? "开" : "关"}`;
  if (!audio.voiceOn && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
  if (audio.voiceOn && fullDialogueText) {
    speakLine(fullDialogueText);
  }
}

function toggleAmbience() {
  audio.ambienceOn = !audio.ambienceOn;
  el.ambienceBtn.classList.toggle("is-on", audio.ambienceOn);
  el.ambienceBtn.textContent = `宫声：${audio.ambienceOn ? "开" : "关"}`;
  if (audio.ambienceOn) {
    startAmbience();
  } else {
    stopAmbience();
  }
}

function speakLine(text) {
  if (!audio.voiceOn || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const profile = getVoiceProfile(state.activeSpeakerId);
  const utterance = new SpeechSynthesisUtterance(text.replace(/[“”]/g, ""));
  utterance.lang = "zh-CN";
  utterance.rate = profile.rate;
  utterance.pitch = profile.pitch;
  utterance.volume = 0.92;
  const voice = pickVoice(profile);
  if (voice) utterance.voice = voice;
  window.speechSynthesis.speak(utterance);
}

function getVoiceProfile(id) {
  const profiles = {
    zhenhuan: { rate: 0.86, pitch: 1.05, preference: ["xiaoxiao", "huihui", "ting"] },
    anlingrong: { rate: 0.8, pitch: 1.16, preference: ["xiaoyi", "yaoyao", "xiaoxiao"] },
    huafei: { rate: 0.9, pitch: 0.92, preference: ["xiaobei", "huihui", "ting"] },
    emperor: { rate: 0.86, pitch: 0.72, preference: ["yunjian", "kang", "zhiwei"] },
    queen: { rate: 0.82, pitch: 0.86, preference: ["huihui", "ting", "xiaoxiao"] },
  };
  return profiles[id] || { rate: 0.86, pitch: 0.98, preference: ["xiaoxiao", "huihui", "ting"] };
}

function pickVoice(profile) {
  const voices = window.speechSynthesis.getVoices();
  const zhVoices = voices.filter((voice) => /zh|cmn|Chinese/i.test(`${voice.lang} ${voice.name}`));
  const pool = zhVoices.length ? zhVoices : voices;
  return (
    pool.find((voice) =>
      profile.preference.some((needle) => voice.name.toLowerCase().includes(needle)),
    ) || pool[0]
  );
}

function saveGame() {
  const payload = {
    currentIndex: state.currentIndex,
    targetIndex: state.targetIndex,
    roundIndex: state.roundIndex,
    stats: state.stats,
    traitScores: state.traitScores,
    xp: state.xp,
    recaps: state.recaps,
  };
  localStorage.setItem("zhenhuan-mbti-save", JSON.stringify(payload));
  el.drawerNote.textContent = "已存档。下次可从卷宗里读档继续。";
}

function loadGame() {
  const raw = localStorage.getItem("zhenhuan-mbti-save");
  if (!raw) {
    el.drawerNote.textContent = "还没有存档。";
    return;
  }
  try {
    const payload = JSON.parse(raw);
    state.currentIndex = payload.currentIndex ?? state.currentIndex;
    state.targetIndex = payload.targetIndex ?? state.targetIndex;
    state.roundIndex = payload.roundIndex ?? 0;
    state.rounds = buildRounds();
    state.stats = payload.stats ?? { heart: 46, prestige: 42, clarity: 44 };
    state.traitScores = payload.traitScores ?? makeTraitScores();
    state.xp = payload.xp ?? 0;
    state.recaps = payload.recaps ?? [];
    renderGoal();
    renderRound();
    el.systemDrawer.hidden = true;
    showScreen("play");
  } catch {
    el.drawerNote.textContent = "存档损坏，读档失败。";
  }
}

function ensureAudioContext() {
  if (!window.AudioContext && !window.webkitAudioContext) return null;
  audio.context ??= new (window.AudioContext || window.webkitAudioContext)();
  if (audio.context.state === "suspended") audio.context.resume();
  return audio.context;
}

function startAmbience() {
  const context = ensureAudioContext();
  if (!context) return;
  if (audio.drone) return;
  audio.gain = context.createGain();
  audio.gain.gain.value = 0.025;
  audio.drone = context.createOscillator();
  audio.drone.type = "sine";
  audio.drone.frequency.value = 146.83;
  audio.drone.connect(audio.gain);
  audio.gain.connect(context.destination);
  audio.drone.start();
}

function stopAmbience() {
  if (!audio.drone) return;
  audio.drone.stop();
  audio.drone.disconnect();
  audio.gain.disconnect();
  audio.drone = null;
  audio.gain = null;
}

function playBranchSound(fit) {
  if (!audio.ambienceOn) return;
  const context = ensureAudioContext();
  if (!context) return;
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = fit >= 3 ? "triangle" : "sine";
  osc.frequency.value = fit >= 3 ? 523.25 : 196;
  gain.gain.setValueAtTime(0.001, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.06, context.currentTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.38);
  osc.connect(gain);
  gain.connect(context.destination);
  osc.start();
  osc.stop(context.currentTime + 0.42);
}

function typeDialogue(text, onDone = null) {
  window.clearInterval(typingTimer);
  fullDialogueText = text;
  afterTyping = onDone;
  isTyping = true;
  el.dialogueText.textContent = "";
  let index = 0;

  typingTimer = window.setInterval(() => {
    index += 1;
    el.dialogueText.textContent = fullDialogueText.slice(0, index);
    if (index >= fullDialogueText.length) finishTyping();
  }, 18);
}

function finishTyping() {
  window.clearInterval(typingTimer);
  el.dialogueText.textContent = fullDialogueText;
  isTyping = false;
  const callback = afterTyping;
  afterTyping = null;
  if (callback) callback();
}

function showScreen(name) {
  if (name === "menu") {
    window.clearInterval(typingTimer);
    isTyping = false;
    afterTyping = null;
    el.choicePanel.hidden = true;
  }
  document.querySelectorAll(".screen").forEach((screen) => {
    screen.classList.toggle("is-active", screen.dataset.screen === name);
  });
  window.ZH_MEDIA.screen(name);
}

function makeTraitScores() {
  return Object.fromEntries(Object.keys(traits).map((key) => [key, 0]));
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

init();
