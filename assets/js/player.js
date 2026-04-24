function formatTime(value) {
  if (!Number.isFinite(value)) return "0:00";
  const minutes = Math.floor(value / 60);
  const seconds = Math.floor(value % 60);
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function icon(name) {
  const icons = {
    play: `<svg viewBox="0 0 24 24"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>`,
    pause: `<svg viewBox="0 0 24 24"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>`,
    back: `<svg viewBox="0 0 24 24"><path d="M11 18V6l-8.5 6L11 18Z"></path><path d="M21 18V6l-8.5 6L21 18Z"></path></svg>`,
    forward: `<svg viewBox="0 0 24 24"><path d="M13 6v12l8.5-6L13 6Z"></path><path d="M3 6v12l8.5-6L3 6Z"></path></svg>`,
    volume: `<svg viewBox="0 0 24 24"><path d="M11 5 6 9H3v6h3l5 4V5Z"></path><path d="M16 9.5a4 4 0 0 1 0 5"></path><path d="M18.5 7a8 8 0 0 1 0 10"></path></svg>`,
    fullscreen: `<svg viewBox="0 0 24 24"><path d="M8 3H3v5"></path><path d="M16 3h5v5"></path><path d="M21 16v5h-5"></path><path d="M3 16v5h5"></path></svg>`,
  };
  return icons[name];
}

function button(className, label, svg) {
  const btn = document.createElement("button");
  btn.className = className;
  btn.type = "button";
  btn.title = label;
  btn.setAttribute("aria-label", label);
  btn.innerHTML = svg;
  return btn;
}

export function createVideoPlayer({ src, fileName = "Video" }) {
  const wrapper = document.createElement("div");
  wrapper.className = "custom-player-wrapper fade-scale-in";

  const video = document.createElement("video");
  video.id = "modalMedia";
  video.className = "modal-media";
  video.src = src;
  video.preload = "metadata";
  video.playsInline = true;
  video.setAttribute("aria-label", fileName);

  const controls = document.createElement("div");
  controls.className = "player-controls";

  const skipBackBtn = button("player-btn", "Skip back 10 seconds", icon("back"));
  const playBtn = button("player-btn primary", "Play", icon("play"));
  const skipForwardBtn = button("player-btn", "Skip forward 10 seconds", icon("forward"));

  const currentTime = document.createElement("span");
  currentTime.className = "time-text";
  currentTime.textContent = "0:00";

  const progress = document.createElement("input");
  progress.className = "progress-range";
  progress.type = "range";
  progress.min = "0";
  progress.max = "1000";
  progress.value = "0";
  progress.step = "1";
  progress.setAttribute("aria-label", "Video progress");

  const duration = document.createElement("span");
  duration.className = "time-text";
  duration.textContent = "0:00";

  const volumeIcon = document.createElement("span");
  volumeIcon.className = "volume-icon";
  volumeIcon.innerHTML = icon("volume");

  const volume = document.createElement("input");
  volume.className = "volume-range";
  volume.type = "range";
  volume.min = "0";
  volume.max = "1";
  volume.step = "0.01";
  volume.value = "1";
  volume.setAttribute("aria-label", "Volume");

  const fullscreenBtn = button("player-btn", "Fullscreen", icon("fullscreen"));

  const progressGroup = document.createElement("div");
  progressGroup.className = "progress-container";
  progressGroup.append(currentTime, progress, duration);

  const volumeGroup = document.createElement("div");
  volumeGroup.className = "volume-container";
  volumeGroup.append(volumeIcon, volume);

  controls.append(skipBackBtn, playBtn, skipForwardBtn, progressGroup, volumeGroup, fullscreenBtn);
  wrapper.append(video, controls);

  const disposers = [];
  const on = (target, eventName, handler) => {
    target.addEventListener(eventName, handler);
    disposers.push(() => target.removeEventListener(eventName, handler));
  };

  const updatePlayIcon = () => {
    playBtn.innerHTML = video.paused ? icon("play") : icon("pause");
    playBtn.title = video.paused ? "Play" : "Pause";
    playBtn.setAttribute("aria-label", playBtn.title);
  };

  const togglePlay = async () => {
    if (video.paused) {
      try {
        await video.play();
      } catch (error) {
        console.warn("Video playback was blocked by the browser.", error);
      }
    } else {
      video.pause();
    }
    updatePlayIcon();
  };

  const seekBy = (seconds) => {
    if (!Number.isFinite(video.duration)) return;
    video.currentTime = Math.min(Math.max(video.currentTime + seconds, 0), video.duration);
  };

  on(playBtn, "click", togglePlay);
  on(video, "click", togglePlay);
  on(skipBackBtn, "click", () => seekBy(-10));
  on(skipForwardBtn, "click", () => seekBy(10));

  on(video, "loadedmetadata", () => {
    duration.textContent = formatTime(video.duration);
  });

  on(video, "timeupdate", () => {
    currentTime.textContent = formatTime(video.currentTime);
    if (Number.isFinite(video.duration) && video.duration > 0) {
      progress.value = String(Math.round((video.currentTime / video.duration) * 1000));
    }
  });

  on(video, "play", updatePlayIcon);
  on(video, "pause", updatePlayIcon);
  on(video, "ended", updatePlayIcon);

  on(progress, "input", () => {
    if (!Number.isFinite(video.duration)) return;
    video.currentTime = (Number(progress.value) / 1000) * video.duration;
  });

  on(volume, "input", () => {
    video.volume = Number(volume.value);
    video.muted = video.volume === 0;
  });

  on(fullscreenBtn, "click", async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await wrapper.requestFullscreen();
      }
    } catch (error) {
      console.warn("Fullscreen request failed.", error);
    }
  });

  return {
    element: wrapper,
    video,
    destroy() {
      video.pause();
      video.removeAttribute("src");
      video.load();
      disposers.forEach((dispose) => dispose());
    },
  };
}


/* Created by Abdughafur by ❤*/