"use strict";

{
  const form = document.querySelector(".session-filters");
  const search = document.querySelector("#session-search");
  const category = document.querySelector("#session-category");
  const status = document.querySelector("#session-status");
  const results = document.querySelector("#session-topics");
  const topics = physicsSessionTopics
    .map(topic => ({
      ...topic,
      searchText: searchTerms([topic.title, topic.category, ...(topic.aliases ?? [])].join(" ")).join(" ")
    }))
    .sort((a, b) => questionCollator.compare(a.category, b.category) ||
      questionCollator.compare(a.title, b.title));

  for (const name of new Set(topics.map(topic => topic.category))) {
    category.add(new Option(name, name));
  }
  category.disabled = !topics.length;

  function appendMaterial(card, heading, entries, listType) {
    if (!entries?.length) return;
    const section = document.createElement("section");
    const title = document.createElement("h3");
    title.textContent = heading;
    section.append(title);
    const body = listType ? document.createElement(listType) : section;
    for (const entry of entries) {
      const item = document.createElement(listType ? "li" : "p");
      item.textContent = entry;
      body.append(item);
    }
    if (listType) section.append(body);
    card.append(section);
  }

  function topicCard(topic, open) {
    const card = document.createElement("details");
    card.className = "session-topic";
    card.open = open;
    const summary = document.createElement("summary");
    summary.textContent = topic.title;
    const categoryLabel = document.createElement("span");
    categoryLabel.textContent = topic.category;
    summary.append(categoryLabel);
    card.append(summary);
    appendMaterial(card, "Формулы", topic.formulas, "ul");
    appendMaterial(card, "Конспект", topic.notes);
    appendMaterial(card, "Вопросы для подготовки", topic.questions, "ol");
    return card;
  }

  function renderTopics() {
    const words = searchTerms(search.value);
    const matches = topics.filter(topic =>
      (!category.value || category.value === topic.category) &&
      words.every(word => topic.searchText.includes(word))
    );
    const hasMatches = matches.length > 0;
    const openSingleTopic = words.length > 0 && matches.length === 1;
    results.replaceChildren(...matches.map(topic => topicCard(topic, openSingleTopic)));
    status.hidden = hasMatches;
    if (!hasMatches) {
      status.textContent = topics.length ? "По этому запросу темы не найдены." : "Материалы пока не добавлены.";
    }
  }

  form.addEventListener("submit", event => event.preventDefault());
  search.addEventListener("input", renderTopics);
  category.addEventListener("change", renderTopics);
  renderTopics();
}
