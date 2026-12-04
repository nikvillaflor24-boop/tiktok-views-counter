const STORAGE_KEY = "tiktok_views_counter_state_v1";
const MILESTONES = [
  1000, 5000, 10000, 25000, 50000, 100000,
  250000, 500000, 1000000, 5000000, 10000000
];

const els = {
  videoTabs: document.getElementById("videoTabs"),
  addVideoBtn: document.getElementById("addVideoBtn"),
  deleteVideoBtn: document.getElementById("deleteVideoBtn"),
  videoLabel: document.getElementById("videoLabel"),
  videoUrl: document.getElementById("videoUrl"),
  startViews: document.getElementById("startViews"),
  growthRate: document.getElementById("growthRate"),
  toggleBtn: document.getElementById("toggleBtn"),
  boostBtn: document.getElementById("boostBtn"),
  resetBtn: document.getElementById("resetBtn"),
  soundToggle: document.getElementById("soundToggle"),
  statusText: document.getElementById("statusText"),
  activeVideoTitle: document.getElementById("activeVideoTitle"),
  viewCount: document.getElementById("viewCount"),
  deltaBadge: document.getElementById("deltaBadge"),
  vpmStat: document.getElementById("vpmStat"),
  gainStat: document.getElementById("gainStat"),
  milestoneStat: document.getElementById("milestoneStat"),
  progressStat: document.getElementById("progressStat"),
  progressBar: document.getElementById("progressBar"),
  activityLog: document.getElementById("activityLog")
};

function formatNum(n) {
  return Math.floor(Number(n) || 0).toLocaleString("en-US");
}

function nowTime() {
  return new Date().toLocaleTimeString([], { hour12: false });
}

function createVideoRecord(index = 1, overrides = {}) {
  const startViews = Math.max(0, Number(overrides.baseViews ?? 124850) || 0);
  const highestMilestone = MILESTONES.filter((m) => m <= startViews).pop() || 0;
  return {
    id: overrides.id || `vid_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    label: overrides.label || `Video #${index}`,
    url: overrides.url || "https://www.tiktok.com/@creator/video/7400000000000000000",
    baseViews: startViews,
    currentViews: Number(overrides.currentViews ?? startViews) || startViews,
    sessionGain: Number(overrides.sessionGain ?? 0) || 0,
    ratePerSec: Math.max(0, Number(overrides.ratePerSec ?? 12) || 0),
    running: overrides.running !== undefined ? Boolean(overrides.running) : true,
    lastPassedMilestone: Number(overrides.lastPassedMilestone ?? highestMilestone) || highestMilestone,
    logs: Array.isArray(overrides.logs)
      ? overrides.logs.slice(0, 25)
      : [{ message: `Counter initialized at ${formatNum(startViews)} views`, time: nowTime() }]
  };
}

function loadAppState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createVideoRecord(1);
      return {
        activeId: initial.id,
        soundEnabled: true,
        videos: [initial]
      };
    }
    const parsed = JSON.parse(raw);
    const videos = Array.isArray(parsed.videos) && parsed.videos.length > 0
      ? parsed.videos.map((v, idx) => createVideoRecord(idx + 1, v))
      : [createVideoRecord(1)];
    const activeId = videos.some((v) => v.id === parsed.activeId)
      ? parsed.activeId
      : videos[0].id;

    return {
      activeId,
      soundEnabled: parsed.soundEnabled !== undefined ? Boolean(parsed.soundEnabled) : true,
      videos
    };
  } catch (_) {
    const fallback = createVideoRecord(1);
    return {
      activeId: fallback.id,
      soundEnabled: true,
      videos: [fallback]
    };
  }
}

let appState = loadAppState();

function saveAppState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
  } catch (_) {
    // Ignore storage quota or private-mode errors
  }
}

function getActiveVideo() {
  return appState.videos.find((v) => v.id === appState.activeId) || appState.videos[0];
}

function playChime() {
  if (!appState.soundEnabled) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(990, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.23);
  } catch (_) {
    // Ignore audio errors when autoplay is blocked
  }
}

function addLog(video, message) {
  video.logs.unshift({ message, time: nowTime() });
  if (video.logs.length > 25) {
    video.logs.length = 25;
  }
}

function getNextMilestone(views) {
  for (const m of MILESTONES) {
    if (m > views) return m;
  }
  const step = 10000000;
  return (Math.floor(views / step) + 1) * step;
}

function renderTabs() {
  els.videoTabs.innerHTML = "";
  appState.videos.forEach((video) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.role = "tab";
    btn.setAttribute("aria-selected", String(video.id === appState.activeId));
    btn.className = `video-tab${video.id === appState.activeId ? " active" : ""}${video.running ? " running" : ""}`;

    const dot = document.createElement("span");
    dot.className = "tab-dot";

    const title = document.createElement("span");
    title.textContent = video.label;

    const views = document.createElement("span");
    views.className = "tab-views";
    views.textContent = formatNum(video.currentViews);

    btn.append(dot, title, views);
    btn.addEventListener("click", () => {
      appState.activeId = video.id;
      syncInputsFromActiveVideo();
      saveAppState();
      render(false);
    });

    els.videoTabs.appendChild(btn);
  });
}

function renderLogs(video) {
  els.activityLog.innerHTML = "";
  video.logs.forEach((entry) => {
    const li = document.createElement("li");
    li.className = "activity-item";

    const msgSpan = document.createElement("span");
    msgSpan.textContent = entry.message;

    const timeEl = document.createElement("time");
    timeEl.textContent = entry.time;

    li.append(msgSpan, timeEl);
    els.activityLog.appendChild(li);
  });
}

