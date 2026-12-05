import { createVideoPlayer } from "./player.js";

function svg(name) {
  const icons = {
    close: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
    heart: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8Z"/></svg>`,
    download: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
    trash: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`,
    restore: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 2v6h6"/><path d="M3 13a9 9 0 1 0 3-7.7L3 8"/></svg>`,
    chevronLeft: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg>`,
    chevronRight: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg>`,
  };
  return icons[name];
}

export function createModalController(options) {
  const modal = document.getElementById("modal");
  const container = document.getElementById("mediaContainer");
  const title = document.getElementById("modalTitle");
  const closeBtn = document.getElementById("modalCloseBtn");
  const favoriteBtn = document.getElementById("favoriteBtn");
  const downloadBtn = document.getElementById("downloadBtn");
  const deleteBtn = document.getElementById("deleteBtn");
  const restoreBtn = document.getElementById("restoreBtn");
  const previousBtn = document.getElementById("previousBtn");
  const nextBtn = document.getElementById("nextBtn");
  const tagsPanel = document.getElementById("mediaTagsPanel");
  const tagsList = document.getElementById("mediaTagsList");
  const tagsForm = document.getElementById("mediaTagsForm");
  const tagInput = document.getElementById("mediaTagInput");

  let items = [];
  let index = -1;
  let activeUrl = null;
  let player = null;
  let callbacks = options || {};

  closeBtn.innerHTML = svg("close");
  favoriteBtn.innerHTML = svg("heart");
  downloadBtn.innerHTML = svg("download");
  deleteBtn.innerHTML = svg("trash");
  restoreBtn.innerHTML = svg("restore");
  previousBtn.innerHTML = svg("chevronLeft");
  nextBtn.innerHTML = svg("chevronRight");

  function getCurrentItem() {
    return items[index] || null;
  }

  function revokeActiveUrl() {
    if (activeUrl) {
      URL.revokeObjectURL(activeUrl);
      activeUrl = null;
    }
  }

  function destroyPlayer() {
    if (player) {
      player.destroy();
      player = null;
    }
  }

  function setActionState(item) {
    favoriteBtn.classList.toggle("active", Boolean(item.favorite));
    favoriteBtn.title = item.favorite
      ? "Remove from Favorites"
      : "Add to Favorites";
    favoriteBtn.setAttribute("aria-label", favoriteBtn.title);

    restoreBtn.hidden = !(item.deleted && callbacks.hasTrashItems);
    deleteBtn.classList.toggle("danger", true);
    deleteBtn.title = item.deleted ? "Delete Permanently" : "Move to Trash";
    deleteBtn.setAttribute("aria-label", deleteBtn.title);

    previousBtn.disabled = index <= 0;
    nextBtn.disabled = index >= items.length - 1;
  }

  function render() {
    const item = getCurrentItem();
    if (!item) return close();

    destroyPlayer();
    revokeActiveUrl();
    container.innerHTML = "";

    activeUrl = URL.createObjectURL(item.file);
    title.textContent = item.name || "Untitled media";
    setActionState(item);
    renderTags(item);

    if (item.type.startsWith("video/")) {
      player = createVideoPlayer({ src: activeUrl, fileName: item.name });
      container.appendChild(player.element);
    } else {
      const image = document.createElement("img");
      image.id = "modalMedia";
      image.className = "modal-media fade-scale-in";
      image.src = activeUrl;
      image.alt = item.name || "Photo";
      image.decoding = "async";
      container.appendChild(image);
    }
  }

  function renderTags(item) {
    tagsList.replaceChildren();
    (Array.isArray(item.tags) ? item.tags : []).forEach((tag) => {
      const chip = document.createElement("span");
      chip.className = "media-tag-chip";
      const label = document.createElement("span");
      label.textContent = tag;
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "×";
      remove.setAttribute("aria-label", `Remove tag ${tag}`);
      remove.addEventListener("click", () => changeTag(tag, false));
      chip.append(label, remove);
      tagsList.appendChild(chip);
    });
    tagsPanel.hidden = Boolean(item.deleted);
    tagInput.value = "";
    tagInput.disabled = Boolean(item.deleted);
    tagsForm.querySelector("button").disabled = Boolean(item.deleted);
  }

  async function changeTag(tag, shouldAdd) {
    const item = getCurrentItem();
    if (!item || !callbacks.updateTags || item.deleted) return;
    const current = Array.isArray(item.tags) ? [...item.tags] : [];
    const normalized = tag.trim().replace(/\s+/g, " ").slice(0, 24).toLocaleLowerCase();
    if (!normalized) return;
    const next = shouldAdd
      ? [...current.filter((entry) => entry !== normalized), normalized]
      : current.filter((entry) => entry !== normalized);
    if (next.length > 20) {
      tagInput.setCustomValidity("You can add up to 20 tags per item.");
      tagInput.reportValidity();
      return;
    }
    tagInput.setCustomValidity("");
    const updated = await callbacks.updateTags(item, next);
    items[index] = updated;
    renderTags(updated);
  }

  tagsForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const value = tagInput.value;
    if (value.trim()) changeTag(value, true);
  });

  function open(newItems, startIndex, nextCallbacks = {}) {
    items = newItems;
    index = startIndex;
    callbacks = { ...callbacks, ...nextCallbacks };
    restoreBtn.hidden = true;
    modal.classList.add("active");
    document.body.classList.add("modal-open");
    render();
  }

  function close() {
    destroyPlayer();
    revokeActiveUrl();
    container.innerHTML = "";
    tagsList.replaceChildren();
    restoreBtn.hidden = true;
    modal.classList.remove("active");
    document.body.classList.remove("modal-open");
    items = [];
    index = -1;
  }

  function isOpen() {
    return modal.classList.contains("active");
  }

  function go(delta) {
    const nextIndex = index + delta;
    if (nextIndex < 0 || nextIndex >= items.length) return;
    index = nextIndex;
    render();
  }

  closeBtn.addEventListener("click", close);
  previousBtn.addEventListener("click", () => go(-1));
  nextBtn.addEventListener("click", () => go(1));

  favoriteBtn.addEventListener("click", async () => {
    const item = getCurrentItem();
    if (!item || !callbacks.toggleFavorite) return;
    const updated = await callbacks.toggleFavorite(item);
    items[index] = updated;
    setActionState(updated);
  });

  downloadBtn.addEventListener("click", () => {
    const item = getCurrentItem();
    if (!item || !activeUrl) return;
    const link = document.createElement("a");
    link.href = activeUrl;
    link.download = item.name || `media-${item.date}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  });

  restoreBtn.addEventListener("click", async () => {
    const item = getCurrentItem();
    if (!item || !callbacks.restore) return;
    const updated = await callbacks.restore(item);
    items[index] = updated;
    setActionState(updated);
  });

  deleteBtn.addEventListener("click", async () => {
    const item = getCurrentItem();
    if (!item || !callbacks.deleteItem) return;
    const shouldClose = await callbacks.deleteItem(item);
    if (shouldClose !== false) close();
  });

  modal.addEventListener("click", (event) => {
    if (event.target === modal) close();
  });

  return {
    open,
    close,
    isOpen,
    next: () => go(1),
    previous: () => go(-1),
    deleteCurrent: () => deleteBtn.click(),
    getCurrentItem,
  };
}

/* Created by Abdughafur by ❤*/