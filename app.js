const hero = document.querySelector("#hero-video");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const compactHero = matchMedia("(max-aspect-ratio: 4/5)");
const heroScreen = hero.parentElement;
const heroPoster = heroScreen.querySelector(".hero-poster img");
const carousel = document.querySelector("#hero-carousel");
const carouselContext = carousel.getContext("2d", { alpha: false });
const carouselFrame = document.createElement("canvas");
const carouselFrameContext = carouselFrame.getContext("2d", { alpha: false });
const heroFrameRate = 12;
// Row bounds in the two encoded 36-rollout videos, including caption strips.
const landscapeRows = { width: 3840, height: 2376, count: 6, top: 16, inset: 12, rowHeight: 384, pitch: 392, speed: 32 };
const portraitRows = { width: 1440, height: 3464, count: 12, top: 12, inset: 6, rowHeight: 283, pitch: 287, speed: 19 };
let heroVisible = false;
let heroPosterReady = false;
let cachedCarouselFrame;
let carouselAnimation = 0;
let carouselTime = 0;
let previousCarouselTick;

function paintCarousel() {
  if (!carouselContext || !carouselFrameContext) return;
  const rows = compactHero.matches ? portraitRows : landscapeRows;
  const { width, height } = hero.getBoundingClientRect();
  if (!width || !height) return;

  const density = Math.min(devicePixelRatio, 2, 2560 / width, 1800 / height);
  const pixelWidth = Math.round(width * density);
  const pixelHeight = Math.round(height * density);
  if (carousel.width !== pixelWidth || carousel.height !== pixelHeight) {
    carousel.width = carouselFrame.width = pixelWidth;
    carousel.height = carouselFrame.height = pixelHeight;
    cachedCarouselFrame = undefined;
  }
  const hasVideoFrame = !hero.seeking && hero.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA;
  // Keep the last painted frame while the video seeks back to the start.
  if (!hasVideoFrame && cachedCarouselFrame === undefined) return;
  if (hasVideoFrame) {
    const frameKey = Math.floor(hero.currentTime * heroFrameRate);
    if (frameKey !== cachedCarouselFrame) {
      carouselFrameContext.drawImage(hero, 0, 0, pixelWidth, pixelHeight);
      cachedCarouselFrame = frameKey;
    }
  }

  carouselContext.fillStyle = "#0d1017";
  carouselContext.fillRect(0, 0, pixelWidth, pixelHeight);
  const x = Math.round(rows.inset * pixelWidth / rows.width);
  const stripWidth = pixelWidth - 2 * x;
  const scaleY = pixelHeight / rows.height;
  for (let row = 0; row < rows.count; row++) {
    const top = rows.top + row * rows.pitch;
    const y = Math.round(top * scaleY);
    const h = Math.round((top + rows.rowHeight) * scaleY) - y;
    const distance = Math.floor(carouselTime * (rows.speed + row % 3 * 3) * density) % stripWidth;
    const split = row % 2 === 0 ? distance : (stripWidth - distance) % stripWidth;
    const tail = stripWidth - split;
    carouselContext.drawImage(carouselFrame, x + split, y, tail, h, x, y, tail, h);
    if (split) carouselContext.drawImage(carouselFrame, x, y, split, h, x + tail, y, split, h);
  }
  carousel.hidden = false;
}

function animateCarousel(now) {
  carouselAnimation = 0;
  if (hero.paused || reducedMotion.matches) return;
  const elapsed = previousCarouselTick === undefined ? 0 : now - previousCarouselTick;
  if (!elapsed || elapsed >= 1000 / 30 - 1) {
    carouselTime += Math.min(elapsed, 100) / 1000;
    previousCarouselTick = now;
    paintCarousel();
  }
  carouselAnimation = requestAnimationFrame(animateCarousel);
}

function startCarousel() {
  if (!carouselContext || carouselAnimation || hero.paused || reducedMotion.matches) return;
  previousCarouselTick = undefined;
  carouselAnimation = requestAnimationFrame(animateCarousel);
}

