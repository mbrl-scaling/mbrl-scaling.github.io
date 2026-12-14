const agentPlayer = document.querySelector("[data-agent]");
const agentTrials = JSON.parse(agentPlayer.querySelector("[data-agent-trials]").textContent);
const agentVideo = agentPlayer.querySelector("[data-agent-video]");
const agentTabs = [...agentPlayer.querySelectorAll("[data-agent-task]")];
const agentTransport = agentPlayer.querySelector("[data-agent-transport]");
const agentPlay = agentTransport.querySelector("[data-agent-play]");
const agentFullscreen = agentTransport.querySelector("[data-agent-fullscreen]");
const agentScrubber = agentTransport.querySelector("input");
const agentPosition = agentTransport.querySelector("[data-agent-position]");
const agentPhase = agentPlayer.querySelector("[data-agent-phase]");
const agentAction = agentPlayer.querySelector("[data-agent-action]");
const agentNote = agentPlayer.querySelector("[data-agent-note]");
const agentTime = agentPlayer.querySelector("[data-agent-time]");
const agentChapters = agentPlayer.querySelector("[data-agent-chapters]");
const agentOutcome = agentPlayer.querySelector("[data-agent-outcome]");
let agentTrial = agentTrials[0];
let agentCue;
let agentChapter;
let agentInView = false;
let agentPausedByUser = false;

function agentIsFullscreen() {
  return policyHDSession?.video === agentVideo;
}

function agentAutoplayAllowed() {
  return !agentPausedByUser && !reducedMotion.matches && !navigator.connection?.saveData;
}

function syncAgentVisibility() {
  if (agentIsFullscreen()) return;
  if (!agentInView || document.hidden) {
    agentVideo.pause();
  } else if (agentAutoplayAllowed() && agentVideo.paused) {
    if (agentVideo.ended) advanceAgentTrial();
    else playPreviewVideo(agentVideo);
  }
}

function agentClock(seconds) {
  const elapsed = Math.floor(seconds);
  return `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")}`;
}

function updateAgentReplay() {
  const video = agentIsFullscreen() ? policyHDVideo : agentVideo;
  const time = video.currentTime;
  const duration = video.duration;
  agentPosition.textContent = agentClock(time);
  agentScrubber.value = time;
  agentScrubber.style.setProperty("--played", `${duration ? time / duration * 100 : 0}%`);

  const cue = agentTrial.cues.findLast(item => item.time <= time) || agentTrial.cues[0];
  if (cue !== agentCue) {
    agentCue = cue;
    agentPlayer.dataset.phase = cue.phase.toLowerCase();
    agentPhase.textContent = cue.phase;
    agentAction.textContent = cue.title;
    agentNote.textContent = cue.detail;
  }
  const elapsed = time >= agentTrial.terminalReplay ? agentTrial.terminalElapsed : Math.min(time * agentTrial.speed, agentTrial.lastCapture);
  agentTime.textContent = agentClock(elapsed);

  const chapter = [...agentChapters.children].findLast(item => Number(item.firstElementChild.dataset.time) <= time);
  if (chapter !== agentChapter) {
    agentChapter?.firstElementChild.removeAttribute("aria-current");
    chapter?.firstElementChild.setAttribute("aria-current", "step");
    agentChapter = chapter;
  }
}

function renderAgentChapters() {
  agentChapters.replaceChildren(...agentTrial.chapters.map(cue => {
    const row = document.createElement("li");
    const button = document.createElement("button");
    const title = document.createElement("span");
    const time = document.createElement("time");
    button.type = "button";
    button.dataset.time = cue.time;
    title.textContent = cue.chapter;
    time.textContent = agentClock(cue.elapsed);
    button.append(title, time);
    row.append(button);
    return row;
  }));
}

function advanceAgentTrial() {
  if (!agentAutoplayAllowed() || document.hidden || (!agentInView && !agentIsFullscreen())) return;
  selectAgentTrial((agentTrials.indexOf(agentTrial) + 1) % agentTrials.length);
}

