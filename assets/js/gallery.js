import {
  addMedia,
  bulkDeletePermanently,
  bulkUpdateMedia,
  deleteMediaPermanently,
  getAllMedia,
  getDatabaseEstimate,
  isQuotaError,
  updateMedia,
} from "./db.js";
import { createModalController } from "./modal.js";

const ALL_ALBUMS = "All Albums";
const DEFAULT_ALBUM = "Library";

const state = {
  media: [],
  visibleItems: [],
  currentView: "all",
  currentAlbum: ALL_ALBUMS,
  currentTag: null,
  searchQuery: "",
  selectedIds: new Set(),
  selectionMode: false,
  renderUrls: new Map(),
  observer: null,
  generatedAlbums: new Set([DEFAULT_ALBUM]),
  newestFirst: true,
  appearance: "system",
};

const els = {
  body: document.body,
  burgerMenu: document.getElementById("burgerMenu"),
  sidebar: document.getElementById("sidebar"),
  overlay: document.getElementById("overlay"),
  viewTitle: document.getElementById("viewTitle"),
  libraryToolbar: document.getElementById("libraryToolbar"),
  sectionHeading: document.getElementById("sectionHeading"),
  itemCount: document.getElementById("itemCount"),
  gridSize: document.getElementById("gridSize"),
  sortToggle: document.getElementById("sortToggle"),
  settingsBtn: document.getElementById("settingsBtn"),
  settingsSheet: document.getElementById("settingsSheet"),
  settingsBackdrop: document.getElementById("settingsBackdrop"),
  settingsCloseBtn: document.getElementById("settingsCloseBtn"),
  appearanceSelect: document.getElementById("appearanceSelect"),
  settingsGridSize: document.getElementById("settingsGridSize"),
  settingsSort: document.getElementById("settingsSort"),
  resetSettingsBtn: document.getElementById("resetSettingsBtn"),
  fileInput: document.getElementById("fileInput"),
  grid: document.getElementById("grid"),
  emptyHint: document.getElementById("emptyHint"),
  aboutView: document.getElementById("aboutView"),
  galleryView: document.getElementById("galleryView"),
  searchInput: document.getElementById("searchInput"),
  albumNav: document.getElementById("albumNav"),
  tagNav: document.getElementById("tagNav"),
  addAlbumBtn: document.getElementById("addAlbumBtn"),
  importAlbumLabel: document.getElementById("importAlbumLabel"),
  bulkBar: document.getElementById("bulkBar"),
  selectedCount: document.getElementById("selectedCount"),
  bulkDeleteBtn: document.getElementById("bulkDeleteBtn"),
  bulkDownloadBtn: document.getElementById("bulkDownloadBtn"),
  bulkFavoriteBtn: document.getElementById("bulkFavoriteBtn"),
  bulkMoveBtn: document.getElementById("bulkMoveBtn"),
  clearSelectionBtn: document.getElementById("clearSelectionBtn"),
  selectModeBtn: document.getElementById("selectModeBtn"),
  loadingOverlay: document.getElementById("loadingOverlay"),
  loadingText: document.getElementById("loadingText"),
  dragOverlay: document.getElementById("dragOverlay"),
  dialog: document.getElementById("systemDialog"),
  dialogTitle: document.getElementById("dialogTitle"),
  dialogMessage: document.getElementById("dialogMessage"),
  dialogInput: document.getElementById("dialogInput"),
  btnCancel: document.getElementById("btnCancel"),
  btnConfirm: document.getElementById("btnConfirm"),
};

const modal = createModalController({
  toggleFavorite,
  restore: restoreItem,
  deleteItem: deleteItemFromModal,
});

function svg(name) {
  const icons = {
    image: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>`,
    video: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M23 7l-7 5 7 5V7z"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>`,
    heart: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8Z"/></svg>`,
    folder: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"/></svg>`,
    check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m5 12 4 4L19 6"/></svg>`,
  };
  return icons[name];
}

function isMediaFile(file) {
  return (
    file && (file.type.startsWith("image/") || file.type.startsWith("video/"))
  );
}

function isVideo(item) {
  return item.type && item.type.startsWith("video/");
}

function titleForView() {
  if (state.currentView === "about") return "About App";
  if (state.currentView === "album") return state.currentAlbum;
  if (state.currentView === "tag") return `Tag: ${state.currentTag || ""}`;
  const labels = {
    all: "All Media",
    recent: "Recents",
    image: "Images",
    video: "Videos",
    favorite: "Favorites",
    trash: "Trash",
  };
  return labels[state.currentView] || "Library";
}