function stopCarousel() {
  cancelAnimationFrame(carouselAnimation);
  carouselAnimation = 0;
  previousCarouselTick = undefined;
}

function syncHeroPlayback() {
  if (heroPosterReady && heroVisible && !reducedMotion.matches && !navigator.connection?.saveData) {
    const source = compactHero.matches ? hero.dataset.mobileSource : hero.dataset.desktopSource;
    if (hero.getAttribute("src") !== source) {
      carousel.hidden = true;
      cachedCarouselFrame = undefined;
      heroScreen.removeAttribute("data-video-ready");
      hero.src = source;
    }
    hero.play().catch(() => {});
  } else {
    hero.pause();
  }
}

hero.addEventListener("playing", startCarousel);
hero.addEventListener("pause", () => {
  stopCarousel();
  paintCarousel();
});
hero.addEventListener("loadeddata", () => {
  heroScreen.setAttribute("data-video-ready", "");
  paintCarousel();
});
hero.addEventListener("seeked", paintCarousel);
new ResizeObserver(paintCarousel).observe(heroScreen);
compactHero.addEventListener("change", syncHeroPlayback);
heroPoster.decode().catch(() => {}).then(() => {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    heroPosterReady = true;
    syncHeroPlayback();
  }));
});

const header = document.querySelector(".site-header");
new IntersectionObserver(([entry]) => {
  header.toggleAttribute("data-on-hero", entry.isIntersecting);
}, { rootMargin: `-${header.offsetHeight}px 0px 0px 0px` }).observe(heroScreen);

const pageNav = document.querySelector(".page-nav");
const navToggle = document.querySelector(".nav-toggle");
const pageSections = [...pageNav.querySelectorAll("a")].map(link => ({
  link,
  section: document.getElementById(link.hash.slice(1)),
}));
// Keep an incoming deep link aligned while the diagrams above it settle.
const initialSection = pageSections.find(({ link }) => link.hash === location.hash);
if (initialSection && performance.getEntriesByType("navigation")[0]?.type === "navigate") {
  const initialJump = new AbortController();
  const align = () => initialSection.section.scrollIntoView({ block: "start", behavior: "instant" });
  const layoutObserver = new ResizeObserver(align);
  function stopAligning() {
    layoutObserver.disconnect();
    initialJump.abort();
  }
  for (const event of ["pointerdown", "wheel", "keydown", "touchstart", "hashchange"]) {
    window.addEventListener(event, stopAligning, { signal: initialJump.signal, passive: true });
  }
  window.addEventListener("load", () => {
    layoutObserver.observe(document.body);
    setTimeout(stopAligning, 1200);
  }, { once: true, signal: initialJump.signal });
}

let activePageSection;
let navUpdateFrame = 0;

function updatePageNav() {
  navUpdateFrame = 0;
  const readingLine = header.offsetHeight + 44;
  const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
  const current = atEnd ? pageSections.at(-1) : pageSections.findLast(({ section }) => section.getBoundingClientRect().top <= readingLine);
  pageNav.toggleAttribute("data-in-article", Boolean(current));
  if (current === activePageSection) return;
  activePageSection?.link.removeAttribute("aria-current");
  current?.link.setAttribute("aria-current", "location");
  activePageSection = current;
}

function schedulePageNavUpdate() {
  if (!navUpdateFrame) navUpdateFrame = requestAnimationFrame(updatePageNav);
}

function setPageNavOpen(open) {
  pageNav.toggleAttribute("data-open", open);
  navToggle.setAttribute("aria-expanded", String(open));
}

navToggle.hidden = false;
navToggle.addEventListener("click", () => setPageNavOpen(!pageNav.hasAttribute("data-open")));
pageNav.addEventListener("click", event => {
  if (event.target.closest("a")) setPageNavOpen(false);
});
document.addEventListener("pointerdown", event => {
  if (pageNav.hasAttribute("data-open") && !pageNav.contains(event.target) && !navToggle.contains(event.target)) {
    setPageNavOpen(false);
  }
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && pageNav.hasAttribute("data-open")) {
    setPageNavOpen(false);
    navToggle.focus();
  }
});
matchMedia("(min-width: 1280px)").addEventListener("change", () => setPageNavOpen(false));
window.addEventListener("scroll", schedulePageNavUpdate, { passive: true });
window.addEventListener("resize", schedulePageNavUpdate);
window.addEventListener("load", schedulePageNavUpdate, { once: true });
updatePageNav();

