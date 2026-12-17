(() => {
  const { words } = LearningLibrary;
  const byId = id => document.getElementById(id);
  const starterWords = new Map(words.map(entry => [entry.word.toLowerCase(), entry]));
  const cet6 = Cet6Vocabulary.map(([id, word, meaning, phonetic]) => {
    const starter = starterWords.get(word.toLowerCase());
    return { id: starter?.id ?? id, word, meaning, phonetic, example: starter?.example, source: "cet6" };
  });
  const cet6Words = new Set(cet6.map(entry => entry.word.toLowerCase()));
  const builtInWords = [...cet6, ...words.filter(entry => !cet6Words.has(entry.word.toLowerCase()))];
  const knownWords = new Set(builtInWords.map(entry => entry.word.toLowerCase()));
  const wordModes = {
    new: "学习新词", review: "复习", notebook: "生词本",
    mistakes: "复练生词", quiz: "词义自测", browse: "浏览词库",
  };
  const intervals = [1, 3, 7, 14, 30];
  let state;
  let day;
  let dailyIndex;
  let queue = [];
  let wordMode;
  let wordRound = 0;
  let correct = 0;
  let quizTotal = 0;
  const wordPageSize = 40;
  let shownWords = wordPageSize;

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

  function wordBank() {
    const custom = Object.entries(state.english.custom).map(([id, entry]) => ({ id, ...entry, source: "custom" }));
    return [...builtInWords, ...custom];
  }

  function speak(word) {
    if (!("speechSynthesis" in window)) {
      showStatus("english", "当前浏览器无法朗读。");
      return;
    }
    const utterance = new SpeechSynthesisUtterance(word);
    utterance.lang = "en-US";
    utterance.onerror = event => {
      if (!["interrupted", "canceled"].includes(event.error)) showStatus("english", "当前设备无法朗读这个单词。");
    };
    speechSynthesis.cancel();
    speechSynthesis.speak(utterance);
  }

  function wordTools(entry) {
    const row = element("div", undefined, "library-word-tools");
    row.append(element("p", entry.word, "library-headword"));
    if (entry.phonetic) row.append(element("span", `/${entry.phonetic}/`, "library-pronunciation"));
    row.append(button("朗读", () => speak(entry.word)));
    return row;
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
    const unfamiliar = bank.filter(entry => saved[entry.id]?.misses > 0).length;
    byId("word-notebook").textContent = `生词本（${unfamiliar}）`;
    const due = bank.filter(entry => saved[entry.id]?.due <= day && !reviewed.includes(entry.id)).length;
    byId("word-review").textContent = `复习（${due}）`;
    const mastered = bank.filter(entry => saved[entry.id]?.level === intervals.length).length;
    metrics("english-metrics", [
      ["今日新词", `${learned.length} / ${newGoal}`], ["今日复习", `${reviewed.length} / ${reviewGoal}`],
      ["待复习", due], ["累计掌握", mastered], ["词库容量", bank.length],
    ]);
    byId("english-bank-info").textContent = `内置 ${cet6.length.toLocaleString("zh-CN")} 个六级词条，含中文释义。词库和已保存的复习记录可以离线打开。`;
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
    if (wordMode === "notebook" && !byId("word-work").hidden) renderWordWork();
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
      case "new": queue = bank.filter(entry => !Object.hasOwn(saved, entry.id))
        .slice(0, learned.length < newGoal ? newGoal - learned.length : newGoal); break;
      case "review": queue = bank.filter(entry => saved[entry.id]?.due <= day && !reviewed.includes(entry.id))
        .slice(0, Math.max(0, reviewGoal - reviewed.length)); break;
      case "mistakes": queue = bank.filter(entry => saved[entry.id]?.misses > 0); break;
      case "quiz": queue = shuffle(bank).slice(0, size); quizTotal = queue.length; correct = 0; break;
      default: queue = [];
    }
    byId("word-work").hidden = false;
    byId("word-work-title").textContent = wordModes[mode];
    byId("word-search").value = "";
    byId("word-list-source").value = "all";
    byId("word-list-source").hidden = mode === "notebook";
    byId("word-filters").hidden = mode !== "browse" && mode !== "notebook";
    shownWords = wordPageSize;
    renderWordWork();
    const panel = byId("word-work");
    panel.scrollIntoView({ block: "nearest" });
    (mode === "browse" ? byId("word-search") : byId("word-work-title")).focus();
  }

  function renderWordWork() {
    const host = byId("word-content");
    host.replaceChildren();
    const more = byId("word-more");
    more.hidden = true;
    const notebook = wordMode === "notebook";
    const practice = byId("word-practice-notebook");
    practice.hidden = !notebook;
    if (wordMode === "browse" || notebook) {
      const query = byId("word-search").value.trim().toLowerCase();
      const source = byId("word-list-source").value;
      const bank = notebook ? wordBank().filter(entry => state.english.words[entry.id]?.misses > 0) : wordBank();
      const exact = entry => Number(entry.word.toLowerCase() === query);
      const found = bank.filter(entry => (source === "all" || entry.source === source) &&
        (entry.word.toLowerCase().includes(query) || entry.meaning.toLowerCase().includes(query)));
      practice.disabled = !bank.length;
      if (query) found.sort((first, second) => exact(second) - exact(first));
      if (!found.length) {
        host.append(element("p", notebook && !bank.length ? "背词时点「不会」，这个单词就会收藏到这里。" : "没有找到匹配的单词。"));
        return;
      }
      const list = element("ul", undefined, "word-bank-list");
      for (const entry of found.slice(0, shownWords)) {
        const item = element("li");
        item.append(element("strong", entry.word));
        if (entry.phonetic) item.append(element("span", `  /${entry.phonetic}/`, "library-pronunciation"));
        item.append(element("p", entry.meaning));
        list.append(item);
      }
      host.append(element("p", `已显示 ${Math.min(shownWords, found.length)} / ${found.length} 个词条`, "library-meta"), list);
      more.hidden = found.length <= shownWords;
      return;
    }
    const entry = queue[0];
    if (!entry) {
      const empty = {
        new: "这组新词背完了。",
        review: (state.english.days[day]?.reviewed.length ?? 0) >= state.english.reviewGoal
          ? "今天的复习目标已完成。"
          : "今天没有待复习的单词。新学的词到期后会出现在这里。",
        mistakes: "这轮生词复练结束。点「不会」的单词仍在生词本里。",
        quiz: `本次答对 ${correct} / ${quizTotal} 题。`,
      };
      host.append(element("p", empty[wordMode]));
      if (wordMode === "review" && Object.values(state.english.words).some(entry => entry.misses > 0)) {
        host.append(button("复练生词", () => startWords("mistakes"), true));
      }
      if (wordMode === "new" && wordBank().some(item => !Object.hasOwn(state.english.words, item.id))) {
        host.append(button("再背一组", () => startWords("new"), true));
      }
      return;
    }
    if (wordMode === "quiz") {
      host.append(element("p", entry.word, "library-headword"));
      renderQuestion(host, entry);
      return;
    }
    host.append(wordTools(entry));
    const answer = element("div");
    answer.hidden = true;
    answer.append(element("p", entry.meaning));
    if (entry.example) answer.append(element("p", entry.example, "library-example"));
    const choices = element("div", undefined, "library-toolbar");
    const reveal = button("查看释义", () => {
      answer.hidden = !answer.hidden;
      reveal.setAttribute("aria-expanded", String(!answer.hidden));
      reveal.textContent = answer.hidden ? "查看释义" : "隐藏释义";
    });
    reveal.setAttribute("aria-expanded", "false");
    const advance = () => {
      queue.shift();
      renderWordWork();
      focusWordWork();
    };
    for (const [label, remembered] of [["会", true], ["不会", false]]) {
      choices.append(button(label, async () => {
        const round = wordRound;
        const mode = wordMode;
        choices.querySelectorAll("button").forEach(option => { option.disabled = true; });
        const saved = await recordWord(entry.id, remembered, mode);
        if (round !== wordRound) return;
        if (saved) {
          if (remembered) {
            advance();
          } else {
            answer.hidden = false;
            reveal.hidden = true;
            choices.hidden = true;
            const feedback = element("p", "已收藏到生词本。");
            feedback.setAttribute("role", "status");
            const next = button("下一词", advance, true);
            host.append(feedback, next);
            next.focus();
          }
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
    const content = byId("word-content");
    (content.querySelector(":scope > button, .library-toolbar > button") ?? byId("word-work-title")).focus();
  }

  function recordWord(id, remembered, mode) {
    const now = new Date();
    const today = dateKey(now);
    return save("english", draft => {
      const english = draft.english;
      const previous = Object.hasOwn(english.words, id) ? english.words[id] : undefined;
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
    }
    if (document.body.dataset.page === "english") renderEnglish();
  }

  const chapterButtons = [...byId("criticism-switcher").querySelectorAll("button")];
  for (const chapter of document.querySelectorAll(".criticism-chapter")) {
    const heading = chapter.querySelector("h3");
    const header = element("header", undefined, "criticism-chapter-header");
    const passages = [...chapter.querySelectorAll(".criticism-text > p")].map((paragraph, index) => {
      const label = `第 ${index + 1} 段`;
      const reveal = button(`查看${label}`, () => {
        paragraph.hidden = !paragraph.hidden;
        reveal.setAttribute("aria-expanded", String(!paragraph.hidden));
        reveal.textContent = `${paragraph.hidden ? "查看" : "遮住"}${label}`;
      });
      paragraph.id = `${chapter.id}-passage-${index + 1}`;
      reveal.className = "criticism-reveal";
      reveal.hidden = true;
      reveal.setAttribute("aria-controls", paragraph.id);
      reveal.setAttribute("aria-expanded", "false");
      paragraph.before(reveal);
      return { paragraph, reveal, label };
    });
    const mode = button("背诵模式", () => {
      const practicing = mode.getAttribute("aria-pressed") !== "true";
      mode.setAttribute("aria-pressed", String(practicing));
      mode.textContent = practicing ? "退出背诵模式" : "背诵模式";
      for (const { paragraph, reveal, label } of passages) {
        paragraph.hidden = practicing;
        reveal.hidden = !practicing;
        reveal.textContent = `查看${label}`;
        reveal.setAttribute("aria-expanded", "false");
      }
    });
    mode.className = "criticism-recitation";
    mode.setAttribute("aria-pressed", "false");
    heading.before(header);
    header.append(heading, mode);
  }

  for (const button of chapterButtons) {
    button.addEventListener("click", () => {
      for (const choice of chapterButtons) {
        const selected = choice === button;
        choice.setAttribute("aria-pressed", String(selected));
        byId(choice.getAttribute("aria-controls")).hidden = !selected;
      }
    });
  }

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
  function resetWordResults() {
    shownWords = wordPageSize;
    renderWordWork();
  }
  byId("word-search").addEventListener("input", resetWordResults);
  byId("word-list-source").addEventListener("change", resetWordResults);
  byId("word-more").addEventListener("click", () => {
    shownWords += wordPageSize;
    renderWordWork();
  });
  byId("english-goals").addEventListener("submit", async event => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    if (await save("english", draft => {
      draft.english.newGoal = Number(values.get("newGoal"));
      draft.english.reviewGoal = Number(values.get("reviewGoal"));
    })) showStatus("english", "学习目标已保存。");
  });
  byId("english-speak").addEventListener("click", () => speak(words[dailyIndex % words.length].word));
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