function showLoading(message = "Loading…") {
  els.loadingText.textContent = message;
  els.loadingOverlay.classList.add("active");
}

function hideLoading() {
  els.loadingOverlay.classList.remove("active");
}

function showDialog({
  title,
  message,
  confirmText = "OK",
  cancelText = "Cancel",
  destructive = false,
  input = false,
  defaultValue = "",
} = {}) {
  return new Promise((resolve) => {
    els.dialogTitle.textContent = title || "Photos";
    els.dialogMessage.textContent = message || "";
    els.btnConfirm.textContent = confirmText;
    els.btnCancel.textContent = cancelText;
    els.btnConfirm.className = `dialog-btn${destructive ? " destructive" : ""}`;
    els.btnCancel.hidden = confirmText === "OK" && !input && !destructive;
    els.dialogInput.hidden = !input;
    els.dialogInput.value = defaultValue;

    const cleanup = () => {
      els.dialog.classList.remove("active");
      els.btnConfirm.onclick = null;
      els.btnCancel.onclick = null;
      els.dialogInput.onkeydown = null;
    };

    els.btnCancel.onclick = () => {
      cleanup();
      resolve(false);
    };

    els.btnConfirm.onclick = () => {
      const value = input ? els.dialogInput.value.trim() : true;
      cleanup();
      resolve(value);
    };

    els.dialogInput.onkeydown = (event) => {
      if (event.key === "Enter") els.btnConfirm.click();
      if (event.key === "Escape") els.btnCancel.click();
    };

    els.dialog.classList.add("active");
    if (input) {
      requestAnimationFrame(() => {
        els.dialogInput.focus();
        els.dialogInput.select();
      });
    }
  });
}

async function handleError(error, friendlyMessage = "Something went wrong.") {
  console.error(error);

  if (isQuotaError(error)) {
    modal.close();
    const estimate = await getDatabaseEstimate().catch(() => null);
    const detail = estimate?.quota
      ? ` Browser storage is using about ${Math.round((estimate.usage / estimate.quota) * 100)}% of the available quota.`
      : "";

    await showDialog({
      title: "Storage Limit Reached",
      message: `The browser could not save more media. Permanently delete items from Trash or import fewer/lower-resolution files.${detail}`,
      confirmText: "OK",
    });
    return;
  }

  await showDialog({
    title: "Photos Error",
    message: friendlyMessage,
    confirmText: "OK",
  });
}

function revokeRenderUrls() {
  state.renderUrls.forEach((url) => URL.revokeObjectURL(url));
  state.renderUrls.clear();
  if (state.observer) {
    state.observer.disconnect();
    state.observer = null;
  }
}

function getAlbums() {
  const albums = new Set(state.generatedAlbums);
  for (const item of state.media) {
    if (!item.deleted && item.album) albums.add(item.album);
  }
  return [...albums].sort((a, b) => a.localeCompare(b));
}

function getImportAlbum() {
  if (state.currentView === "album" && state.currentAlbum !== ALL_ALBUMS)
    return state.currentAlbum;
  return DEFAULT_ALBUM;
}

function updateImportLabel() {
  els.importAlbumLabel.textContent = `Importing to: ${getImportAlbum()}`;
}

function filterItems() {
  let result = [...state.media];

  if (state.currentView === "trash") {
    result = result.filter((item) => item.deleted);
  } else {
    result = result.filter((item) => !item.deleted);

    if (state.currentView === "recent") {
      result = result.sort((a, b) => b.date - a.date).slice(0, 24);
    } else if (state.currentView === "image") {
      result = result.filter((item) => item.type.startsWith("image/"));
    } else if (state.currentView === "video") {
      result = result.filter((item) => item.type.startsWith("video/"));
    } else if (state.currentView === "favorite") {
      result = result.filter((item) => item.favorite);
    } else if (
      state.currentView === "album" &&
      state.currentAlbum !== ALL_ALBUMS
    ) {
      result = result.filter((item) => item.album === state.currentAlbum);
    }
    else if (state.currentView === "tag" && state.currentTag) {
      const activeTag = state.currentTag.toLowerCase();
      result = result.filter((item) =>
        (item.tags || []).some((tag) => String(tag).toLowerCase() === activeTag),
      );
    }
  }

  const query = state.searchQuery.trim().toLowerCase();
  if (query) {
    result = result.filter((item) => {
      const haystack =
        `${item.name || ""} ${item.type || ""} ${item.album || ""} ${(item.tags || []).join(" ")}`.toLowerCase();
      return haystack.includes(query);
    });
  }

  result.sort((a, b) =>
    state.newestFirst ? b.date - a.date : a.date - b.date,
  );

  return result;
}

