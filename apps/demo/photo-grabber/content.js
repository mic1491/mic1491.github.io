(() => {
  const CONTENT_SCRIPT_VERSION = "1.0.24";
  const PREVIEW_MESSAGE = `PG_PREVIEW_${CONTENT_SCRIPT_VERSION}`;
  const COLLECT_MESSAGE = `PG_COLLECT_IMAGES_${CONTENT_SCRIPT_VERSION}`;
  const MIN_IMAGE_AREA = 10000;
  const MIN_IMAGE_SIDE = 70;
  const MAX_NAME_LENGTH = 80;
  const SUPPORTED_FILE_EXTENSION_PATTERN = /\.(?:jpe?g|png|gif|webp|bmp|svg|pdf|docx?|pptx?)(?:[?#].*)?$/i;
  const DOCUMENT_EXTENSION_PATTERN = /\.(?:pdf|docx?|pptx?)(?:[?#].*)?$/i;
  const EXCLUDED_SCOPE_SELECTOR = [
    "header",
    "nav",
    "footer",
    "aside",
    "[role='navigation']",
    ".navbar",
    ".nav",
    ".sidebar",
    ".side",
    ".menu",
    ".breadcrumb",
    ".pagination",
    ".logo",
    ".header",
    ".footer"
  ].join(",");
  const CONTENT_SCOPE_SELECTOR = [
    "main",
    "article",
    "[role='main']",
    ".content",
    ".main-content",
    ".page-content",
    ".article",
    ".article-content",
    ".news-content",
    ".news_content",
    ".post-content",
    ".box-body",
    ".card-body",
    ".panel-body",
    ".container"
  ].join(",");

  const cleanText = (value) => (value || "").replace(/\s+/g, " ").trim();
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const trimContentName = (value) => {
    return cleanText(value)
      .replace(/^(?:中文)?名稱\s*[:：]?\s*/g, "")
      .split(/參賽學生|指導老師|名\s*次|圖片\s*[:：]|照片\s*[:：]|檔案\s*[:：]|類型|大小|狀態|排序|分類|權限|更多|儲存|取消|隱藏|顯示|啟用|停用|上架|下架|公開|不公開/)[0]
      .trim();
  };

  const safeFilenamePart = (value, fallback) => {
    const cleaned = trimContentName(value)
      .replace(/[\\/:*?"<>|]+/g, "_")
      .replace(/\.+$/g, "")
      .slice(0, MAX_NAME_LENGTH)
      .trim();
    return cleaned || fallback;
  };

  const looksLikeContentName = (value) => {
    const text = trimContentName(value);
    if (!text || text.length > MAX_NAME_LENGTH) return false;
    if (/https?:\/\//i.test(text) || /[\\/]upload[\\/]/i.test(text)) return false;
    if (/^\d{6,}(?:[-_]\d+)?(?:\.[a-z0-9]{2,5})?$/i.test(text)) return false;
    if (/^(?:img|image|photo|pic|dsc|pict|scan)?[-_]?\d{4,}(?:[-_]\d+)?(?:\.[a-z0-9]{2,5})?$/i.test(text)) return false;
    if (SUPPORTED_FILE_EXTENSION_PATTERN.test(text) && !/[\u4e00-\u9fff]/.test(text)) return false;
    if (/隱藏|顯示|啟用|停用|上架|下架|公開|不公開/.test(text)) return false;
    if (/^(類型|檔案類型|附件類型|圖片類型|大小|檔案大小|附件大小|圖片大小)$/.test(text)) return false;
    if (/請選擇|排序|狀態|分類|權限|更多|儲存|取消/.test(text)) return false;
    return true;
  };

  const looksLikeChineseContentName = (value) => {
    const text = trimContentName(value);
    return /[\u4e00-\u9fff]/.test(text) && looksLikeContentName(text);
  };

  const pickChineseName = (...values) => {
    const candidates = values.map(trimContentName).filter(looksLikeContentName);
    return candidates.find((value) => /[\u4e00-\u9fff]/.test(value)) || candidates[0] || "";
  };

  const pickStrictChineseName = (...values) => {
    return values.map(trimContentName).find(looksLikeChineseContentName) || "";
  };

  const valueOf = (node) => {
    if (!node) return "";
    if ("value" in node && cleanText(node.value)) return cleanText(node.value);
    return cleanText(node.textContent);
  };

  const isSameSiteImage = (rawUrl) => {
    try {
      return normalizeImageUrl(rawUrl).hostname === location.hostname;
    } catch (_) {
      return false;
    }
  };

  const normalizeImageUrl = (rawUrl) => {
    const value = (rawUrl || "").trim();
    if (/^uploads\//i.test(value)) return new URL(`/${value}`, location.origin);
    if (/^\/uploads\//i.test(value)) return new URL(value, location.origin);
    return new URL(value, location.href);
  };

  const freshImageUrl = (rawUrl) => {
    const url = normalizeImageUrl(rawUrl);
    url.searchParams.set("_fresh", String(Date.now()));
    return url.href;
  };

  const isExcludedByUrl = (rawUrl) => /icon|logo|captcha|avatar|spinner|loading|blank|placeholder|qrc|qr-code|symbol|next[_-]?prev|prev|next|button|banner/i.test(rawUrl);

  const backgroundUrlFromElement = (el) => {
    if (!el) return "";
    const inlineStyle = el.getAttribute("style") || "";
    const styleBackground = inlineStyle.includes("background-image")
      ? inlineStyle
      : getComputedStyle(el).backgroundImage || "";
    const match = styleBackground.match(/url\(["']?([^"')]+)["']?\)/);
    return match?.[1] || "";
  };

  const isVisibleContentImage = (el) => {
    if (!el || el.closest(EXCLUDED_SCOPE_SELECTOR)) return false;

    const rect = el.getBoundingClientRect();
    if (rect.width < MIN_IMAGE_SIDE || rect.height < MIN_IMAGE_SIDE) return false;
    if (rect.width * rect.height < MIN_IMAGE_AREA) return false;

    const style = getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) return false;
    return true;
  };

  const findBestContentScope = () => {
    const candidates = [document.body, ...document.querySelectorAll(CONTENT_SCOPE_SELECTOR)]
      .filter(Boolean)
      .filter((scope) => !scope.closest?.(EXCLUDED_SCOPE_SELECTOR));

    let best = document.body;
    let bestScore = -1;

    candidates.forEach((scope) => {
      const imageCount = Array.from(scope.querySelectorAll("img"))
        .filter((img) => {
          const rawUrl = img.currentSrc || img.src || img.getAttribute("src");
          return rawUrl && isSameSiteImage(rawUrl) && !isExcludedByUrl(rawUrl) && isVisibleContentImage(img);
        }).length;
      const text = cleanText(scope.textContent);
      const labelScore = /中文名稱|標題|主旨|照片|圖片/.test(text) ? 4 : 0;
      const formScore = scope.querySelector('input:not([type="hidden"]), textarea') ? 2 : 0;
      const bodyPenalty = scope === document.body ? 1 : 0;
      const score = imageCount * 10 + labelScore + formScore - bodyPenalty;

      if (imageCount > 0 && score > bestScore) {
        best = scope;
        bestScore = score;
      }
    });

    return best;
  };

  const getPageNameCandidates = () => {
    const candidates = [];

    document.querySelectorAll("label").forEach((label) => {
      const text = cleanText(label.textContent);
      if (!/^(中文)?名稱[:：]?$|^標題[:：]?$|^主旨[:：]?$/.test(text)) return;

      let target = null;
      const htmlFor = label.getAttribute("for");
      if (htmlFor) target = document.getElementById(htmlFor);
      if (!target) {
        const parent = label.closest("tr, .form-group, .row, div") || label.parentElement;
        if (parent) target = parent.querySelector('input:not([type="hidden"]), textarea');
      }
      candidates.push(valueOf(target));
    });

    document.querySelectorAll("tr, .form-group, .row").forEach((row) => {
      const text = cleanText(row.textContent);
      if (!/(^|\s)(中文)?名稱[:：]?|標題[:：]?|主旨[:：]?/.test(text)) return;
      if (/隱藏|顯示|啟用|停用|上架|下架|公開|不公開/.test(text)) return;

      const input = row.querySelector('input:not([type="hidden"]), textarea');
      if (input) candidates.push(valueOf(input));
    });

    document.querySelectorAll('input:not([type="hidden"]), textarea').forEach((field) => {
      const key = [
        field.getAttribute("name"),
        field.getAttribute("id"),
        field.getAttribute("placeholder"),
        field.getAttribute("aria-label")
      ].filter(Boolean).join(" ");
      if (/name|title|subject|名稱|標題|主旨/i.test(key)) candidates.push(valueOf(field));
    });

    candidates.push(
      cleanText(document.querySelector("h1, h2, h3")?.textContent),
      cleanText(document.querySelector('meta[property="og:title"]')?.content),
      cleanText(document.title)
    );
    return candidates;
  };

  const isNameLabel = (text) => /^(中文)?名稱[:：]?$|^圖片名稱[:：]?$|^照片名稱[:：]?$|^檔案名稱[:：]?$/.test(cleanText(text));

  const fieldKeyLooksLikeName = (field) => {
    const key = [
      field.getAttribute("name"),
      field.getAttribute("id"),
      field.getAttribute("placeholder"),
      field.getAttribute("aria-label"),
      field.getAttribute("title")
    ].filter(Boolean).join(" ");
    return /name|title|caption|subject|名稱|標題|說明/i.test(key);
  };

  const getTableHeaderNameValue = (el) => {
    const cell = el.closest("td, th");
    const row = el.closest("tr");
    const table = el.closest("table");
    if (!cell || !row || !table) return "";

    const cells = Array.from(row.children);
    const index = cells.indexOf(cell);
    if (index < 0) return "";

    const headerRows = Array.from(table.querySelectorAll("thead tr, tr")).slice(0, 5);
    for (const headerRow of headerRows) {
      if (headerRow === row) break;
      const headers = Array.from(headerRow.children);
      const headerText = cleanText(headers[index]?.textContent);
      if (!isNameLabel(headerText)) continue;

      const value = valueOf(cells[index].querySelector('input:not([type="hidden"]), textarea, select')) || valueOf(cells[index]);
      if (looksLikeContentName(value)) return value;
    }

    return "";
  };

  const getLabeledNameValue = (scope) => {
    if (!scope) return "";

    const labels = Array.from(scope.querySelectorAll("label, th, td, dt, div, span"))
      .filter((node) => isNameLabel(node.textContent));

    for (const label of labels) {
      const htmlFor = label.getAttribute("for");
      if (htmlFor) {
        const value = valueOf(document.getElementById(htmlFor));
        if (looksLikeContentName(value)) return value;
      }

      const row = label.closest("tr");
      if (row) {
        const cells = Array.from(row.children);
        const index = cells.findIndex((cell) => cell === label || cell.contains(label));
        if (index >= 0) {
          for (const cell of cells.slice(index + 1)) {
            const value = valueOf(cell.querySelector('input:not([type="hidden"]), textarea, select')) || valueOf(cell);
            if (looksLikeContentName(value)) return value;
          }
        }
      }

      const group = label.closest(".form-group, .row, .form-row, .control-group, li, div") || label.parentElement;
      if (group) {
        const field = Array.from(group.querySelectorAll('input:not([type="hidden"]), textarea, select'))
          .find((candidate) => looksLikeChineseContentName(valueOf(candidate)))
          || group.querySelector('input:not([type="hidden"]), textarea, select');
        const value = valueOf(field);
        if (looksLikeContentName(value)) return value;

        let sibling = label.nextElementSibling;
        while (sibling) {
          const siblingValue = valueOf(sibling.querySelector?.('input:not([type="hidden"]), textarea, select')) || valueOf(sibling);
          if (looksLikeContentName(siblingValue)) return siblingValue;
          sibling = sibling.nextElementSibling;
        }
      }
    }

    const namedField = Array.from(scope.querySelectorAll('input:not([type="hidden"]), textarea, select'))
      .find((field) => fieldKeyLooksLikeName(field) && looksLikeContentName(valueOf(field)));
    return valueOf(namedField);
  };

  const rectCenter = (rect) => ({
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2
  });

  const addNameRecord = (records, value, el, source) => {
    const name = safeFilenamePart(value, "");
    if (!name || !looksLikeChineseContentName(name) || !el) return;

    const rect = el.getBoundingClientRect();
    let anchorRect = rect;
    if (!anchorRect.width && !anchorRect.height) {
      const group = el.closest?.("tr, .form-group, .form-row, .row, .control-group, li, div");
      anchorRect = group?.getBoundingClientRect?.() || rect;
    }
    if (!anchorRect.width && !anchorRect.height) return;

    records.push({ name, el, rect: anchorRect, source });
  };

  const extractNameFromText = (text) => {
    const cleaned = cleanText(text);
    const match = cleaned.match(/(?:中文)?名稱\s*[:：]?\s*([\u4e00-\u9fff][^參賽學生指導老師名次狀態排序分類權限更多儲存取消隱藏顯示啟用停用上架下架公開不公開]{0,60})/);
    return safeFilenamePart(match?.[1] || "", "");
  };

  const collectNameRecords = (scope) => {
    const records = [];

    scope.querySelectorAll("table").forEach((table) => {
      const rows = Array.from(table.querySelectorAll("tr"));
      let headerIndexes = [];

      for (const row of rows.slice(0, 5)) {
        const cells = Array.from(row.children);
        const matches = cells
          .map((cell, index) => ({ cell, index, text: cleanText(cell.textContent) }))
          .filter((item) => isNameLabel(item.text));
        if (matches.length) {
          headerIndexes = matches.map((item) => item.index);
          continue;
        }

        if (!headerIndexes.length) continue;
        headerIndexes.forEach((index) => {
          const cell = cells[index];
          const value = valueOf(cell?.querySelector('input:not([type="hidden"]), textarea, select')) || valueOf(cell);
          addNameRecord(records, value, cell, "table-column");
        });
      }

      if (headerIndexes.length) {
        rows.slice(1).forEach((row) => {
          const cells = Array.from(row.children);
          headerIndexes.forEach((index) => {
            const cell = cells[index];
            const value = valueOf(cell?.querySelector('input:not([type="hidden"]), textarea, select')) || valueOf(cell);
            addNameRecord(records, value, cell, "table-column");
          });
        });
      }
    });

    scope.querySelectorAll("label").forEach((label) => {
      if (!isNameLabel(label.textContent)) return;

      const htmlFor = label.getAttribute("for");
      if (htmlFor) {
        const target = document.getElementById(htmlFor);
        addNameRecord(records, valueOf(target), target, "label-for");
      }

      const group = label.closest("tr, .form-group, .form-row, .row, .control-group, li, div") || label.parentElement;
      if (group) {
        const field = group.querySelector('input:not([type="hidden"]), textarea, select');
        addNameRecord(records, valueOf(field), field, "label-group");
        addNameRecord(records, getLabeledNameValue(group), group, "label-group-text");
      }
    });

    scope.querySelectorAll("tr, .form-group, .form-row, .row, .control-group, li, .card, .panel, .thumbnail, .gallery-item, .image-item").forEach((group) => {
      Array.from(group.querySelectorAll("input, textarea, select"))
        .filter((field) => looksLikeChineseContentName(valueOf(field)))
        .forEach((field) => addNameRecord(records, valueOf(field), field, "chinese-field"));
    });

    scope.querySelectorAll('input:not([type="hidden"]), textarea, select').forEach((field) => {
      if (!fieldKeyLooksLikeName(field) && !looksLikeChineseContentName(valueOf(field))) return;
      addNameRecord(records, valueOf(field), field, "field-key");
    });

    const seen = new Set();
    return records.filter((record) => {
      const key = `${record.name}|${Math.round(record.rect.top)}|${Math.round(record.rect.left)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).sort((a, b) => a.rect.top - b.rect.top || a.rect.left - b.rect.left);
  };

  const nearestNameForImage = (img, nameRecords) => {
    if (!nameRecords.length) return "";

    const imgRect = img.getBoundingClientRect();
    const imgCenter = rectCenter(imgRect);
    const sameContainerSelectors = ["tr", "li", ".form-group", ".form-row", ".row", ".card", ".panel", ".thumbnail", ".gallery-item", ".image-item"];

    let best = null;
    nameRecords.forEach((record) => {
      const recordCenter = rectCenter(record.rect);
      const verticalDistance = Math.abs(recordCenter.y - imgCenter.y);
      const horizontalDistance = Math.abs(recordCenter.x - imgCenter.x);
      const belowPenalty = recordCenter.y < imgRect.top - 180 || recordCenter.y > imgRect.bottom + 260 ? 800 : 0;
      const sameContainerBonus = sameContainerSelectors.some((selector) => {
        const container = img.closest(selector);
        return container && container.contains(record.el);
      }) ? -1000 : 0;
      const sourceBonus = record.source === "table-column" ? -120 : 0;
      const score = verticalDistance * 4 + horizontalDistance + belowPenalty + sameContainerBonus + sourceBonus;

      if (!best || score < best.score) best = { score, name: record.name };
    });

    return best?.score < 1400 ? best.name : "";
  };

  const getImageNameCandidates = (el) => {
    const candidates = [
      getTableHeaderNameValue(el),
      el.getAttribute("alt"),
      el.getAttribute("title"),
      el.getAttribute("aria-label")
    ];

    [
      el.closest("tr"),
      el.closest("li"),
      el.closest(".form-group"),
      el.closest(".form-row"),
      el.closest(".row"),
      el.closest(".card"),
      el.closest(".panel"),
      el.closest(".thumbnail"),
      el.closest(".gallery-item"),
      el.closest(".image-item"),
      el.parentElement
    ]
      .filter(Boolean)
      .forEach((scope) => {
        candidates.push(getLabeledNameValue(scope));

        const label = Array.from(scope.querySelectorAll("label, th, td, div, span"))
          .find((node) => cleanText(node.textContent).includes("名稱"));
        if (!label) return;

        const htmlFor = label.getAttribute("for");
        if (htmlFor) candidates.push(valueOf(document.getElementById(htmlFor)));

        const input = scope.querySelector("input, textarea, select");
        if (input) candidates.push(valueOf(input));

        const cells = Array.from(scope.querySelectorAll("th, td, label, div, span"));
        const index = cells.indexOf(label);
        if (index >= 0 && cells[index + 1]) candidates.push(valueOf(cells[index + 1]));
      });

    return candidates;
  };

  const imageUrlFromElement = (img) => {
    const rawUrl = img.currentSrc || img.src || img.getAttribute("src");
    if (!rawUrl || rawUrl.startsWith("data:")) return "";
    if (!isSameSiteImage(rawUrl) || isExcludedByUrl(rawUrl)) return "";

    const linkedImage = img.closest("a[href]")?.getAttribute("href");
    const preferredUrl = linkedImage && isImageFileUrl(linkedImage) ? linkedImage : rawUrl;
    if (!isSameSiteImage(preferredUrl) || isExcludedByUrl(preferredUrl)) return "";
    return normalizeImageUrl(preferredUrl).href;
  };

  const isDownloadableImageElement = (img) => {
    if (!isVisibleContentImage(img)) return false;
    if (img.naturalWidth && img.naturalHeight) {
      if (img.naturalWidth < MIN_IMAGE_SIDE || img.naturalHeight < MIN_IMAGE_SIDE) return false;
      if (img.naturalWidth * img.naturalHeight < MIN_IMAGE_AREA) return false;
    }
    return Boolean(imageUrlFromElement(img));
  };

  const createImageEntry = (img, nameRecords, forcedName = "") => {
    const url = imageUrlFromElement(img);
    if (!url) return null;

    const name = pickStrictChineseName(
      forcedName,
      nearestNameForImage(img, nameRecords),
      ...getImageNameCandidates(img)
    );

    return {
      url,
      kind: "img",
      alt: cleanText(img.getAttribute("alt")),
      title: cleanText(img.getAttribute("title")),
      ariaLabel: cleanText(img.getAttribute("aria-label")),
      nearbyText: "",
      name,
      extension: extensionFromUrl(url)
    };
  };

  const namedFieldsInScope = (scope) => {
    const fields = Array.from(scope.querySelectorAll("input, textarea, select"))
      .filter((field) => looksLikeChineseContentName(valueOf(field)));
    return fields.map((field) => safeFilenamePart(valueOf(field), "")).filter(Boolean);
  };

  const directNameInScope = (scope) => {
    return pickStrictChineseName(
      getLabeledNameValue(scope),
      ...namedFieldsInScope(scope)
    );
  };

  const collectNamedImageGroups = (scope, nameRecords) => {
    const entries = [];
    const seenUrls = new Set();
    const groupSelectors = [
      "tr",
      "li",
      ".form-group",
      ".form-row",
      ".row",
      ".control-group",
      ".card",
      ".panel",
      ".thumbnail",
      ".gallery-item",
      ".image-item",
      ".file",
      ".files",
      ".upload",
      ".upload-item"
    ];

    scope.querySelectorAll(groupSelectors.join(",")).forEach((group) => {
      if (group.closest(EXCLUDED_SCOPE_SELECTOR)) return;

      const imgs = Array.from(group.querySelectorAll("img")).filter(isDownloadableImageElement);
      if (!imgs.length || imgs.length > 4) return;

      const groupName = directNameInScope(group);
      if (!groupName) return;

      imgs.forEach((img) => {
        const entry = createImageEntry(img, nameRecords, groupName);
        if (!entry || seenUrls.has(entry.url)) return;
        seenUrls.add(entry.url);
        entries.push(entry);
      });
    });

    if (entries.length) return entries;

    const validImgs = Array.from(scope.querySelectorAll("img")).filter(isDownloadableImageElement);
    const values = nameRecords.map((record) => record.name).filter(Boolean);
    if (validImgs.length && values.length >= validImgs.length && validImgs.length <= 30) {
      validImgs.forEach((img, index) => {
        const entry = createImageEntry(img, nameRecords, values[index]);
        if (!entry || seenUrls.has(entry.url)) return;
        seenUrls.add(entry.url);
        entries.push(entry);
      });
    }

    return entries;
  };

  const collectCdSliderImages = (scope) => {
    const st = new URLSearchParams(location.search).get("st");
    const preferredScope = st
      ? document.getElementById(`sp${st}`) || document.querySelector(`[data-itemid="${CSS.escape(st)}"]`)
      : null;
    const sliderScope = preferredScope || scope;
    const entries = [];
    const seenUrls = new Set();

    sliderScope.querySelectorAll(".cd-slider > li").forEach((slide) => {
      const imageEl = slide.querySelector(".cd-half-block.image, [style*='background-image']");
      const rawUrl = backgroundUrlFromElement(imageEl);
      if (!rawUrl || rawUrl.startsWith("data:")) return;
      if (!isSameSiteImage(rawUrl) || isExcludedByUrl(rawUrl)) return;

      const name = pickStrictChineseName(
        slide.querySelector(".cd-half-block.content h2, h2")?.textContent,
        slide.querySelector(".cd-half-block.content .des, .des")?.textContent
      );
      if (!name) return;

      const url = normalizeImageUrl(rawUrl).href;
      if (seenUrls.has(url)) return;
      seenUrls.add(url);
      entries.push({
        url,
        kind: "cd-slider-background",
        alt: "",
        title: name,
        ariaLabel: "",
        nearbyText: "",
        name,
        extension: extensionFromUrl(url)
      });
    });

    return entries;
  };

  const blobToDataUrl = (blob) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

  const fetchImageDataUrls = async (images) => {
    const hydrated = [];
    for (const image of images) {
      try {
        const response = await fetch(freshImageUrl(image.url), {
          credentials: "include",
          cache: "no-store",
          headers: {
            "Cache-Control": "no-cache, no-store, max-age=0",
            "Pragma": "no-cache"
          },
          redirect: "follow"
        });
        if (!response.ok) {
          hydrated.push({
            ...image,
            fetchError: `圖片回應失敗 (${response.status})`
          });
          continue;
        }

        const blob = await response.blob();
        if (!blob.size) {
          hydrated.push({
            ...image,
            fetchError: "圖片資料是空的"
          });
          continue;
        }

        hydrated.push({
          ...image,
          dataUrl: await blobToDataUrl(blob)
        });
      } catch (error) {
        hydrated.push({
          ...image,
          fetchError: String(error)
        });
      }
    }
    return hydrated;
  };

  const extensionFromUrl = (url) => {
    try {
      const pathname = new URL(url, location.href).pathname;
      const match = pathname.match(/\.([a-z0-9]{2,5})$/i);
      if (match && /^(jpe?g|png|gif|webp|bmp|svg|pdf|docx?|pptx?)$/i.test(match[1])) {
        const ext = match[1].toLowerCase();
        return ext === "jpeg" ? ".jpg" : `.${ext}`;
      }
    } catch (_) {
      return ".jpg";
    }
    return ".jpg";
  };

  const isImageFileUrl = (rawUrl) => {
    try {
      return /\.(jpe?g|png|gif|webp|bmp)(\?.*)?$/i.test(new URL(rawUrl, location.href).href);
    } catch (_) {
      return false;
    }
  };

  const isSupportedDocumentUrl = (rawUrl) => {
    try {
      return DOCUMENT_EXTENSION_PATTERN.test(new URL(rawUrl, location.href).href);
    } catch (_) {
      return false;
    }
  };

  const filenameFromUrl = (url) => {
    try {
      const pathname = decodeURIComponent(new URL(url, location.href).pathname);
      return pathname.split("/").filter(Boolean).pop() || "";
    } catch (_) {
      return "";
    }
  };

  const collectDocumentLinks = (scope) => {
    const entries = [];
    const seenUrls = new Set();

    scope.querySelectorAll("a[href]").forEach((link) => {
      if (link.closest(EXCLUDED_SCOPE_SELECTOR)) return;
      const rawUrl = link.getAttribute("href") || "";
      if (!rawUrl || rawUrl.startsWith("#") || rawUrl.startsWith("javascript:")) return;
      if (!isSameSiteImage(rawUrl) || !isSupportedDocumentUrl(rawUrl)) return;

      const url = normalizeImageUrl(rawUrl).href;
      if (seenUrls.has(url)) return;
      seenUrls.add(url);

      const extension = extensionFromUrl(url);
      const rawFilename = filenameFromUrl(url).replace(/\.(?:pdf|docx?|pptx?)$/i, "");
      const name = pickChineseName(
        link.getAttribute("download"),
        link.getAttribute("title"),
        link.getAttribute("aria-label"),
        link.textContent,
        rawFilename
      );

      entries.push({
        url,
        kind: "document-link",
        alt: "",
        title: cleanText(link.getAttribute("title")),
        ariaLabel: cleanText(link.getAttribute("aria-label")),
        nearbyText: cleanText(link.closest("tr, li, .form-group, .row, .card, .panel, p, div")?.textContent).slice(0, 160),
        name: safeFilenamePart(name || rawFilename, rawFilename || "document"),
        extension
      });
    });

    return entries;
  };

  const collectBackgroundImages = (scope) => {
    const records = [];
    scope.querySelectorAll("*").forEach((el) => {
      if (!isVisibleContentImage(el)) return;

      const style = getComputedStyle(el);
      const background = style.backgroundImage || "";
      const matches = [...background.matchAll(/url\(["']?([^"')]+)["']?\)/g)];
      matches.forEach((match) => {
        const rawUrl = match[1];
        if (!rawUrl || rawUrl.startsWith("data:")) return;
        if (!isSameSiteImage(rawUrl) || isExcludedByUrl(rawUrl)) return;

        records.push({
          url: normalizeImageUrl(rawUrl).href,
          kind: "background-image",
          title: cleanText(el.getAttribute("title")),
          ariaLabel: cleanText(el.getAttribute("aria-label")),
          nearbyText: cleanText(el.textContent).slice(0, 160),
          name: pickChineseName(el.getAttribute("title"), el.getAttribute("aria-label"), el.textContent),
          extension: extensionFromUrl(rawUrl)
        });
      });
    });
    return records;
  };

  const collectImages = () => {
    const byUrl = new Map();
    const scope = findBestContentScope();
    const documentEntries = collectDocumentLinks(scope);
    const sliderEntries = collectCdSliderImages(scope);
    if (sliderEntries.length) return [...sliderEntries, ...documentEntries];

    const nameRecords = collectNameRecords(scope);
    const groupedEntries = collectNamedImageGroups(scope, nameRecords);
    if (groupedEntries.length) return [...groupedEntries, ...documentEntries];

    const imageEntries = [];

    scope.querySelectorAll("img").forEach((img) => {
      if (!isDownloadableImageElement(img)) return;
      const entry = createImageEntry(img, nameRecords);
      if (entry) imageEntries.push(entry);
    });

    const shouldReplaceWithChineseRecord = (entry, record) => {
      if (!record?.name || !/[\u4e00-\u9fff]/.test(record.name)) return false;
      return !entry.name || !/[\u4e00-\u9fff]/.test(entry.name);
    };

    if (nameRecords.length >= imageEntries.length) {
      imageEntries.forEach((entry, index) => {
        if (shouldReplaceWithChineseRecord(entry, nameRecords[index])) entry.name = nameRecords[index].name;
      });
    }

    imageEntries.forEach((entry) => byUrl.set(entry.url, entry));

    collectBackgroundImages(scope).forEach((record) => byUrl.set(record.url, record));
    documentEntries.forEach((record) => byUrl.set(record.url, record));

    return [...byUrl.values()];
  };

  const scrollForLazyImages = async () => {
    const originalTop = window.scrollY;
    for (let round = 0; round < 2; round += 1) {
      const positions = [0, Math.floor(document.body.scrollHeight / 2), document.body.scrollHeight, originalTop];
      for (const top of positions) {
        window.scrollTo(0, top);
        await sleep(450);
      }
    }
  };

  const waitForDocumentReady = async () => {
    if (document.readyState === "complete") return;
    await new Promise((resolve) => {
      window.addEventListener("load", resolve, { once: true });
      setTimeout(resolve, 2500);
    });
  };

  const imageDomSignature = () => {
    const scope = findBestContentScope();
    return [
      location.href,
      document.body?.scrollHeight || 0,
      scope.querySelectorAll("img").length,
      scope.querySelectorAll("[style*='background-image'], .cd-slider > li").length,
      scope.querySelectorAll("a[href]").length,
      cleanText(document.querySelector("h1, h2, h3")?.textContent)
    ].join("|");
  };

  const waitForAlbumStable = async () => {
    await waitForDocumentReady();
    let previous = "";
    let stableRounds = 0;

    for (let attempt = 0; attempt < 10; attempt += 1) {
      const signature = imageDomSignature();
      stableRounds = signature === previous ? stableRounds + 1 : 0;
      previous = signature;
      if (stableRounds >= 2 && collectImages().length) return;
      await sleep(300);
    }
  };

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === PREVIEW_MESSAGE) {
      const pageName = safeFilenamePart(pickChineseName(...getPageNameCandidates()), "活動照片");
      sendResponse({
        ok: true,
        version: CONTENT_SCRIPT_VERSION,
        pageName,
        count: collectImages().length
      });
      return true;
    }

    if (message?.type === COLLECT_MESSAGE) {
      waitForAlbumStable().then(scrollForLazyImages).then(async () => {
        await waitForAlbumStable();
        const pageName = safeFilenamePart(pickChineseName(...getPageNameCandidates()), "活動照片");
        const images = collectImages();
        return fetchImageDataUrls(images).then((hydratedImages) => ({ pageName, images: hydratedImages }));
      }).then(({ pageName, images }) => {
        sendResponse({
          ok: true,
          version: CONTENT_SCRIPT_VERSION,
          pageName,
          images
        });
      }).catch((error) => {
        sendResponse({ ok: false, error: String(error) });
      });
      return true;
    }
  });
})();