function selectAgentTrial(index) {
  agentPausedByUser = false;
  if (agentTrial === agentTrials[index]) {
    playPreviewVideo(agentVideo);
    return;
  }
  agentVideo.pause();
  agentTrial = agentTrials[index];
  agentTabs.forEach((button, i) => button.setAttribute("aria-pressed", String(i === index)));
  agentVideo.dataset.poster = agentTrial.poster;
  agentVideo.dataset.fullSource = agentTrial.full;
  agentVideo.poster = agentTrial.poster;
  agentVideo.setAttribute("aria-label", `${agentTrial.title} head-camera replay`);
  agentVideo.src = agentTrial.preview;
  agentOutcome.textContent = agentTrial.result;
  agentOutcome.dataset.tone = agentTrial.tone;
  agentScrubber.disabled = true;
  renderAgentChapters();
  if (agentIsFullscreen()) {
    // Keep the same fullscreen player and return to the matching preview on close.
    policyHDSession.time = 0;
    policyHDSession.playing = true;
    policyHDVideo.poster = agentTrial.poster;
    policyHDVideo.setAttribute("aria-label", agentVideo.getAttribute("aria-label"));
    policyHDVideo.src = agentTrial.full;
    policyHDVideo.play().catch(() => {});
  } else {
    playPreviewVideo(agentVideo);
  }
  updateAgentReplay();
}

function toggleAgentPlayback() {
  agentPausedByUser = !agentVideo.paused;
  if (agentPausedByUser) agentVideo.pause();
  else playPreviewVideo(agentVideo);
}

agentTabs.forEach((button, index) => button.addEventListener("click", () => selectAgentTrial(index)));
agentPlay.addEventListener("click", () => {
  agentPausedByUser = false;
  agentVideo.currentTime = 0;
  updateAgentReplay();
  playPreviewVideo(agentVideo);
});
agentVideo.addEventListener("click", () => { if (!agentVideo.controls) toggleAgentPlayback(); });
agentScrubber.addEventListener("input", () => { agentVideo.currentTime = Number(agentScrubber.value); });
agentChapters.addEventListener("click", event => {
  const button = event.target.closest("button[data-time]");
  if (!button) return;
  agentPausedByUser = false;
  agentVideo.currentTime = Number(button.dataset.time);
  playPreviewVideo(agentVideo);
});
agentVideo.addEventListener("loadedmetadata", () => {
  agentScrubber.disabled = false;
  agentScrubber.max = agentVideo.duration;
  updateAgentReplay();
});
["timeupdate", "seeking", "play", "pause", "ended"].forEach(event => agentVideo.addEventListener(event, updateAgentReplay));

agentVideo.addEventListener("ended", () => {
  if (!agentIsFullscreen()) advanceAgentTrial();
});

if (policyHD.showModal) {
  policyHDVideo.addEventListener("timeupdate", () => {
    if (agentIsFullscreen()) updateAgentReplay();
  });
  policyHDVideo.addEventListener("ended", () => {
    if (agentIsFullscreen()) advanceAgentTrial();
  });
  agentFullscreen.hidden = false;
  agentFullscreen.addEventListener("click", () => {
    openFullscreenVideo(agentVideo);
    if (!agentIsFullscreen()) return;
    policyHD.addEventListener("close", () => {
      // The shared player's close handler has restored this trial's preview.
      agentPausedByUser = agentVideo.paused && !agentVideo.ended;
      updateAgentReplay();
    }, { once: true });
  });
} else {
  agentTransport.setAttribute("data-no-fullscreen", "");
}
agentVideo.controls = false;
agentTransport.hidden = false;
agentChapters.hidden = false;
renderAgentChapters();
updateAgentReplay();

const agentPosterObserver = new IntersectionObserver(([entry]) => {
  if (entry.isIntersecting) {
    showVideoPoster(agentVideo);
    agentPosterObserver.disconnect();
  }
}, {rootMargin: "360px 0px"});
agentPosterObserver.observe(agentVideo);
new IntersectionObserver(entries => {
  const entry = entries.at(-1);
  // Start when the demonstration is visible, and tolerate small scrolls during playback.
  if (entry.intersectionRatio >= .4) agentInView = true;
  else if (!entry.isIntersecting || !entry.intersectionRatio) agentInView = false;
  syncAgentVisibility();
}, { threshold: [0, .4] }).observe(agentVideo);
document.addEventListener("visibilitychange", syncAgentVisibility);