function updateActiveNavigation() {
  document
    .querySelectorAll(".nav-item")
    .forEach((item) => item.classList.remove("active"));

  if (state.currentView === "album") {
    const albumBtn = document.querySelector(
      `[data-album="${CSS.escape(state.currentAlbum)}"]`,
    );
    albumBtn?.classList.add("active");
    return;
  }

  if (state.currentView === "tag" && state.currentTag) {
    const tagBtn = [...els.tagNav.querySelectorAll("[data-tag]")].find(
      (button) => button.dataset.tag === state.currentTag,
    );
    tagBtn?.classList.add("active");
    return;
  }

  document
    .querySelector(`[data-view="${CSS.escape(state.currentView)}"]`)
    ?.classList.add("active");
}

function renderAlbums() {
  const albums = getAlbums();
  els.albumNav.innerHTML = "";

  albums.forEach((album) => {
    const btn = document.createElement("button");
    btn.className = "nav-item";
    btn.type = "button";
    btn.dataset.album = album;

    const icon = document.createElement("span");
    icon.className = "nav-icon";
    icon.innerHTML = svg("folder");

    const label = document.createElement("span");
    label.textContent = album;

    const count = document.createElement("span");
    count.className = "nav-count";
    count.textContent = String(
      state.media.filter((item) => !item.deleted && item.album === album).length,
    );

    btn.append(icon, label, count);
    btn.addEventListener("click", () => setAlbum(album));
    els.albumNav.appendChild(btn);
  });
}

function renderTags() {
  const tagCounts = new Map();
  state.media.forEach((item) => {
    if (item.deleted) return;
    (item.tags || []).forEach((rawTag) => {
      const tag = String(rawTag).trim();
      if (!tag) return;
      tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
    });
  });

  els.tagNav.innerHTML = "";
  const tags = [...tagCounts.entries()].sort(([a], [b]) =>
    a.localeCompare(b, undefined, { sensitivity: "base" }),
  );

  if (!tags.length) {
    const empty = document.createElement("p");
    empty.className = "tags-empty";
    empty.textContent = "No tags yet";
    els.tagNav.appendChild(empty);
    return;
  }

  tags.forEach(([tag, count]) => {
    const button = document.createElement("button");
    button.className = "nav-item tag-nav-item";
    button.type = "button";
    button.dataset.tag = tag;

    const icon = document.createElement("span");
    icon.className = "tag-nav-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = "#";

    const label = document.createElement("span");
    label.className = "tag-nav-label";
    label.textContent = tag;

    const total = document.createElement("span");
    total.className = "nav-count";
    total.textContent = String(count);

    button.append(icon, label, total);
    button.addEventListener("click", () => setTag(tag));
    els.tagNav.appendChild(button);
  });
}

function createObserver() {
  state.observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const node = entry.target;
        const item = state.media.find(
          (mediaItem) => mediaItem.id === node.dataset.id,
        );
        if (!item) return;

        let url = state.renderUrls.get(item.id);
        if (!url) {
          url = URL.createObjectURL(item.file);
          state.renderUrls.set(item.id, url);
        }

        node.src = url;
        node.classList.add("loaded");
        state.observer.unobserve(node);
      });
    },
    { root: document.querySelector(".content"), rootMargin: "240px" },
  );
}

function toggleSelection(id, force) {
  if (force === true) state.selectedIds.add(id);
  else if (force === false) state.selectedIds.delete(id);
  else if (state.selectedIds.has(id)) state.selectedIds.delete(id);
  else state.selectedIds.add(id);

  if (state.selectedIds.size === 0 && state.selectionMode) {
    state.selectionMode = false;
  }

  render();
}

function clearSelection() {
  state.selectedIds.clear();
  state.selectionMode = false;
  render();
}

