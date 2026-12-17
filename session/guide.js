"use strict";

const tickets = [...document.querySelectorAll(".ticket")];
const ticketById = new Map(tickets.map(ticket => [ticket.id, ticket]));
const toc = document.querySelector("#navigation");
const sections = [...toc.querySelectorAll(".toc section")];
const normalize = text => text.toLocaleLowerCase("ru").replaceAll("ё", "е");
const entries = [...toc.querySelectorAll(".toc a")].map(link => ({
  link,
  item: link.closest("li"),
  id: link.hash.slice(1),
  number: link.hash.slice(2),
  examNumber: link.dataset.examNumber,
  category: link.dataset.category,
  difficulty: link.dataset.stars,
  searchable: normalize(link.dataset.title + " " + link.dataset.category)
}));

// Site IDs, not exam numbers. The 12 December 2026 list combines b59 and b60 in question 58.
const outsideExam = new Set(["b19,5", "b28,5", "b29,5", "b43,5", "b50"]);
for (const entry of entries) {
  if (!outsideExam.has(entry.id)) continue;
  const status = document.createElement("strong");
  status.textContent = "Отсутствуют в итоговом списке";
  status.title = "В перечне от 12 декабря 2026 года эта тема не выделена в отдельный вопрос.";
  const line = document.createElement("small");
  line.append(status);
  entry.link.querySelector(".badges").before(line);
  entry.searchable += " " + normalize(status.textContent);

  const label = ticketById.get(entry.id).querySelector("header .label");
  label.append(" · ", status.cloneNode(true));
}

const query = document.querySelector("#query");
const categoryFilter = document.querySelector("#filter-category");
const statusFilter = document.querySelector("#filter-status");
const difficultyFilter = document.querySelector("#filter-difficulty");
const resultsCount = document.querySelector("#search-results");
const noResults = document.querySelector("#no-results");
const modeSelect = document.querySelector("#view");
const mobileToc = document.querySelector(".mobile-toc");
const learnedButton = document.querySelector("#learned");
const learnedText = document.querySelector("#learned-text");
const progress = document.querySelector("#progress");
const progressLabel = document.querySelector("#progress-label");
const storageNote = document.querySelector("#storage-note");
const previous = document.querySelector("#previous-ticket");
const next = document.querySelector("#next-ticket");
const downloadButton = document.querySelector("#download-ticket");
const downloadStatus = document.querySelector("#download-status");
const printButton = document.querySelector("#print");
const viewer = document.querySelector("#image-viewer");
const enlargedImage = viewer.querySelector("img");
const storageKey = "fizika-bilety.preferences.v1";

let active;
let mode = "regular";
let learned = new Set();

function restore() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "{}") || {};
    learned = new Set(Array.isArray(saved.learned) ?
      saved.learned.filter(id => ticketById.has(id)) : []);
    mode = saved.mode === "exam" ? "exam" : "regular";
    storageNote.hidden = true;
  } catch {
    storageNote.hidden = false;
  }
}

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ learned: [...learned], mode }));
    storageNote.hidden = true;
  } catch {
    storageNote.hidden = false;
  }
}

function applyMode() {
  document.documentElement.dataset.view = mode;
  modeSelect.value = mode;
}

function filterContents() {
  const tokens = (normalize(query.value).replace(/(\d)\.(?=\d)/g, "$1,")
    .match(/\d+(?:,\d+)?|\p{L}+/gu) || []).filter(token => token !== "билет");
  let matches = 0;
  for (const entry of entries) {
    const matchesText = tokens.every(token =>
      /^\d/.test(token)
        ? entry.number === token || entry.examNumber === token
        : entry.searchable.includes(token)
    );
    const isLearned = learned.has(entry.id);
    const matchesStatus = statusFilter.value === "all" ||
      (statusFilter.value === "learned" ? isLearned : !isLearned);
    const matchesCategory = !categoryFilter.value || entry.category === categoryFilter.value;
    const matchesDifficulty = !difficultyFilter.value || entry.difficulty === difficultyFilter.value;
    entry.item.hidden = !(matchesText && matchesStatus && matchesCategory && matchesDifficulty);
    if (!entry.item.hidden) matches++;
  }
  for (const section of sections) section.hidden = !section.querySelector("li:not([hidden])");
  resultsCount.textContent = `Темы: ${matches} из ${entries.length}`;
  noResults.hidden = matches > 0;
}