function render(animateBump = false) {
  const video = getActiveVideo();
  const viewsInt = Math.floor(video.currentViews);

  els.activeVideoTitle.textContent = video.label;
  els.viewCount.textContent = formatNum(viewsInt);

  if (animateBump) {
    els.viewCount.classList.remove("bump");
    void els.viewCount.offsetWidth;
    els.viewCount.classList.add("bump");
  }

  const gainInt = Math.floor(video.sessionGain);
  els.deltaBadge.textContent = `+${formatNum(gainInt)} since session start`;
  els.gainStat.textContent = `+${formatNum(gainInt)}`;
  els.vpmStat.textContent = formatNum(video.ratePerSec * 60);

  const nextM = getNextMilestone(viewsInt);
  const prevM = MILESTONES.filter((m) => m < nextM).pop() || 0;
  const span = Math.max(1, nextM - prevM);
  const pct = Math.min(100, Math.max(0, ((viewsInt - prevM) / span) * 100));

  els.milestoneStat.textContent = formatNum(nextM);
  els.progressStat.textContent = `${pct.toFixed(1)}%`;
  els.progressBar.style.width = `${pct}%`;

  els.toggleBtn.textContent = video.running ? "Pause Counter" : "Resume Counter";
  els.deleteVideoBtn.disabled = appState.videos.length <= 1;
  els.soundToggle.checked = appState.soundEnabled;
  els.statusText.textContent = `Mode: Simulated Live Stream • ${video.running ? "Active" : "Paused"} • Saved in localStorage`;

  renderTabs();
  renderLogs(video);
}

function syncInputsFromActiveVideo() {
  const video = getActiveVideo();
  els.videoLabel.value = video.label;
  els.videoUrl.value = video.url;
  els.startViews.value = String(video.baseViews);
  els.growthRate.value = String(video.ratePerSec);
}

function addViews(video, amount, sourceLabel = null) {
  if (amount <= 0) return;
  video.currentViews += amount;
  video.sessionGain += amount;

  for (const m of MILESTONES) {
    if (video.currentViews >= m && video.lastPassedMilestone < m) {
      video.lastPassedMilestone = m;
      if (video.id === appState.activeId) {
        playChime();
      }
      addLog(video, `Milestone reached: ${formatNum(m)} views!`);
    }
  }

  if (sourceLabel) {
    addLog(video, sourceLabel);
  }
}

function resetCurrentVideo() {
  const video = getActiveVideo();
  const start = Math.max(0, Number(els.startViews.value) || 0);
  const rate = Math.max(0, Number(els.growthRate.value) || 0);

  video.baseViews = start;
  video.currentViews = start;
  video.sessionGain = 0;
  video.ratePerSec = rate;
  video.lastPassedMilestone = MILESTONES.filter((m) => m <= start).pop() || 0;
  video.logs = [{ message: `Counter reset to ${formatNum(start)} views`, time: nowTime() }];

  saveAppState();
  render(false);
}

function createNewVideo() {
  const nextIndex = appState.videos.length + 1;
  const created = createVideoRecord(nextIndex, {
    label: `Video #${nextIndex}`,
    baseViews: 10000 * nextIndex,
    currentViews: 10000 * nextIndex,
    ratePerSec: 8 + nextIndex * 2
  });
  appState.videos.push(created);
  appState.activeId = created.id;
  syncInputsFromActiveVideo();
  saveAppState();
  render(false);
}

function deleteCurrentVideo() {
  if (appState.videos.length <= 1) return;
  appState.videos = appState.videos.filter((v) => v.id !== appState.activeId);
  appState.activeId = appState.videos[0].id;
  syncInputsFromActiveVideo();
  saveAppState();
  render(false);
}

els.addVideoBtn.addEventListener("click", createNewVideo);
els.deleteVideoBtn.addEventListener("click", deleteCurrentVideo);

els.videoLabel.addEventListener("input", () => {
  const video = getActiveVideo();
  video.label = els.videoLabel.value.trim() || "Untitled Video";
  saveAppState();
  render(false);
});

els.videoUrl.addEventListener("input", () => {
  const video = getActiveVideo();
  video.url = els.videoUrl.value.trim();
  saveAppState();
});

els.toggleBtn.addEventListener("click", () => {
  const video = getActiveVideo();
  video.running = !video.running;
  addLog(video, video.running ? "Counter resumed" : "Counter paused");
  saveAppState();
  render(false);
});

els.boostBtn.addEventListener("click", () => {
  const video = getActiveVideo();
  addViews(video, 500, "Manual boost: +500 views");
  saveAppState();
  render(true);
});

els.resetBtn.addEventListener("click", resetCurrentVideo);

els.growthRate.addEventListener("input", () => {
  const video = getActiveVideo();
  video.ratePerSec = Math.max(0, Number(els.growthRate.value) || 0);
  saveAppState();
  render(false);
});

els.startViews.addEventListener("change", resetCurrentVideo);

els.soundToggle.addEventListener("change", () => {
  appState.soundEnabled = els.soundToggle.checked;
  saveAppState();
});

// Tick every 500ms across all running tracked videos
setInterval(() => {
  let anyTicked = false;
  let activeTicked = false;

  appState.videos.forEach((video) => {
    if (!video.running || video.ratePerSec <= 0) return;
    const jitter = 0.75 + Math.random() * 0.5;
    const increment = video.ratePerSec * 0.5 * jitter;
    addViews(video, increment);
    anyTicked = true;
    if (video.id === appState.activeId) {
      activeTicked = true;
    }
  });

  if (anyTicked) {
    saveAppState();
    render(activeTicked);
  }
}, 500);

syncInputsFromActiveVideo();
render(false);