function createCard(item, index) {
  const card = document.createElement("article");
  card.className = `card fade-scale-in${state.selectedIds.has(item.id) ? " selected" : ""}`;
  card.tabIndex = 0;
  card.dataset.id = item.id;

  const mediaShell = document.createElement("div");
  mediaShell.className = "media-shell shimmer";

  const mediaNode = document.createElement(isVideo(item) ? "video" : "img");
  mediaNode.dataset.id = item.id;
  mediaNode.alt = item.name || "Media item";

  if (isVideo(item)) {
    mediaNode.muted = true;
    mediaNode.loop = true;
    mediaNode.playsInline = true;
    mediaNode.preload = "metadata";
    mediaNode.addEventListener("mouseenter", () =>
      mediaNode.play().catch(() => undefined),
    );
    mediaNode.addEventListener("mouseleave", () => {
      mediaNode.pause();
      mediaNode.currentTime = 0;
    });
  } else {
    mediaNode.loading = "lazy";
    mediaNode.decoding = "async";
  }

  mediaShell.appendChild(mediaNode);
  state.observer.observe(mediaNode);

  const select = document.createElement("button");
  select.type = "button";
  select.className = "select-dot";
  select.innerHTML = svg("check");
  select.title = state.selectedIds.has(item.id) ? "Deselect" : "Select";
  select.addEventListener("click", (event) => {
    event.stopPropagation();
    state.selectionMode = true;
    toggleSelection(item.id);
  });

  const favorite = document.createElement("button");
  favorite.type = "button";
  favorite.className = `card-favorite${item.favorite ? " active" : ""}`;
  favorite.innerHTML = svg("heart");
  favorite.title = item.favorite ? "Remove from Favorites" : "Add to Favorites";
  favorite.addEventListener("click", async (event) => {
    event.stopPropagation();
    await toggleFavorite(item);
  });

  const badge = document.createElement("div");
  badge.className = "type-badge";
  badge.textContent = isVideo(item) ? "VIDEO" : "IMAGE";

  const meta = document.createElement("div");
  meta.className = "card-meta";
  const metaTitle = document.createElement("strong");
  metaTitle.textContent = item.name || "Untitled";
  metaTitle.title = item.name || "Untitled";

  const metaAlbum = document.createElement("span");
  metaAlbum.textContent = item.album || DEFAULT_ALBUM;

  meta.append(metaTitle, metaAlbum);
  if (Array.isArray(item.tags) && item.tags.length) {
    const tagPreview = document.createElement("div");
    tagPreview.className = "card-tags";
    item.tags.slice(0, 3).forEach((tag) => {
      const chip = document.createElement("span");
      chip.textContent = tag;
      tagPreview.appendChild(chip);
    });
    if (item.tags.length > 3) {
      const more = document.createElement("span");
      more.className = "card-tags-more";
      more.textContent = `+${item.tags.length - 3}`;
      tagPreview.appendChild(more);
    }
    meta.appendChild(tagPreview);
  }
  card.append(mediaShell, select, favorite, badge, meta);

  const openOrSelect = () => {
    if (state.selectionMode) {
      toggleSelection(item.id);
      return;
    }
    modal.open(state.visibleItems, index, {
      toggleFavorite,
      restore: restoreItem,
      deleteItem: deleteItemFromModal,
      updateTags,
      hasTrashItems: state.media.some((mediaItem) => mediaItem.deleted),
    });
  };

  card.addEventListener("click", openOrSelect);
  card.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openOrSelect();
    }
  });

  return card;
}

function updateBulkBar() {
  const count = state.selectedIds.size;
  els.bulkBar.classList.toggle("active", count > 0);
  els.selectedCount.textContent = `${count} selected`;
  els.selectModeBtn.classList.toggle("active", state.selectionMode);
  els.selectModeBtn.textContent = state.selectionMode
    ? "Cancel Select"
    : "Select";
  els.bulkDeleteBtn.textContent =
    state.currentView === "trash" ? "Delete Permanently" : "Move to Trash";
}

function formatPhotoDay(date) {
  const today = new Date();
  const startOfDay = (value) =>
    new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
  const difference = Math.round(
    (startOfDay(today) - startOfDay(date)) / 86400000,
  );

  if (difference === 0) return "Today";
  if (difference === 1) return "Yesterday";

  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    ...(date.getFullYear() !== today.getFullYear() ? { year: "numeric" } : {}),
  }).format(date);
}