reducedMotion.addEventListener("change", syncHeroPlayback);
navigator.connection?.addEventListener("change", syncHeroPlayback);
new IntersectionObserver(([entry]) => {
  heroVisible = entry.intersectionRatio >= .25;
  syncHeroPlayback();
}, { threshold: .25 }).observe(heroScreen);

function prepareMethodMedia(figure, stage) {
  const preview = stage.querySelector(".method-preview");
  const thumbnail = preview.querySelector(".method-preview-thumb img");
  const detail = preview.querySelector(".method-preview-detail");
  const detailImage = detail.querySelector("img");
  const images = [...stage.querySelectorAll("img[data-src]:not([hidden])")];
  const reel = stage.querySelector("video[data-poster]");
  let previewStarted = false;
  let loading;
  figure.setAttribute("data-media-pending", "");

  function loadPreview() {
    if (previewStarted) return;
    previewStarted = true;
    previewNear.disconnect();
    detailImage.loading = "eager";
    detailImage.decode().then(() => { detail.hidden = false; }).catch(() => {});
  }

  function prepare() {
    if (loading) return loading;
    near.disconnect();
    loadPreview();
    loading = thumbnail.decode().catch(() => {}).then(async () => {
      const frames = images.map(image => {
        image.loading = "eager";
        image.src = image.dataset.src;
        return image.decode();
      });
      if (reel) {
        const poster = new Image();
        poster.src = reel.dataset.poster;
        frames.push(poster.decode().then(() => { reel.poster = poster.src; }));
      }
      await Promise.all(frames);
      preview.hidden = true;
      figure.removeAttribute("data-media-pending");
      return true;
    }).catch(() => {
      loading = undefined;
      return false;
    });
    return loading;
  }

  const previewNear = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) loadPreview();
  }, { rootMargin: "1200px 0px" });
  previewNear.observe(stage);
  const near = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) prepare();
  }, { rootMargin: "320px 0px" });
  near.observe(stage);
  return prepare;
}

// Re-entering the viewport resumes a diagram. Replay always starts a new pass.
function mountMethodReplay(figure, duration, draw, { threshold = .27, reset, onPlayback } = {}) {
  const stage = figure.querySelector(".method-media-stage");
  const button = figure.querySelector(".chart-replay");
  const prepare = prepareMethodMedia(figure, stage);
  let visible = false;
  let autoplay = !navigator.connection?.saveData;
  let elapsed = 0;
  let previous, frame;

  function pause() {
    cancelAnimationFrame(frame);
    frame = previous = undefined;
    onPlayback?.(false);
  }

  function tick(now) {
    elapsed = Math.min(duration, elapsed + Math.min(now - (previous ?? now), 100));
    previous = now;
    draw(elapsed);
    if (elapsed < duration) frame = requestAnimationFrame(tick);
    else {
      autoplay = false;
      pause();
    }
  }

  async function play(restart = false) {
    if (reducedMotion.matches || !await prepare()) return;
    if (reducedMotion.matches) return;
    if (restart) {
      pause();
      elapsed = 0;
      autoplay = true;
      reset?.();
    } else if (!visible || !autoplay || frame !== undefined) return;
    onPlayback?.(true);
    draw(elapsed);
    frame = requestAnimationFrame(tick);
  }

  button.hidden = reducedMotion.matches;
  button.addEventListener("click", () => {
    if (stage.getBoundingClientRect().top < header.offsetHeight) {
      figure.scrollIntoView({ block: "start", behavior: "smooth" });
    }
    play(true);
  });
  reducedMotion.addEventListener("change", () => {
    button.hidden = reducedMotion.matches;
    pause();
    draw(elapsed);
    if (visible && autoplay && !reducedMotion.matches) play();
  });
  new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= threshold;
    if (visible && autoplay) play();
    else if (!visible && frame !== undefined) pause();
  }, { threshold }).observe(stage);
}