function updateLearnedState() {
  for (const entry of entries) {
    entry.link.querySelector(".learned-label").hidden = !learned.has(entry.id);
  }
  const done = learned.has(active.id);
  learnedButton.setAttribute("aria-checked", String(done));
  learnedText.textContent = done ? "Выучен" : "Не выучен";
  progress.max = tickets.length;
  progress.value = learned.size;
  progressLabel.textContent = `Выучено ${learned.size} из ${tickets.length}`;
  filterContents();
}

function setPageLink(link, ticket) {
  link.hidden = !ticket;
  if (!ticket) {
    link.removeAttribute("href");
    link.removeAttribute("title");
    return;
  }
  link.href = "#" + ticket.id;
  link.title = ticket.querySelector("h1").textContent;
}

function showTicket(focus = false) {
  active = ticketById.get(location.hash.slice(1)) || tickets[0];
  for (const ticket of tickets) ticket.hidden = ticket !== active;
  for (const entry of entries) {
    if (entry.id === active.id) entry.link.setAttribute("aria-current", "page");
    else entry.link.removeAttribute("aria-current");
  }
  const index = tickets.indexOf(active);
  setPageLink(previous, tickets[index - 1]);
  setPageLink(next, tickets[index + 1]);
  updateLearnedState();
  if (focus) {
    active.querySelector("h1").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

function toggleContents(open) {
  toc.toggleAttribute("data-open", open);
  mobileToc.setAttribute("aria-expanded", String(open));
}

query.addEventListener("input", filterContents);
query.addEventListener("keydown", event => {
  if (event.key !== "Enter") return;
  entries.find(entry => !entry.item.hidden)?.link.click();
});
for (const filter of [categoryFilter, statusFilter, difficultyFilter]) {
  filter.addEventListener("change", filterContents);
}
modeSelect.addEventListener("change", () => {
  mode = modeSelect.value;
  applyMode();
  save();
});
learnedButton.addEventListener("click", () => {
  if (learned.has(active.id)) learned.delete(active.id);
  else learned.add(active.id);
  save();
  updateLearnedState();
});
mobileToc.addEventListener("click", () => {
  const open = !toc.hasAttribute("data-open");
  toggleContents(open);
  if (open) query.focus({ preventScroll: true });
});
toc.addEventListener("click", event => {
  const link = event.target.closest("a");
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  toggleContents(false);
  if (link.hash === location.hash) {
    event.preventDefault();
    showTicket(true);
  }
});
window.addEventListener("hashchange", () => showTicket(true));
window.addEventListener("storage", event => {
  if (event.key !== storageKey) return;
  restore();
  applyMode();
  updateLearnedState();
});

document.querySelector("#main").addEventListener("click", event => {
  const button = event.target.closest(".zoom-image");
  if (!button) return;
  const image = button.querySelector("img");
  enlargedImage.src = image.src;
  enlargedImage.alt = image.alt;
  viewer.showModal();
});
document.querySelector("#close-image").addEventListener("click", () => viewer.close());
viewer.addEventListener("click", event => { if (event.target === viewer) viewer.close(); });
viewer.addEventListener("close", () => enlargedImage.removeAttribute("src"));

let openedForPrint = [];
let measuredForPrint = [];
printButton.addEventListener("click", async () => {
  for (const image of active.querySelectorAll("img")) image.loading = "eager";
  // A slow image must not hold the print dialog open indefinitely.
  let timer;
  await Promise.race([
    Promise.allSettled([...active.querySelectorAll("img")].map(image => image.decode())),
    new Promise(resolve => { timer = setTimeout(resolve, 3000); })
  ]);
  clearTimeout(timer);
  window.print();
});
window.addEventListener("beforeprint", () => {
  if (viewer.open) viewer.close();
  if (!openedForPrint.length) {
    openedForPrint = [...active.querySelectorAll("details:not([open])")];
    for (const details of openedForPrint) details.open = true;
  }
  const measure = document.createElement("span");
  Object.assign(measure.style, {
    position: "fixed", visibility: "hidden", width: "182mm", whiteSpace: "nowrap",
    fontSize: mode === "exam" ? "10.5pt" : "11pt"
  });
  document.body.append(measure);
  const width = measure.clientWidth - 26;
  for (const line of active.querySelectorAll(".math-display")) {
    const formula = line.querySelector("math");
    if (!formula || !line.getClientRects().length) continue;
    measure.replaceChildren(formula.cloneNode(true));
    const naturalWidth = measure.firstElementChild.getBoundingClientRect().width;
    if (naturalWidth > width) {
      line.style.setProperty("--print-scale", (100 * width / naturalWidth) + "%");
      measuredForPrint.push(line);
    }
  }
  measure.remove();
});
window.addEventListener("afterprint", () => {
  for (const details of openedForPrint) details.open = false;
  for (const line of measuredForPrint) line.style.removeProperty("--print-scale");
  openedForPrint = [];
  measuredForPrint = [];
});

async function embedImage(image) {
  const url = new URL(image.getAttribute("src"), location.href);
  if (url.protocol === "file:") {
    image.src = url.href;
    return;
  }
  const response = await fetch(url);
  if (!response.ok) throw new Error("Не удалось загрузить иллюстрацию.");
  const blob = await response.blob();
  image.src = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(reader.result));
    reader.addEventListener("error", reject);
    reader.readAsDataURL(blob);
  });
}