function render() {
  revokeRenderUrls();
  createObserver();
  updateImportLabel();
  renderAlbums();
  renderTags();
  updateActiveNavigation();
  document.body.classList.toggle("selection-mode", state.selectionMode);

  document.querySelectorAll(".mobile-tab").forEach((tab) => {
    const action = tab.dataset.mobileAction;
    const active =
      (action === "library" && state.currentView !== "album" && state.currentView !== "about") ||
      (action === "collections" && (state.currentView === "album" || els.sidebar.classList.contains("open"))) ||
      (action === "search" && document.body.classList.contains("search-active"));
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-pressed", String(active));
  });

  const mobileSelectButton = document.getElementById("mobileSelectBtn");
  if (mobileSelectButton) {
    mobileSelectButton.textContent = state.selectionMode ? "Done" : "Select";
    mobileSelectButton.setAttribute("aria-pressed", String(state.selectionMode));
  }

  els.viewTitle.textContent = titleForView();
  els.sectionHeading.textContent = titleForView();
  const visibleCount = filterItems().length;
  els.itemCount.textContent = `${visibleCount} ${visibleCount === 1 ? "item" : "items"}`;
  els.sortToggle.textContent = state.newestFirst ? "Newest first" : "Oldest first";
  els.grid.style.setProperty("--tile-size", `${els.gridSize.value}px`);

  if (state.currentView === "about") {
    els.libraryToolbar.hidden = true;
    els.galleryView.hidden = true;
    els.aboutView.hidden = false;
    updateBulkBar();
    return;
  }

  els.libraryToolbar.hidden = false;
  els.galleryView.hidden = false;
  els.aboutView.hidden = true;

  const items = filterItems();
  state.visibleItems = items;
  els.grid.innerHTML = "";

  const dayGroups = new Map();
  items.forEach((item, index) => {
    const date = new Date(item.date);
    const dayKey = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
    if (!dayGroups.has(dayKey)) dayGroups.set(dayKey, { date, entries: [] });
    dayGroups.get(dayKey).entries.push({ item, index });
  });

  dayGroups.forEach(({ date, entries }) => {
    const section = document.createElement("section");
    section.className = "photo-day-section";

    const heading = document.createElement("div");
    heading.className = "photo-day-heading";

    const title = document.createElement("h2");
    title.textContent = formatPhotoDay(date);

    const count = document.createElement("span");
    count.textContent = `${entries.length} ${entries.length === 1 ? "item" : "items"}`;

    heading.append(title, count);

    const dayGrid = document.createElement("div");
    dayGrid.className = "photo-day-grid";
    entries.forEach(({ item, index }) => {
      dayGrid.appendChild(createCard(item, index));
    });

    section.append(heading, dayGrid);
    els.grid.appendChild(section);
  });

  els.emptyHint.hidden = items.length > 0;
  updateBulkBar();
}

async function refreshMedia() {
  showLoading("Opening library…");
  try {
    state.media = await getAllMedia();
    render();
  } catch (error) {
    await handleError(error, "The media database could not be opened.");
  } finally {
    hideLoading();
  }
}

function updateItemInState(updated) {
  const index = state.media.findIndex((item) => item.id === updated.id);
  if (index !== -1) state.media[index] = updated;
}

async function toggleFavorite(item) {
  try {
    const updated = await updateMedia(item.id, { favorite: !item.favorite });
    updateItemInState(updated);
    render();
    return updated;
  } catch (error) {
    await handleError(error, "Favorite status could not be updated.");
    return item;
  }
}


async function updateTags(item, tags) {
  try {
    const normalized = [...new Set(
      tags.map((tag) => String(tag).trim().replace(/\s+/g, " ").slice(0, 24))
        .filter(Boolean)
        .map((tag) => tag.toLocaleLowerCase()),
    )].slice(0, 20);
    const updated = await updateMedia(item.id, { tags: normalized });
    updateItemInState(updated);
    state.visibleItems = state.visibleItems.map((entry) =>
      entry.id === updated.id ? updated : entry,
    );
    render();
    return updated;
  } catch (error) {
    await handleError(error, "Tags could not be saved.");
    return item;
  }
}

async function restoreItem(item) {
  try {
    const updated = await updateMedia(item.id, { deleted: false });
    updateItemInState(updated);
    render();
    return updated;
  } catch (error) {
    await handleError(error, "The item could not be restored.");
    return item;
  }
}

async function deleteItemFromModal(item) {
  try {
    if (item.deleted) {
      const confirmed = await showDialog({
        title: "Delete Permanently?",
        message:
          "This media item will be permanently removed from this browser and cannot be restored.",
        confirmText: "Delete",
        destructive: true,
      });
      if (!confirmed) return false;
      await deleteMediaPermanently(item.id);
      state.media = state.media.filter((mediaItem) => mediaItem.id !== item.id);
      render();
      return true;
    }

    const updated = await updateMedia(item.id, { deleted: true });
    updateItemInState(updated);
    render();
    return true;
  } catch (error) {
    await handleError(error, "The item could not be deleted.");
    return false;
  }
}