const policyBatch = document.querySelector("[data-policy-all]");
const policyVideos = [...document.querySelectorAll(".policy-case video")];
const policyHD = document.querySelector("#policy-hd-dialog");
const policyHDStage = policyHD.querySelector(".policy-hd-stage");
const policyHDVideo = policyHD.querySelector("video");
const policyHDStatus = policyHD.querySelector(".policy-hd-status");
let policyHDSession;

function showVideoPoster(video) {
  if (!video.poster) video.poster = video.dataset.poster;
}

const policyPosterObserver = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    showVideoPoster(entry.target);
    policyPosterObserver.unobserve(entry.target);
  }
}, { rootMargin: "360px 0px" });

function playPreviewVideo(video) {
  showVideoPoster(video);
  return video.play().catch(() => {});
}

const policyObserver = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.intersectionRatio < .6) continue;
    const video = entry.target;
    policyObserver.unobserve(video);
    if (!reducedMotion.matches && !navigator.connection?.saveData && video.paused && video.currentTime === 0) {
      playPreviewVideo(video);
    }
  }
}, { threshold: .6 });

function updatePolicyBatch() {
  const playing = policyVideos.some(video => !video.paused && !video.ended);
  policyBatch.querySelector("span").textContent = playing ? "Pause all" : "Play all";
  policyBatch.toggleAttribute("data-playing", playing);
}

policyBatch.hidden = false;
policyBatch.addEventListener("click", () => {
  policyObserver.disconnect();
  const shouldPlay = !policyBatch.hasAttribute("data-playing");
  policyVideos.forEach(video => {
    if (shouldPlay) playPreviewVideo(video);
    else video.pause();
  });
  updatePolicyBatch();
});

function policyFullscreenPoster(video) {
  if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || video.seeking) return video.poster;
  const frame = document.createElement("canvas");
  frame.width = video.videoWidth;
  frame.height = video.videoHeight;
  const context = frame.getContext("2d");
  if (!context) return video.poster;
  context.drawImage(video, 0, 0);
  return frame.toDataURL("image/webp", .85);
}

function openFullscreenVideo(video) {
  if (policyHDSession) return;
  showVideoPoster(video);
  policyHDSession = {
    video,
    time: video.currentTime,
    playing: !video.paused && !video.ended,
    native: false,
  };
  video.pause();

  policyHDStatus.hidden = true;
  policyHDVideo.poster = policyFullscreenPoster(video);
  policyHDVideo.setAttribute("aria-label", video.getAttribute("aria-label"));
  policyHD.showModal();
  policyHDVideo.src = video.dataset.fullSource;
  policyHDVideo.currentTime = policyHDSession.time;
  if (policyHDSession.playing) policyHDVideo.play().catch(() => {});
  if (document.fullscreenEnabled && policyHDStage.requestFullscreen) {
    policyHDStage.requestFullscreen().then(() => {
      if (!policyHD.open && policyHD.contains(document.fullscreenElement)) {
        return document.exitFullscreen();
      }
    }).catch(() => {});
  }
}

policyHD.querySelector("button").addEventListener("click", () => policyHD.close());
policyHDVideo.addEventListener("error", () => {
  if (policyHDSession) policyHDStatus.hidden = false;
});
document.addEventListener("fullscreenchange", event => {
  if (!policyHDSession || !policyHD.open) return;
  if (policyHD.contains(document.fullscreenElement)) policyHDSession.native = true;
  else if (policyHDSession.native || policyHD.contains(event.target)) policyHD.close();
});
policyHD.addEventListener("close", () => {
  const session = policyHDSession;
  if (!session) return;
  policyHDSession = undefined;
  if (policyHD.contains(document.fullscreenElement)) document.exitFullscreen().catch(() => {});

  const hasPlayback = policyHDVideo.readyState >= HTMLMediaElement.HAVE_METADATA && !policyHDVideo.error;
  const time = hasPlayback ? policyHDVideo.currentTime : session.time;
  const playing = hasPlayback ? !policyHDVideo.paused && !policyHDVideo.ended : session.playing;
  policyHDVideo.pause();
  policyHDVideo.removeAttribute("src");
  policyHDVideo.removeAttribute("poster");
  policyHDVideo.load();

  session.video.currentTime = Math.min(time, session.video.duration || time);
  if (playing) playPreviewVideo(session.video);
});

