"use strict";

const search = document.querySelector("#search");
const clearSearch = document.querySelector("#clear-search");
const resultsTitle = document.querySelector("#results-title");
const resultCount = document.querySelector("#result-count");
const questionList = document.querySelector("#question-list");
const emptyState = document.querySelector("#empty-state");
const loadMore = document.querySelector("#load-more");
const questionCard = document.querySelector("#question-card");
const batchSize = 18;
const pluralRules = new Intl.PluralRules("ru");
const countLabels = { one: "вопрос", few: "вопроса", many: "вопросов", other: "вопроса" };
const questionCollator = new Intl.Collator("ru", { sensitivity: "base", numeric: true });

const themePicker = document.querySelector("#theme");
const themeKey = "physics-test-theme";

function applyTheme(theme) {
  if (!["green", "red", "sea"].includes(theme)) return;
  document.documentElement.dataset.theme = theme;
  if (themePicker) themePicker.value = theme;
}

try {
  applyTheme(localStorage.getItem(themeKey));
} catch {
  // Local storage may be disabled or unavailable for an offline copy.
}
themePicker?.addEventListener("change", () => {
  applyTheme(themePicker.value);
  try {
    localStorage.setItem(themeKey, themePicker.value);
  } catch {
    // The choice still applies to the open page.
  }
});

function normalizeWord(word) {
  return word.normalize("NFKC").toLowerCase().replaceAll("ё", "е");
}

function questionWords(text) {
  return [...text.matchAll(/[\p{L}\p{N}\p{M}]+/gu)];
}

function searchTerms(text) {
  return questionWords(text).map(word => normalizeWord(word[0]));
}

function questionCount(count) {
  return count + " " + countLabels[pluralRules.select(count)];
}

const lmsQuestions = typeof physicsLmsQuestions === "undefined" ? [] : physicsLmsQuestions;
const pdfQuestions = typeof physicsPdfQuestions === "undefined" ? [] : physicsPdfQuestions;
const index = [...physicsQuestions, ...lmsQuestions, ...pdfQuestions].map(entry => {
  const words = questionWords(entry.question);
  const extra = [entry.topic, entry.original?.question, entry.searchHint,
    entry.lmsNumbers && "ЛМС " + entry.lmsNumbers[0],
    entry.pdfSources?.map(({ number }) => "PDF " + number).join(" "),
    entry.options?.join(" ")].filter(Boolean).join(" ");
  const searchText = [...words.map(word => normalizeWord(word[0])), ...searchTerms(extra)].join(" ");
  return { ...entry, words, searchText };
});

let matches = [];
let terms = [];
let shown = 0;

function relevance(text, phrase) {
  if (text === phrase) return 3;
  if (text.startsWith(phrase)) return 2;
  if (text.includes(phrase)) return 1;
  return 0;
}

function renderQuestion(heading, { question, words }, highlightedTerms) {
  let end = 0;
  for (const word of words) {
    if (!highlightedTerms.some(term => normalizeWord(word[0]).includes(term))) continue;
    heading.append(question.slice(end, word.index));
    const mark = document.createElement("mark");
    mark.textContent = word[0];
    heading.append(mark);
    end = word.index + word[0].length;
  }
  heading.append(question.slice(end));
}

function createOriginalPart(label, text, images = []) {
  const section = document.createElement("div");
  const title = document.createElement("h4");
  title.textContent = label;
  section.append(title);
  if (text) {
    const paragraph = document.createElement("p");
    paragraph.textContent = text;
    section.append(paragraph);
  }
  for (const [index, asset] of images.entries()) {
    const link = document.createElement("a");
    link.href = "./" + asset.file;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    const image = document.createElement("img");
    image.loading = "lazy";
    image.decoding = "async";
    image.width = asset.width;
    image.height = asset.height;
    image.alt = label + ", фрагмент " + (index + 1);
    image.src = link.href;
    const caption = document.createElement("span");
    caption.textContent = "Увеличить";
    link.setAttribute("aria-label", "Увеличить. " + image.alt);
    link.append(image, caption);
    section.append(link);
  }
  return section;
}

function createOriginal(original, pdfSources) {
  const details = document.createElement("details");
  details.className = "question-original";
  const summary = document.createElement("summary");
  summary.textContent = "Сверить с оригиналом";
  details.append(summary);
  const populate = () => {
    if (!details.open) return;
    details.removeEventListener("toggle", populate);
    const page = document.createElement("p");
    page.className = "question-topic";
    page.textContent = pdfSources
      ? pdfSources.map(({ number, reference }) => "№" + number + " · " + reference).join(" / ")
      : "Источник в первом Word-файле — PDF, с. " + original.page;
    details.append(page,
      createOriginalPart("Исходное условие", original.question, original.questionImages),
      createOriginalPart("Исходный ответ", original.answer, original.answerImages));
    if (original.remarks?.length) {
      details.append(createOriginalPart("Примечания", original.remarks.join(" ")));
    }
  };
  details.addEventListener("toggle", populate);
  return details;
}