async function handleFiles(fileList) {
  const files = [...fileList].filter(isMediaFile);

  if (files.length === 0) {
    await showDialog({
      title: "No Supported Media",
      message: "Drop or choose image and video files only.",
      confirmText: "OK",
    });
    return;
  }

  const album = getImportAlbum();
  showLoading(`Importing 0 of ${files.length}…`);

  try {
    for (let i = 0; i < files.length; i += 1) {
      els.loadingText.textContent = `Importing ${i + 1} of ${files.length}…`;
      await addMedia(files[i], { album });
    }
    state.generatedAlbums.add(album);
    state.media = await getAllMedia();
    render();
  } catch (error) {
    await handleError(error, "Some media could not be imported.");
    state.media = await getAllMedia().catch(() => state.media);
    render();
  } finally {
    hideLoading();
    els.fileInput.value = "";
  }
}

function setView(view) {
  state.currentView = view;
  state.currentTag = null;
  if (view !== "album") state.currentAlbum = ALL_ALBUMS;
  state.selectedIds.clear();
  state.selectionMode = false;
  closeMobileMenu();
  render();
}

function setTag(tag) {
  state.currentView = "tag";
  state.currentTag = tag;
  state.currentAlbum = ALL_ALBUMS;
  state.selectedIds.clear();
  state.selectionMode = false;
  closeMobileMenu();
  render();
}

function setAlbum(album) {
  state.currentView = "album";
  state.currentAlbum = album;
  state.currentTag = null;
  state.generatedAlbums.add(album);
  state.selectedIds.clear();
  state.selectionMode = false;
  closeMobileMenu();
  render();
}

async function addAlbum() {
  const albumName = await showDialog({
    title: "New Album",
    message:
      "Enter a name for this album. New imports will be placed here while the album is selected.",
    confirmText: "Create",
    input: true,
    defaultValue: "New Album",
  });

  if (!albumName) return;
  state.generatedAlbums.add(albumName);
  setAlbum(albumName);
}

async function bulkDelete() {
  const ids = [...state.selectedIds];
  if (ids.length === 0) return;

  try {
    if (state.currentView === "trash") {
      const confirmed = await showDialog({
        title: "Delete Selected Permanently?",
        message: `${ids.length} item${ids.length === 1 ? "" : "s"} will be permanently deleted from this browser.`,
        confirmText: "Delete",
        destructive: true,
      });
      if (!confirmed) return;
      await bulkDeletePermanently(ids);
      state.media = state.media.filter((item) => !ids.includes(item.id));
    } else {
      await bulkUpdateMedia(ids, { deleted: true });
      state.media = state.media.map((item) =>
        ids.includes(item.id) ? { ...item, deleted: true } : item,
      );
    }

    clearSelection();
  } catch (error) {
    await handleError(error, "The selected items could not be deleted.");
  }
}

async function bulkDownload() {
  const selectedItems = state.media.filter((item) => state.selectedIds.has(item.id));
  if (selectedItems.length === 0) return;

  let downloaded = 0;
  selectedItems.forEach((item) => {
    if (!item.file) return;
    const url = URL.createObjectURL(item.file);
    const link = document.createElement("a");
    link.href = url;
    link.download = item.name || `media-${item.date || Date.now()}`;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10000);
    downloaded += 1;
  });

  if (downloaded === 0) {
    await showDialog({
      title: "Download Unavailable",
      message: "The selected media files could not be downloaded.",
      confirmText: "OK",
    });
    return;
  }

  clearSelection();
}

async function bulkFavorite() {
  const ids = [...state.selectedIds];
  if (ids.length === 0) return;

  try {
    await bulkUpdateMedia(ids, { favorite: true });
    state.media = state.media.map((item) =>
      ids.includes(item.id) ? { ...item, favorite: true } : item,
    );
    clearSelection();
  } catch (error) {
    await handleError(error, "The selected items could not be favorited.");
  }
}

async function bulkMoveToAlbum() {
  const ids = [...state.selectedIds];
  if (ids.length === 0) return;

  const albumName = await showDialog({
    title: "Move to Album",
    message: "Enter an album name for the selected items.",
    confirmText: "Move",
    input: true,
    defaultValue:
      state.currentAlbum !== ALL_ALBUMS ? state.currentAlbum : DEFAULT_ALBUM,
  });

  if (!albumName) return;

  try {
    await bulkUpdateMedia(ids, { album: albumName });
    state.generatedAlbums.add(albumName);
    state.media = state.media.map((item) =>
      ids.includes(item.id) ? { ...item, album: albumName } : item,
    );
    clearSelection();
  } catch (error) {
    await handleError(error, "The selected items could not be moved.");
  }
}