document.querySelectorAll(".policy-case").forEach(card => {
  const video = card.querySelector("video");
  const transport = card.querySelector("[data-policy-transport]");
  const play = transport.querySelector(".policy-play");
  const expand = transport.querySelector(".policy-fullscreen");
  const seek = transport.querySelector("input");
  const time = transport.querySelector("output");

  function togglePolicyVideo() {
    policyObserver.unobserve(video);
    if (video.paused) playPreviewVideo(video);
    else video.pause();
  }

  function updatePolicyControls() {
    play.toggleAttribute("data-playing", !video.paused && !video.ended);
    play.setAttribute("aria-label", video.paused || video.ended ? "Play comparison" : "Pause comparison");
    const seconds = Math.floor(video.currentTime);
    time.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
    seek.value = video.currentTime;
    seek.style.setProperty("--played", `${video.duration ? video.currentTime / video.duration * 100 : 0}%`);
  }

  video.addEventListener("loadedmetadata", () => {
    seek.max = video.duration;
    seek.disabled = false;
  });
  ["play", "pause", "ended", "seeking", "timeupdate"].forEach(event => video.addEventListener(event, updatePolicyControls));
  ["play", "pause", "ended", "error"].forEach(event => video.addEventListener(event, updatePolicyBatch));

  play.addEventListener("click", togglePolicyVideo);
  video.addEventListener("click", () => { if (!video.controls) togglePolicyVideo(); });
  seek.addEventListener("input", () => { video.currentTime = Number(seek.value); });
  if (policyHD.showModal) {
    expand.hidden = false;
    expand.addEventListener("click", () => {
      policyObserver.unobserve(video);
      openFullscreenVideo(video);
    });
  } else {
    transport.setAttribute("data-no-fullscreen", "");
  }
  video.controls = false;
  transport.hidden = false;
  policyPosterObserver.observe(video);
  policyObserver.observe(video);
});

const dialog = document.querySelector("#figure-dialog");
const dialogImage = dialog.querySelector("img");
const figureTitle = dialog.querySelector("#figure-title");
const closeFigure = dialog.querySelector("button");
let figureTrigger;

document.querySelectorAll("[data-zoom]").forEach(link => {
  link.addEventListener("click", event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !dialog.showModal) return;
    event.preventDefault();
    figureTrigger = link;
    figureTitle.textContent = link.dataset.zoom;
    dialogImage.alt = link.querySelector("img").alt;
    dialogImage.src = link.href;
    dialog.showModal();
  });
});

closeFigure.addEventListener("click", () => dialog.close());
dialog.addEventListener("click", event => {
  if (event.target === dialog) dialog.close();
});
dialog.addEventListener("close", () => figureTrigger?.focus());

const citationCopy = document.querySelector(".citation-copy");
const bibtex = document.getElementById("bibtex");
if (citationCopy && bibtex && navigator.clipboard?.writeText) {
  const label = citationCopy.querySelector("span");
  const defaultLabel = label.textContent;
  let resetLabel;
  citationCopy.hidden = false;
  citationCopy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(bibtex.textContent);
      label.textContent = "Copied!";
    } catch {
      const selection = window.getSelection();
      selection.selectAllChildren(bibtex);
      label.textContent = "Selected · Copy manually";
    }
    clearTimeout(resetLabel);
    resetLabel = setTimeout(() => { label.textContent = defaultLabel; }, 2400);
  });
}
