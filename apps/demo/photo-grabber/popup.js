const statusEl = document.getElementById("status");
const folderNameEl = document.getElementById("folderName");
const filePrefixEl = document.getElementById("filePrefix");
const downloadButton = document.getElementById("downloadButton");
const imageListEl = document.getElementById("imageList");
const selectAllButton = document.getElementById("selectAllButton");
const selectNoneButton = document.getElementById("selectNoneButton");
const CONTENT_SCRIPT_VERSION = "1.0.24";
const PREVIEW_MESSAGE = `PG_PREVIEW_${CONTENT_SCRIPT_VERSION}`;
const COLLECT_MESSAGE = `PG_COLLECT_IMAGES_${CONTENT_SCRIPT_VERSION}`;

let currentTabId = null;
let detectedImages = [];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const setStatus = (message, className = "") => {
  statusEl.textContent = message;
  statusEl.className = className;
};

const sendToTab = (tabId, message) => new Promise((resolve, reject) => {
  chrome.tabs.sendMessage(tabId, message, (response) => {
    const error = chrome.runtime.lastError;
    if (error) reject(new Error(error.message));
    else resolve(response);
  });
});

const sendToBackground = (message) => new Promise((resolve, reject) => {
  chrome.runtime.sendMessage(message, (response) => {
    const error = chrome.runtime.lastError;
    if (error) reject(new Error(error.message));
    else resolve(response);
  });
});

const ensureContentScript = async (tabId) => {
  await chrome.scripting.executeScript({
    target: { tabId },
    files: ["content.js"]
  });

  try {
    const response = await sendToTab(tabId, { type: PREVIEW_MESSAGE });
    if (response?.version === CONTENT_SCRIPT_VERSION) return;
    throw new Error("content script version mismatch");
  } catch (_) {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ["content.js"]
    });
  }
};

const waitForTabComplete = async (tabId) => {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const tab = await chrome.tabs.get(tabId);
    if (tab.status === "complete") return;
    await sleep(250);
  }
};

const collectImagesWithRetry = async (tabId) => {
  let best = null;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    setStatus(attempt === 1 ? "正在掃描檔案清單..." : `正在重新確認目前頁面... (${attempt}/3)`);
    const collected = await sendToTab(tabId, { type: COLLECT_MESSAGE });
    if (!collected?.ok) throw new Error(collected?.error || "掃描頁面失敗。");
    if (!best || (collected.images || []).length >= (best.images || []).length) best = collected;
    if ((collected.images || []).length) return collected;
    await sleep(900);
  }
  return best;
};

const shortUrl = (url) => {
  try {
    const parsed = new URL(url);
    return parsed.pathname.split("/").filter(Boolean).slice(-2).join("/");
  } catch (_) {
    return url;
  }
};

const stripImageExtension = (value) => {
  return (value || "").replace(/\.(?:jpe?g|png|gif|webp|bmp|svg|pdf|docx?|pptx?)$/i, "");
};

const filenamePreview = (image, index) => {
  const nameInput = imageListEl.querySelector(`input[data-name-index="${index}"]`);
  const prefix = filePrefixEl.value.trim() || "photo";
  const baseName = stripImageExtension(nameInput?.value.trim() || image.name || `${prefix}_${String(index + 1).padStart(3, "0")}`);
  return `${String(index + 1).padStart(3, "0")}_${baseName}${image.extension || ".jpg"}`;
};

const selectedImages = () => {
  const checked = [...imageListEl.querySelectorAll("input[type='checkbox']:checked")]
    .map((input) => Number(input.dataset.index));
  return checked.map((index) => {
    const image = detectedImages[index];
    const nameInput = imageListEl.querySelector(`input[data-name-index="${index}"]`);
    if (!image) return null;
    return {
      ...image,
      name: stripImageExtension(nameInput?.value.trim() || image.name || "")
    };
  }).filter(Boolean);
};

const updateSelectedStatus = () => {
  const selectedCount = selectedImages().length;
  imageListEl.querySelectorAll("[data-filename-index]").forEach((node) => {
    const index = Number(node.dataset.filenameIndex);
    const image = detectedImages[index];
    if (image) node.textContent = filenamePreview(image, index);
  });
  setStatus(`偵測到 ${detectedImages.length} 個檔案，已勾選 ${selectedCount} 個。`, selectedCount ? "ok" : "error");
  downloadButton.disabled = selectedCount === 0;
};