function toggleMobileMenu() {
  els.sidebar.classList.toggle("open");
  els.overlay.classList.toggle("active");
  document.body.classList.toggle("collections-open", els.sidebar.classList.contains("open"));
}

function closeMobileMenu() {
  els.sidebar.classList.remove("open");
  els.overlay.classList.remove("active");
  document.body.classList.remove("collections-open");
}


const SETTINGS_KEY = "abdugallery.preferences.v1";
const DEFAULT_SETTINGS = { appearance: "system", gridSize: 184, newestFirst: true };

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
    state.appearance = ["system", "light", "dark"].includes(saved.appearance)
      ? saved.appearance
      : DEFAULT_SETTINGS.appearance;
    state.newestFirst = typeof saved.newestFirst === "boolean"
      ? saved.newestFirst
      : DEFAULT_SETTINGS.newestFirst;
    const gridSize = Number(saved.gridSize);
    els.gridSize.value = String(
      Number.isFinite(gridSize) && gridSize >= 128 && gridSize <= 260
        ? gridSize
        : DEFAULT_SETTINGS.gridSize,
    );
  } catch {
    state.appearance = DEFAULT_SETTINGS.appearance;
    state.newestFirst = DEFAULT_SETTINGS.newestFirst;
    els.gridSize.value = String(DEFAULT_SETTINGS.gridSize);
  }
  applyAppearance();
}

function saveSettings() {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({
      appearance: state.appearance,
      gridSize: Number(els.gridSize.value),
      newestFirst: state.newestFirst,
    }));
  } catch (error) {
    console.warn("Could not save preferences:", error);
  }
}

function applyAppearance() {
  if (state.appearance === "system") {
    document.documentElement.removeAttribute("data-theme");
  } else {
    document.documentElement.dataset.theme = state.appearance;
  }
}

function openSettings() {
  els.appearanceSelect.value = state.appearance;
  els.settingsGridSize.value = els.gridSize.value;
  els.settingsSort.value = state.newestFirst ? "newest" : "oldest";
  els.settingsSheet.classList.add("active");
  els.settingsSheet.setAttribute("aria-hidden", "false");
  document.body.classList.add("settings-open");
  els.settingsCloseBtn.focus();
}

function closeSettings() {
  els.settingsSheet.classList.remove("active");
  els.settingsSheet.setAttribute("aria-hidden", "true");
  document.body.classList.remove("settings-open");
  els.settingsBtn?.focus();
}

function resetSettings() {
  state.appearance = DEFAULT_SETTINGS.appearance;
  state.newestFirst = DEFAULT_SETTINGS.newestFirst;
  els.gridSize.value = String(DEFAULT_SETTINGS.gridSize);
  applyAppearance();
  saveSettings();
  render();
  openSettings();
}