async function exportTicket(ticket, layout) {
  const page = document.implementation.createHTMLDocument(ticket.querySelector("h1").textContent);
  page.documentElement.lang = "ru";
  page.documentElement.dataset.view = layout;
  page.body.className = "export-document";
  const palette = getComputedStyle(document.documentElement);
  for (const property of Array.from(palette)) {
    if (property.startsWith("--")) page.documentElement.style.setProperty(property, palette.getPropertyValue(property));
  }
  page.documentElement.style.colorScheme = "dark";
  const charset = page.createElement("meta");
  charset.setAttribute("charset", "utf-8");
  page.head.prepend(charset);
  const viewport = page.createElement("meta");
  viewport.name = "viewport";
  viewport.content = "width=device-width, initial-scale=1";
  page.head.append(viewport, document.querySelector("style").cloneNode(true));

  const copy = ticket.cloneNode(true);
  copy.hidden = false;
  for (const child of [...copy.children]) {
    const shared = child.matches("header, .notes-heading, .ticket-additions");
    const isAnswer = child.classList.contains("exam-answer");
    if (!shared && isAnswer !== (layout === "exam")) child.remove();
  }
  for (const element of copy.querySelectorAll("[hidden]")) element.remove();
  for (const details of copy.querySelectorAll("details")) details.open = true;
  for (const button of copy.querySelectorAll(".zoom-image")) button.replaceWith(...button.childNodes);
  await Promise.all([...copy.querySelectorAll("img")].map(embedImage));
  const ids = new Set([copy.id, ...[...copy.querySelectorAll("[id]")].map(element => element.id)]);
  for (const link of copy.querySelectorAll('a[href^="#"]')) {
    if (!ids.has(link.getAttribute("href").slice(1))) link.replaceWith(...link.childNodes);
  }
  page.body.append(copy);
  return "<!doctype html>\n" + page.documentElement.outerHTML;
}

downloadButton.addEventListener("click", async () => {
  const ticket = active;
  downloadButton.disabled = true;
  downloadStatus.hidden = true;
  try {
    const html = await exportTicket(ticket, mode);
    const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
    const link = document.createElement("a");
    const label = ticket.querySelector("h1").textContent.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "")
      .replace(/\s+/g, " ").trim().slice(0, 80);
    link.href = url;
    link.download = `Физика, билет ${ticket.id.slice(1)}, ${label}.html`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  } catch {
    downloadStatus.textContent = "Не удалось скачать билет. Попробуйте ещё раз.";
    downloadStatus.hidden = false;
  } finally {
    downloadButton.disabled = false;
  }
});

restore();
applyMode();
showTicket();