const renderImageList = (images) => {
  imageListEl.textContent = "";

  if (!images.length) {
    const empty = document.createElement("p");
    empty.className = "empty-list";
    empty.textContent = "沒有找到可下載的照片或附件。";
    imageListEl.append(empty);
    selectAllButton.disabled = true;
    selectNoneButton.disabled = true;
    downloadButton.disabled = true;
    return;
  }

  images.forEach((image, index) => {
    const item = document.createElement("label");
    item.className = "image-item";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = true;
    checkbox.dataset.index = String(index);
    checkbox.addEventListener("change", updateSelectedStatus);

    let thumbnail = null;
    if (image.kind === "document-link") {
      thumbnail = Object.assign(document.createElement("div"), {
        className: "image-placeholder document-placeholder",
        textContent: (image.extension || "FILE").replace(".", "").toUpperCase(),
        title: image.url || "附件"
      });
    } else {
      thumbnail = document.createElement("img");
      thumbnail.src = image.dataUrl || image.url;
      thumbnail.alt = image.name || `檔案 ${index + 1}`;
      thumbnail.addEventListener("error", () => {
        const placeholder = Object.assign(document.createElement("div"), {
          className: "image-placeholder",
          textContent: "無預覽",
          title: image.fetchError || image.url || "檔案無法預覽"
        });
        thumbnail.replaceWith(placeholder);
      }, { once: true });
    }

    const meta = document.createElement("div");
    meta.className = "image-meta";

    const nameLabel = document.createElement("span");
    nameLabel.className = "image-name-label";
    nameLabel.textContent = "名稱";

    const name = document.createElement("input");
    name.className = "image-name";
    name.type = "text";
    name.value = image.name || "";
    name.placeholder = `檔案 ${index + 1}`;
    name.dataset.nameIndex = String(index);
    name.title = "下載前可修改這張照片的檔名名稱";
    name.addEventListener("click", (event) => {
      event.stopPropagation();
    });
    name.addEventListener("input", updateSelectedStatus);

    const filename = document.createElement("div");
    filename.className = "image-filename";
    filename.dataset.filenameIndex = String(index);
    filename.textContent = filenamePreview(image, index);

    const url = document.createElement("div");
    url.className = "image-url";
    url.textContent = image.fetchError ? `預覽失敗，下載改用原圖網址：${shortUrl(image.url)}` : shortUrl(image.url);
    url.title = image.fetchError ? `${image.fetchError}\n${image.url}` : image.url;

    meta.append(nameLabel, name, filename, url);
    item.append(checkbox, thumbnail, meta);
    imageListEl.append(item);
  });

  selectAllButton.disabled = false;
  selectNoneButton.disabled = false;
  updateSelectedStatus();
};

selectAllButton.addEventListener("click", () => {
  imageListEl.querySelectorAll("input[type='checkbox']").forEach((input) => {
    input.checked = true;
  });
  updateSelectedStatus();
});

selectNoneButton.addEventListener("click", () => {
  imageListEl.querySelectorAll("input[type='checkbox']").forEach((input) => {
    input.checked = false;
  });
  updateSelectedStatus();
});

filePrefixEl.addEventListener("input", updateSelectedStatus);

const loadCurrentTab = async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) throw new Error("找不到目前分頁。");
  
  currentTabId = tab.id;
  detectedImages = [];
  imageListEl.textContent = "";
  folderNameEl.value = "";
  await waitForTabComplete(tab.id);
  await sleep(400);
  await ensureContentScript(tab.id);
  const preview = await sendToTab(tab.id, { type: PREVIEW_MESSAGE });
  if (!preview?.ok) throw new Error(preview?.error || "無法讀取頁面。");

  const stored = await chrome.storage.local.get(["filePrefix"]);
  folderNameEl.value = preview.pageName || "活動照片";
  filePrefixEl.value = stored.filePrefix || "photo";
  const collected = await collectImagesWithRetry(tab.id);
  detectedImages = collected.images || [];
  const firstImageName = detectedImages.find((image) => /[\u4e00-\u9fff]/.test(image.name || ""))?.name;
  folderNameEl.value = firstImageName || collected.pageName || preview.pageName || "活動照片";
  renderImageList(detectedImages);
};

downloadButton.addEventListener("click", async () => {
  if (!currentTabId) return;

  const folderName = folderNameEl.value.trim() || "活動照片";
  const filePrefix = filePrefixEl.value.trim() || "photo";
  await chrome.storage.local.set({ filePrefix });

  const images = selectedImages();
  if (!images.length) {
    setStatus("請至少勾選一張照片。", "error");
    return;
  }

  downloadButton.disabled = true;
    setStatus(`開始下載 ${images.length} 個已勾選檔案...`);

  try {
    const result = await sendToBackground({
      type: "PG_DOWNLOAD_IMAGES",
      folderName,
      filePrefix,
      images
    });

    if (!result?.ok) throw new Error(result?.error || "下載失敗。");
    setStatus(`完成：${result.success} 個成功，${result.failed} 個失敗。`, result.failed ? "error" : "ok");
  } catch (error) {
    setStatus(error.message || String(error), "error");
  } finally {
    downloadButton.disabled = selectedImages().length === 0;
  }
});

loadCurrentTab().catch((error) => {
  setStatus(error.message || String(error), "error");
});