function bindEvents() {
  document.querySelectorAll("[data-view]").forEach((btn) => {
    btn.addEventListener("click", () => setView(btn.dataset.view));
  });

  els.burgerMenu.addEventListener("click", toggleMobileMenu);
  els.overlay.addEventListener("click", closeMobileMenu);
  els.addAlbumBtn.addEventListener("click", addAlbum);
  els.settingsBtn.addEventListener("click", openSettings);
  els.settingsCloseBtn.addEventListener("click", closeSettings);
  els.settingsBackdrop.addEventListener("click", closeSettings);
  els.appearanceSelect.addEventListener("change", () => {
    state.appearance = els.appearanceSelect.value;
    applyAppearance();
    saveSettings();
  });
  els.settingsGridSize.addEventListener("input", () => {
    els.gridSize.value = els.settingsGridSize.value;
    els.grid.style.setProperty("--tile-size", `${els.gridSize.value}px`);
    saveSettings();
  });
  els.settingsSort.addEventListener("change", () => {
    state.newestFirst = els.settingsSort.value === "newest";
    saveSettings();
    render();
  });
  els.resetSettingsBtn.addEventListener("click", resetSettings);

  document.querySelectorAll("[data-mobile-action]").forEach((button) => {
    button.addEventListener("click", () => {
      const action = button.dataset.mobileAction;
      if (action === "library") {
        setView("all");
      } else if (action === "collections") {
        toggleMobileMenu();
        button.classList.toggle("active", els.sidebar.classList.contains("open"));
      } else if (action === "search") {
        const isOpen = document.body.classList.toggle("search-active");
        button.setAttribute("aria-pressed", String(isOpen));
        button.classList.toggle("active", isOpen);
        if (isOpen) els.searchInput.focus();
        else els.searchInput.blur();
      }
    });
  });

  document.getElementById("mobileAddMediaBtn").addEventListener("click", () => {
    els.fileInput.click();
  });
  document.getElementById("mobileSelectBtn").addEventListener("click", () => {
    els.selectModeBtn.click();
  });

  document
    .getElementById("addMediaBtn")
    .addEventListener("click", () => els.fileInput.click());
  els.fileInput.addEventListener("change", (event) =>
    handleFiles(event.target.files),
  );

  els.searchInput.addEventListener("input", (event) => {
    state.searchQuery = event.target.value;
    render();
  });

  els.gridSize.addEventListener("input", () => {
    els.grid.style.setProperty("--tile-size", `${els.gridSize.value}px`);
    saveSettings();
  });

  els.sortToggle.addEventListener("click", () => {
    state.newestFirst = !state.newestFirst;
    saveSettings();
    render();
  });

  els.selectModeBtn.addEventListener("click", () => {
    state.selectionMode = !state.selectionMode;
    if (!state.selectionMode) state.selectedIds.clear();
    render();
  });

  els.bulkDeleteBtn.addEventListener("click", bulkDelete);
  els.bulkDownloadBtn.addEventListener("click", bulkDownload);
  els.bulkFavoriteBtn.addEventListener("click", bulkFavorite);
  els.bulkMoveBtn.addEventListener("click", bulkMoveToAlbum);
  els.clearSelectionBtn.addEventListener("click", clearSelection);

  let dragCounter = 0;
  let externalFileDrag = false;

  const hasExternalFiles = (dataTransfer) => {
    if (!dataTransfer) return false;
    // Internal gallery drags carry our custom MIME marker. File drags from
    // the desktop/browser have Files in their transfer types instead.
    return (
      !Array.from(dataTransfer.types || []).includes("application/x-abdugallery-media") &&
      Array.from(dataTransfer.types || []).includes("Files")
    );
  };

  window.addEventListener("dragstart", (event) => {
    const card = event.target.closest?.(".card[data-id]");
    if (!card || !event.dataTransfer) return;

    event.dataTransfer.setData("application/x-abdugallery-media", card.dataset.id);
    event.dataTransfer.effectAllowed = "none";
  });

  window.addEventListener("dragenter", (event) => {
    if (!hasExternalFiles(event.dataTransfer)) return;
    event.preventDefault();
    externalFileDrag = true;
    dragCounter += 1;
    els.dragOverlay.classList.add("active");
  });

  window.addEventListener("dragleave", (event) => {
    if (!externalFileDrag) return;
    event.preventDefault();
    dragCounter -= 1;
    if (dragCounter <= 0) {
      dragCounter = 0;
      externalFileDrag = false;
      els.dragOverlay.classList.remove("active");
    }
  });

  window.addEventListener("dragover", (event) => {
    if (!hasExternalFiles(event.dataTransfer)) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
  });

  window.addEventListener("drop", (event) => {
    const dataTransfer = event.dataTransfer;
    dragCounter = 0;
    externalFileDrag = false;
    els.dragOverlay.classList.remove("active");

    if (!hasExternalFiles(dataTransfer)) return;
    event.preventDefault();
    if (dataTransfer.files?.length > 0) handleFiles(dataTransfer.files);
  });

  window.addEventListener("keydown", (event) => {
    const isTyping = ["INPUT", "TEXTAREA"].includes(
      document.activeElement?.tagName,
    );
    if (isTyping && event.key !== "Escape") return;

    if (event.key === "Escape") {
      if (els.settingsSheet.classList.contains("active")) closeSettings();
      else if (modal.isOpen()) modal.close();
      else if (state.selectedIds.size) clearSelection();
      else closeMobileMenu();
    }

    if (event.key === "Delete" || event.key === "Backspace") {
      if (modal.isOpen()) modal.deleteCurrent();
      else if (state.selectedIds.size) bulkDelete();
    }

    if (modal.isOpen() && event.key === "ArrowLeft") modal.previous();
    if (modal.isOpen() && event.key === "ArrowRight") modal.next();
  });

  window.addEventListener("beforeunload", revokeRenderUrls);
}

loadSettings();
bindEvents();
refreshMedia();

/* Created by Abdughafur by ❤*/