function createCard(entry, highlightedTerms = []) {
  const card = questionCard.content.firstElementChild.cloneNode(true);
  renderQuestion(card.querySelector("h3"), entry, highlightedTerms);
  const note = card.querySelector(".source-note");
  if (entry.topic || entry.pdfSources) {
    const topic = document.createElement("p");
    topic.className = "question-topic";
    topic.textContent = entry.pdfSources
      ? "PDF №" + entry.pdfSources.map(({ number }) => number).join(", №")
      : entry.topic + " · ЛМС №" + entry.lmsNumbers[0];
    note.before(topic);
  }
  if (entry.options?.length) {
    const list = document.createElement("ul");
    for (const option of entry.options) {
      const item = document.createElement("li");
      item.textContent = option;
      list.append(item);
    }
    note.before(list);
  }
  if (entry.sourceNote) note.textContent = entry.sourceNote;
  note.hidden = !entry.incomplete && !entry.sourceNote;
  const multiple = entry.answers.length > 1;
  card.querySelector(".answer-label").textContent = multiple ? "Ответы" : "Ответ";
  const content = card.querySelector(".answer-content");
  if (entry.original) card.append(createOriginal(entry.original, entry.pdfSources));

  if (!multiple) {
    content.textContent = entry.answers[0];
    return card;
  }

  const list = document.createElement("ul");
  for (const answer of entry.answers) {
    const item = document.createElement("li");
    item.textContent = answer;
    list.append(item);
  }
  content.append(list);
  return card;
}

function showBatch(moveFocus = false) {
  const cards = matches.slice(shown, shown + batchSize).map(entry => createCard(entry, terms));
  questionList.append(...cards);
  shown += cards.length;
  loadMore.hidden = shown >= matches.length;
  if (moveFocus) cards[0]?.querySelector("h3").focus();
}

function updateResults() {
  terms = searchTerms(search.value);
  const activeSearch = terms.length > 0;
  const phrase = terms.join(" ");
  matches = activeSearch
    ? index.filter(entry => terms.every(term => entry.searchText.includes(term)))
      .sort((first, second) => relevance(second.searchText, phrase) - relevance(first.searchText, phrase))
    : index;

  const count = matches.length;
  resultsTitle.textContent = activeSearch ? "Результаты поиска" : "Все вопросы";
  resultCount.textContent = questionCount(count);
  clearSearch.hidden = search.value.length === 0;
  emptyState.hidden = count > 0;
  questionList.replaceChildren();
  shown = 0;
  showBatch();
}

function setQuery(value) {
  search.value = value;
  updateResults();
  search.focus();
}

search.addEventListener("input", updateResults);
search.addEventListener("keydown", event => {
  if (event.key !== "Escape" || !search.value) return;
  event.preventDefault();
  setQuery("");
});
search.form.addEventListener("submit", event => event.preventDefault());
clearSearch.addEventListener("click", () => setQuery(""));
loadMore.addEventListener("click", () => showBatch(true));
for (const suggestion of document.querySelectorAll("[data-query]")) {
  suggestion.addEventListener("click", () => setQuery(suggestion.dataset.query));
}

updateResults();

function showAlphabet() {
  const alphabetList = document.querySelector("#alphabet-list");
  if (alphabetList.childElementCount) return;

  const alphabet = "АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ#";
  const letters = document.querySelector("#alphabet-letters");
  const groups = new Map();
  for (const entry of index) {
    const initial = entry.question[0].toLocaleUpperCase("ru");
    const letter = alphabet.includes(initial) ? initial : "#";
    if (!groups.has(letter)) groups.set(letter, []);
    groups.get(letter).push(entry);
  }

  document.querySelector("#alphabet-count").textContent = questionCount(index.length);
  for (const letter of alphabet) {
    const entries = groups.get(letter);
    if (!entries) continue;

    const section = document.createElement("section");
    section.className = "alphabet-group";
    const heading = document.createElement("h2");
    heading.textContent = letter === "#" ? "Формулы и обозначения" : letter;
    heading.tabIndex = -1;
    const list = document.createElement("div");
    list.className = "question-list";
    entries.sort((first, second) => questionCollator.compare(first.question, second.question));
    list.append(...entries.map(entry => createCard(entry)));
    section.append(heading, list);
    alphabetList.append(section);

    const jump = document.createElement("button");
    jump.type = "button";
    jump.textContent = letter === "#" ? "Формулы" : letter;
    jump.addEventListener("click", () => {
      heading.focus({ preventScroll: true });
      heading.scrollIntoView({ block: "start" });
    });
    letters.append(jump);
  }
}

const tabs = [...document.querySelectorAll("[role='tab']")];
const sessionButton = document.querySelector("#session-button");
const sessionPanel = document.querySelector("#panel-session");
let currentTab = tabs.find(tab => tab.getAttribute("aria-selected") === "true");

function activateTab(selected) {
  if (selected === currentTab && sessionPanel.hidden) return;
  currentTab = selected;
  sessionButton.setAttribute("aria-expanded", "false");
  sessionPanel.hidden = true;
  if (selected.id === "tab-alphabet") showAlphabet();
  for (const tab of tabs) {
    const active = tab === selected;
    tab.setAttribute("aria-selected", String(active));
    tab.tabIndex = active ? 0 : -1;
    document.getElementById(tab.getAttribute("aria-controls")).hidden = !active;
  }
  window.scrollTo(0, 0);
}

sessionButton.addEventListener("click", () => {
  if (!sessionPanel.hidden) {
    activateTab(currentTab);
    return;
  }
  for (const tab of tabs) {
    tab.setAttribute("aria-selected", "false");
    document.getElementById(tab.getAttribute("aria-controls")).hidden = true;
  }
  sessionButton.setAttribute("aria-expanded", "true");
  sessionPanel.hidden = false;
  window.scrollTo(0, 0);
});

for (const [position, tab] of tabs.entries()) {
  tab.addEventListener("click", () => activateTab(tab));
  tab.addEventListener("keydown", event => {
    let next;
    switch (event.key) {
      case "ArrowLeft": next = (position + tabs.length - 1) % tabs.length; break;
      case "ArrowRight": next = (position + 1) % tabs.length; break;
      case "Home": next = 0; break;
      case "End": next = tabs.length - 1; break;
      default: return;
    }
    event.preventDefault();
    activateTab(tabs[next]);
    tabs[next].focus();
  });
}
