(() => {
  const { poems, notes, periods, words } = LearningLibrary;
  const byId = id => document.getElementById(id);
  const knownWords = new Set(words.map(entry => entry.word));
  const readingModes = { browse: "诗库浏览", history: "文学史", notes: "文学知识", favorites: "诗词收藏" };
  const wordModes = { new: "学习新词", review: "复习到期词", mistakes: "错词本", quiz: "词义自测", browse: "浏览词库" };
  const intervals = [1, 3, 7, 14, 30];
  let state;
  let day;
  let dailyIndex;
  let readingMode = "daily";
  let poemIndex;
  let queue = [];
  let wordMode;
  let wordRound = 0;
  let correct = 0;
  let quizTotal = 0;

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function button(text, action, primary = false) {
    const node = element("button", text, primary ? "library-primary" : undefined);
    node.type = "button";
    node.addEventListener("click", action);
    return node;
  }

  function dateKey(date = new Date()) {
    return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
      .map(part => String(part).padStart(2, "0")).join("-");
  }

  function metrics(id, entries) {
    byId(id).replaceChildren(...entries.map(([label, value]) => {
      const card = element("div", undefined, "library-card");
      card.append(element("span", label), element("strong", value));
      return card;
    }));
  }

  function showStatus(group, message) {
    byId(group + "-status").textContent = message;
  }

  async function save(group, change) {
    try {
      const saved = await StudyData.write(change);
      if (saved.state.revision >= state.revision) state = saved.state;
      render();
      return true;
    } catch {
      showStatus(group, "保存未完成，请稍后重试。");
      return false;
    }
  }

  function renderReading() {
    const { days, favorites } = state.reading;
    const completed = days[day] ?? [];
    const poem = poems[poemIndex];
    metrics("reading-metrics", [
      ["今日诵读", completed.length ? "已完成" : "待阅读"],
      ["累计阅读天数", Object.keys(days).length],
      ["内置诗词", poems.length],
      ["我的收藏", favorites.length],
    ]);
    byId("reading-daily").hidden = readingMode !== "daily";
    byId("reading-list").hidden = readingMode === "daily";
    if (readingMode !== "daily") {
      renderReadingList();
      return;
    }
    const favorite = favorites.includes(poem.id);
    byId("poem-date").textContent = poemIndex === dailyIndex % poems.length ? `每日一诗 · ${day}` : "诗库选读";
    byId("poem-content").replaceChildren(
      element("h2", poem.title), element("p", `〔${poem.era}〕${poem.author}`, "library-meta"),
      element("p", poem.lines, "poem-lines"), element("p", poem.note),
    );
    byId("poem-read").disabled = completed.includes(poem.id);
    byId("poem-read").textContent = completed.includes(poem.id) ? "已完成诵读" : "完成今日诵读";
    byId("poem-favorite").textContent = favorite ? "取消收藏" : "收藏";
    byId("poem-favorite").setAttribute("aria-pressed", String(favorite));
    const [topic, text] = notes[dailyIndex % notes.length];
    byId("reading-note").replaceChildren(element("h2", "每日文学知识"), element("h3", topic), element("p", text));
  }

  function renderReadingList() {
    byId("reading-list-title").textContent = readingModes[readingMode];
    const search = byId("poem-search");
    search.hidden = readingMode !== "browse" && readingMode !== "favorites";
    const results = byId("reading-results");
    if (search.hidden) {
      const entries = readingMode === "history" ? periods.map(([era, title, text]) => [`${era} · ${title}`, text]) : notes;
      results.replaceChildren(...entries.map(([title, text]) => {
        const article = element("article");
        article.append(element("h3", title), element("p", text));
        return article;
      }));
      return;
    }
    const query = search.value.trim();
    const matches = poems.filter(poem => (readingMode !== "favorites" || state.reading.favorites.includes(poem.id)) &&
      [poem.title, poem.author, poem.era, poem.lines].some(text => text.includes(query)));
    results.replaceChildren(...matches.map(poem => {
      const row = element("article");
      row.append(button(poem.title, () => {
        poemIndex = poems.indexOf(poem);
        selectReading("daily", false);
        byId("poem-read").focus();
      }), element("span", `${poem.era} · ${poem.author}`, "library-meta"));
      return row;
    }));
    if (!matches.length) results.append(element("p", query ? "没有找到匹配的诗词。" : "收藏的诗词会出现在这里。"));
  }

  function selectReading(mode, resetPoem = true) {
    readingMode = mode;
    if (resetPoem && mode === "daily") poemIndex = dailyIndex % poems.length;
    byId("poem-search").value = "";
    for (const tab of document.querySelectorAll("[data-reading-mode]")) {
      tab.setAttribute("aria-pressed", String(tab.dataset.readingMode === mode));
    }
    renderReading();
  }

  function wordBank() {
    return [...words, ...Object.entries(state.english.custom).map(([id, entry]) => ({ id, ...entry }))];
  }

  function progress(label, count, goal) {
    const row = element("label", undefined, "library-progress");
    const meter = element("progress");
    meter.max = goal;
    meter.value = count;
    row.append(element("span", `${label} ${count} / ${goal}`), meter);
    return row;
  }

  function renderEnglish() {
    const { words: saved, days, newGoal, reviewGoal } = state.english;
    const { learned = [], reviewed = [] } = days[day] ?? {};
    const bank = wordBank();
    const due = bank.filter(entry => saved[entry.id]?.due <= day && !reviewed.includes(entry.id)).length;
    const mastered = bank.filter(entry => saved[entry.id]?.level === intervals.length).length;
    metrics("english-metrics", [
      ["今日新词", `${learned.length} / ${newGoal}`], ["今日复习", `${reviewed.length} / ${reviewGoal}`],
      ["待复习", due], ["累计掌握", mastered], ["词库容量", bank.length],
    ]);
    byId("english-progress").replaceChildren(
      progress("新词", learned.length, newGoal), progress("复习", reviewed.length, reviewGoal),
    );
    const form = byId("english-goals");
    for (const [name, value] of Object.entries({ newGoal, reviewGoal })) {
      const field = form.elements[name];
      if (field.defaultValue !== String(value)) field.defaultValue = field.value = value;
    }
    const example = words[dailyIndex % words.length];
    byId("english-daily").replaceChildren(
      element("p", example.word, "library-headword"), element("p", example.meaning), element("p", example.example, "library-example"),
    );
  }

  function shuffle(entries) {
    const result = [...entries];
    for (let i = result.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function startWords(mode, size) {
    wordRound += 1;
    const bank = wordBank();
    const { words: saved, days, newGoal, reviewGoal } = state.english;
    const { learned = [], reviewed = [] } = days[day] ?? {};
    wordMode = mode;
    showStatus("english", "");
    switch (mode) {
      case "new": queue = bank.filter(entry => !Object.hasOwn(saved, entry.id)).slice(0, Math.max(0, newGoal - learned.length)); break;
      case "review": queue = bank.filter(entry => saved[entry.id]?.due <= day && !reviewed.includes(entry.id))
        .slice(0, Math.max(0, reviewGoal - reviewed.length)); break;
      case "mistakes": queue = bank.filter(entry => saved[entry.id]?.misses > 0); break;
      case "quiz": queue = shuffle(bank).slice(0, size); quizTotal = queue.length; correct = 0; break;
      default: queue = [];
    }
    byId("word-work").hidden = false;
    byId("word-work-title").textContent = wordModes[mode];
    byId("word-search").value = "";
    byId("word-search").hidden = mode !== "browse";
    renderWordWork();
    byId("word-work-title").focus();
  }

  function renderWordWork() {
    const host = byId("word-content");
    host.replaceChildren();
    if (wordMode === "browse") {
      const query = byId("word-search").value.trim().toLowerCase();
      const found = wordBank().filter(entry => entry.word.toLowerCase().includes(query) || entry.meaning.includes(query));
      const list = element("ul", undefined, "word-bank-list");
      for (const entry of found) list.append(element("li", `${entry.word} · ${entry.meaning}`));
      host.append(found.length ? list : element("p", "没有找到匹配的单词。"));
      return;
    }
    const entry = queue[0];
    if (!entry) {
      const empty = {
        new: "今天的新词目标已完成，或词库里的新词已学完。",
        review: "今天的复习目标已完成，或没有剩余的到期词。",
        mistakes: "还没有需要复练的错词。",
        quiz: `本次答对 ${correct} / ${quizTotal} 题。`,
      };
      host.append(element("p", empty[wordMode]));
      return;
    }
    host.append(element("p", entry.word, "library-headword"));
    if (wordMode === "quiz") {
      renderQuestion(host, entry);
      return;
    }
    const answer = element("div");
    answer.hidden = true;
    answer.append(element("p", entry.meaning));
    if (entry.example) answer.append(element("p", entry.example, "library-example"));
    const choices = element("div", undefined, "library-toolbar");
    const reveal = button("查看释义", () => {
      answer.hidden = !answer.hidden;
      reveal.setAttribute("aria-expanded", String(!answer.hidden));
      reveal.textContent = answer.hidden ? "查看释义" : "隐藏释义";
      choices.hidden = answer.hidden;
    });
    reveal.setAttribute("aria-expanded", "false");
    choices.hidden = true;
    for (const [label, remembered] of [["记住了", true], ["还需练习", false]]) {
      choices.append(button(label, async () => {
        const round = wordRound;
        const mode = wordMode;
        choices.querySelectorAll("button").forEach(option => { option.disabled = true; });
        const saved = await recordWord(entry.id, remembered, mode);
        if (round !== wordRound) return;
        if (saved) {
          queue.shift();
          renderWordWork();
          focusWordWork();
        } else choices.querySelectorAll("button").forEach(option => { option.disabled = false; });
      }, remembered));
    }
    host.append(reveal, answer, choices);
  }

  function renderQuestion(host, entry) {
    const distractors = [...new Set(wordBank().map(candidate => candidate.meaning))]
      .filter(meaning => meaning !== entry.meaning);
    const options = shuffle([entry.meaning, ...shuffle(distractors).slice(0, 3)]);
    const choices = element("div", undefined, "library-toolbar");
    host.append(element("p", `第 ${quizTotal - queue.length + 1} / ${quizTotal} 题`), choices);
    for (const meaning of options) choices.append(button(meaning, async () => {
      const round = wordRound;
      choices.querySelectorAll("button").forEach(option => { option.disabled = true; });
      const matched = meaning === entry.meaning;
      if (!matched && !await recordWord(entry.id, false, "quiz")) {
        choices.querySelectorAll("button").forEach(option => { option.disabled = false; });
        return;
      }
      if (round !== wordRound) return;
      if (matched) correct += 1;
      const feedback = element("p", matched ? "回答正确" : `正确释义是「${entry.meaning}」。`);
      feedback.setAttribute("role", "status");
      const next = button(queue.length === 1 ? "查看结果" : "下一题", () => {
        queue.shift();
        renderWordWork();
        focusWordWork();
      }, true);
      host.append(feedback, next);
      next.focus();
    }));
  }

  function focusWordWork() {
    (byId("word-content").querySelector("button") ?? byId("word-work-title")).focus();
  }

  function recordWord(id, remembered, mode) {
    const now = new Date();
    const today = dateKey(now);
    return save("english", draft => {
      const english = draft.english;
      const previous = english.words[id];
      if ((mode === "new" && previous) || (mode === "review" && (!previous || previous.due > today))) return;
      const level = remembered ? Math.min((previous?.level ?? 0) + 1, intervals.length) : 0;
      now.setDate(now.getDate() + (level ? intervals[level - 1] : 0));
      english.words[id] = {
        level, due: dateKey(now),
        misses: remembered ? 0 : Math.min((previous?.misses ?? 0) + 1, Number.MAX_SAFE_INTEGER),
      };
      if (mode === "new" || mode === "review") {
        const log = english.days[today] ??= { learned: [], reviewed: [] };
        const ids = mode === "new" ? log.learned : log.reviewed;
        if (!ids.includes(id)) ids.push(id);
      }
    });
  }

  function render() {
    if (!state) return;
    const now = new Date();
    const today = dateKey(now);
    if (today !== day) {
      day = today;
      dailyIndex = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
      poemIndex = dailyIndex % poems.length;
    }
    if (document.body.dataset.page === "literature") renderReading();
    if (document.body.dataset.page === "english") renderEnglish();
  }

  document.querySelectorAll("[data-reading-mode]").forEach(tab => {
    tab.addEventListener("click", () => selectReading(tab.dataset.readingMode));
  });
  byId("poem-search").addEventListener("input", renderReadingList);
  byId("poem-next").addEventListener("click", () => {
    poemIndex = (poemIndex + 1) % poems.length;
    renderReading();
  });
  byId("poem-favorite").addEventListener("click", async () => {
    const id = poems[poemIndex].id;
    const add = !state.reading.favorites.includes(id);
    if (await save("reading", draft => {
      const favorites = draft.reading.favorites.filter(key => key !== id);
      draft.reading.favorites = add ? [...favorites, id] : favorites;
    })) showStatus("reading", add ? "已收藏。" : "已取消收藏。");
  });
  byId("poem-read").addEventListener("click", async () => {
    const id = poems[poemIndex].id;
    const today = dateKey();
    if (await save("reading", draft => {
      const entries = draft.reading.days[today] ??= [];
      if (!entries.includes(id)) entries.push(id);
    })) showStatus("reading", "已记录今日诵读。");
  });

  document.querySelectorAll("[data-word-mode]").forEach(control => {
    control.addEventListener("click", () => startWords(control.dataset.wordMode));
  });
  document.querySelectorAll("[data-quiz-size]").forEach(control => {
    control.addEventListener("click", () => startWords("quiz", Number(control.dataset.quizSize)));
  });
  byId("word-browse").addEventListener("click", () => startWords("browse"));
  byId("word-work-close").addEventListener("click", () => {
    wordRound += 1;
    byId("word-work").hidden = true;
    document.querySelector('[data-word-mode="new"]').focus();
  });
  byId("word-search").addEventListener("input", renderWordWork);
  byId("english-goals").addEventListener("submit", async event => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    if (await save("english", draft => {
      draft.english.newGoal = Number(values.get("newGoal"));
      draft.english.reviewGoal = Number(values.get("reviewGoal"));
    })) showStatus("english", "学习目标已保存。");
  });
  byId("english-speak").addEventListener("click", () => {
    if (!("speechSynthesis" in window)) {
      showStatus("english", "当前浏览器无法朗读。");
      return;
    }
    const utterance = new SpeechSynthesisUtterance(words[dailyIndex % words.length].word);
    utterance.lang = "en-US";
    utterance.onerror = event => {
      if (!["interrupted", "canceled"].includes(event.error)) showStatus("english", "当前设备无法朗读这个单词。");
    };
    speechSynthesis.cancel();
    speechSynthesis.speak(utterance);
  });
  byId("word-import").addEventListener("change", async event => {
    const input = event.currentTarget;
    const file = input.files[0];
    input.value = "";
    if (!file) return;
    try {
      if (file.size > 1000000) throw new Error("词表文件最大为 1 MB。");
      const entries = [];
      const rows = (await file.text()).split(/\r?\n/).map((row, index) => [row.trim(), index + 1]);
      for (const [row, index] of rows) {
        if (!row) continue;
        const [word, meaning, example, ...extra] = row.split("\t").map(part => part.trim());
        if (!/^[A-Za-z][A-Za-z' -]{0,59}$/.test(word) || !meaning || meaning.length > 160 || example?.length > 240 || extra.length) {
          throw new Error(`第 ${index} 行格式有误，请用 Tab 分隔单词、释义和例句。`);
        }
        entries.push({ word, meaning, ...(example ? { example } : {}) });
      }
      if (!entries.length || entries.length > 2000) throw new Error("每次可导入 1 至 2000 行单词。");
      let added = 0;
      if (await save("english", draft => {
        const seen = new Set([...knownWords, ...Object.values(draft.english.custom).map(entry => entry.word.toLowerCase())]);
        for (const entry of entries) {
          const word = entry.word.toLowerCase();
          if (seen.has(word)) continue;
          seen.add(word);
          draft.english.custom[`custom-${StudyData.id()}`] = entry;
          added += 1;
        }
      })) {
        showStatus("english", `已导入 ${added} 个单词，重复词条已跳过。`);
        if (wordMode === "browse" && !byId("word-work").hidden) renderWordWork();
      }
    } catch (error) {
      showStatus("english", error.message);
    }
  });
  window.addEventListener("study:state", event => {
    if (state?.revision === event.detail.revision) return;
    state = event.detail;
    render();
  });
  window.addEventListener("study:route", render);
  window.addEventListener("focus", render);
})();
