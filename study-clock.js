const StudyClock = (() => {
  const modeSelect = document.getElementById("study-mode");
  const finishButton = document.getElementById("btnFinish");
  const plantPreview = document.getElementById("study-plant-preview");
  const summary = document.getElementById("study-summary-current");
  const navigationTimer = document.getElementById("workspace-timer");
  const pageId = StudyData.id();
  const departureKey = "studyRoom.departure";
  const modes = {
    focus: { label: "专注", minutes: () => focusMinutes },
    stopwatch: { label: "正向计时", minutes: () => 0 },
    shortBreak: { label: "短休息", minutes: () => breakMinutes },
    longBreak: { label: "长休息", minutes: () => longBreakMinutes },
  };
  let state;
  let pending = false;
  let startingLearning = false;
  let refreshPending = false;
  let celebratingUntil = 0;
  let visibleSecond = -1;
  let statsDate;

  function learning(session) {
    return session?.kind === "focus" || session?.kind === "stopwatch";
  }

  function navigationLocked() {
    return startingLearning || (learning(state?.active) && state.active.status === "running");
  }

  function departureFor(session) {
    if (!learning(session) || session.status !== "running") return null;
    try {
      const entry = JSON.parse(localStorage.getItem(departureKey));
      if (entry?.id === session.id && entry.since === session.runningSince && Number.isFinite(entry.at)) return entry.at;
    } catch {}
    return null;
  }

  function pauseAfterDeparture(draft, session, at) {
    if (draft.active?.id !== session.id || draft.active.runningSince !== session.runningSince) return;
    if (StudyData.remaining(draft.active, at) === 0) StudyData.finish(draft, session.id, at, { expired: true });
    else StudyData.pause(draft, session.id, at);
  }

  function leaveStudy() {
    const session = state?.active;
    if (!learning(session) || session.status !== "running" || session.ownerId !== pageId) return;
    const at = departureFor(session) ?? Date.now();
    try { localStorage.setItem(departureKey, JSON.stringify({ id: session.id, since: session.runningSince, at })); } catch {}
    void save(draft => {
      pauseAfterDeparture(draft, session, at);
      return draft.active?.status === "paused";
    }).then(paused => {
      if (paused) statusMessage.textContent = "离开自习室后已暂停，回来时可以继续。";
    });
  }

  function displayStats(now) {
    const today = new Date(now);
    const todayKey = today.toDateString();
    statsDate = todayKey;
    const daily = { ...(state.legacy.weekly ?? {}) };
    if (state.legacy.stats?.date) {
      const record = state.legacy.stats;
      daily[record.date] = Math.max(Number(daily[record.date]) || 0, Number(record.count) || 0);
    }
    let secondsToday = 0;
    for (const entry of state.history) {
      const key = new Date(entry.finishedAt).toDateString();
      daily[key] = (Number(daily[key]) || 0) + 1;
      if (key === todayKey) secondsToday += entry.seconds;
    }
    pomodoroCount = Number(daily[todayKey]) || 0;
    weeklyData = daily;
    const cursor = new Date(today);
    if (!daily[todayKey]) cursor.setDate(today.getDate() - 1);
    streakCount = 0;
    while (daily[cursor.toDateString()] > 0 && cursor.toDateString() !== state.legacy.streak?.lastDate) {
      streakCount += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    if (cursor.toDateString() === state.legacy.streak?.lastDate) {
      streakCount += Number(state.legacy.streak.streak) || 0;
    }
    updateStatsDisplay();
    updateStreakDisplay();
    updateGoalDisplay();
    renderWeeklyChart();
    summary.textContent = `今日有效学习 ${prettyTime(secondsToday)} · 金币 ${state.wallet.coins} 枚`;
  }

  function redraw(now = Date.now()) {
    if (!state) return;
    const session = state.active;
    const kind = session?.kind ?? state.nextMode;
    const mode = modes[kind];
    const stopwatch = kind === "stopwatch";
    isRunning = session?.status === "running";
    isFocusMode = kind === "focus" || stopwatch;
    isLongBreak = kind === "longBreak";
    currentRound = state.round;
    const duration = session?.durationMs ?? mode.minutes() * 60000;
    const milliseconds = session
      ? (stopwatch ? StudyData.elapsed(session, now) : StudyData.remaining(session, now))
      : duration;
    totalSeconds = stopwatch ? Math.floor(milliseconds / 1000) : Math.ceil(milliseconds / 1000);
    sessionSeconds = stopwatch ? 1 : Math.max(1, duration / 1000);
    modeSelect.value = kind;
    modeSelect.disabled = !!session || pending;
    modeLabel.textContent = mode.label;
    progressBar.parentElement.hidden = stopwatch;
    roundInfo.hidden = stopwatch;
    timerMascot.style.setProperty("--timer-fill", stopwatch ? "0%" :
      `${Math.min(100, Math.max(0, milliseconds / Math.max(1, duration) * 100))}%`);
    btnStart.disabled = pending || isRunning;
    btnStart.textContent = session?.status === "paused" ? (learning(session) ? "继续学习" : "继续休息") :
      kind === "focus" ? "开始专注" : kind === "stopwatch" ? "开始计时" : "开始休息";
    for (const preset of document.querySelectorAll("[data-focus-minutes]")) {
      preset.setAttribute("aria-pressed", Number(preset.dataset.focusMinutes) === focusMinutes);
    }
    btnPause.disabled = pending || !isRunning;
    finishButton.disabled = pending || !session;
    document.body.classList.toggle("running", isRunning);
    document.body.classList.toggle("paused", session?.status === "paused");
    document.body.classList.toggle("long-break-mode", isLongBreak);
    document.body.classList.toggle("break-mode", kind === "shortBreak");
    document.body.classList.toggle("done", now < celebratingUntil);
    if (visibleSecond !== totalSeconds) {
      visibleSecond = totalSeconds;
      updateDisplay();
    }
    const miniText = session
      ? `${timerDisplay.textContent} · ${isRunning ? mode.label : "已暂停"}`
      : "返回自习室";
    if (navigationTimer.textContent !== miniText) navigationTimer.textContent = miniText;
    updateRoundInfo();
    const plant = state.plants.find(item => item.id === (session ? session.plantId : state.selectedPlant));
    plantPreview.hidden = !plant;
    if (plant) {
      const extra = session ? Math.floor(StudyData.elapsed(session, now) / 1000) : 0;
      const progress = StudyData.plantProgress(plant, extra);
      const name = StudyData.species[plant.species].name;
      const next = ["发芽", "长成幼苗", "长出花苞或小树冠", "成熟"][progress.index];
      const stageText = progress.remaining
        ? `${name}还差 ${prettyTime(progress.remaining)} 就${next}。`
        : `${name}已经长成，结束学习后就能在花园里看到。`;
      if (plantPreview.textContent !== stageText) plantPreview.textContent = stageText;
    }
  }

  function accept(next) {
    if (state && next.revision <= state.revision) return;
    const previousTasks = JSON.stringify(tasks);
    const previousTaskId = activeTaskId;
    state = next;
    tasks = state.tasks;
    if (state.active) activeTaskId = state.active.taskId;
    if (activeTaskId && !tasks.some(task => task.id === activeTaskId && !task.done)) activeTaskId = null;
    if (previousTasks !== JSON.stringify(tasks) || previousTaskId !== activeTaskId || !taskList.children.length) renderTasks();
    displayStats(Date.now());
    visibleSecond = -1;
    redraw();
    window.dispatchEvent(new CustomEvent("study:state", { detail: state }));
  }

  async function refresh() {
    if (refreshPending) return;
    refreshPending = true;
    try {
      let { state: snapshot } = await StudyData.read();
      const active = snapshot.active;
      const departure = departureFor(active);
      if (departure !== null) {
        snapshot = (await StudyData.write(draft => pauseAfterDeparture(draft, active, departure))).state;
        if (snapshot.active?.status === "paused") {
          statusMessage.textContent = "离开自习室后已暂停，回来时可以继续。";
        }
      }
      accept(snapshot);
      tickClock();
    } catch {
      statusMessage.textContent = "暂时无法读取本地存档，请确认浏览器允许本站保存数据。";
      window.dispatchEvent(new Event("study:unavailable"));
    } finally {
      refreshPending = false;
    }
  }

  async function save(action) {
    try {
      const saved = await StudyData.write(action);
      accept(saved.state);
      return saved.result;
    } catch (error) {
      statusMessage.textContent = error.name === "QuotaExceededError" ? "浏览器存储空间不足，保存未完成。" :
        error.name === "Error" ? error.message : "保存未完成，原有记录仍保留。";
      return null;
    }
  }

  async function command(action, onSaved) {
    if (!state || pending) return;
    pending = true;
    redraw();
    try {
      const result = await save(action);
      if (result) onSaved?.(result);
    } finally {
      pending = false;
      redraw();
    }
  }

  function start() {
    if (!state || pending || document.body.dataset.page !== "study" || state.active?.status === "running") return;
    const kind = modeSelect.value;
    const taskId = activeTaskId;
    startingLearning = learning({ kind });
    window.dispatchEvent(new Event("study:lockchange"));
    return command(draft => StudyData.start(draft, {
      kind, taskId, ownerId: pageId, durationMs: modes[kind].minutes() * 60000, now: Date.now(), id: StudyData.id(),
    }), record => {
      if (document.hidden && learning(record)) {
        leaveStudy();
        return;
      }
      if (record.kind.endsWith("Break")) statusMessage.textContent = "休息一下吧。☕";
      else showQuote();
    }).finally(() => {
      startingLearning = false;
      window.dispatchEvent(new Event("study:lockchange"));
    });
  }

  function pause() {
    if (!state?.active || pending) return;
    const id = state.active.id;
    if (StudyData.remaining(state.active, Date.now()) === 0) return complete(true);
    return command(draft => {
      StudyData.pause(draft, id, Date.now());
      return true;
    }, () => { statusMessage.textContent = ""; });
  }

  function complete(expired = false) {
    const session = state?.active;
    if (!session || pending) return;
    const seconds = Math.floor(StudyData.elapsed(session, Date.now()) / 1000);
    const now = Date.now();
    const isStudy = session.kind === "focus" || session.kind === "stopwatch";
    const longPrefix = seconds * 1000 >= StudyData.maxDuration ? "本次计时异常长，请核对实际学习时长。\n" : "";
    if (!expired && isStudy && !confirm(`${longPrefix}确认结束并记录 ${prettyTime(seconds)}？`)) return;
    return command(draft => StudyData.finish(draft, session.id, now, { expired, confirmedLong: !expired }), result => {
      if (result.seconds) {
        celebratingUntil = Date.now() + 900;
        const message = result.matured ? `${StudyData.species[result.plant].name}成熟了！` : "";
        statusMessage.textContent = `已记录 ${prettyTime(result.seconds)}，获得 ${result.coins} 枚金币。${message}`;
        showNotification("学习已记录", statusMessage.textContent);
      } else {
        statusMessage.textContent = isStudy ? "已结束，未产生学习记录。" : "休息结束，可以开始专注了。";
      }
      playBeep(isStudy ? "focus" : "break");
    });
  }

  function reset() {
    const session = state?.active;
    if (!state || (session && !confirm("重置会丢弃本次尚未结算的时间，确定重置？"))) return;
    return command(draft => {
      if (session) StudyData.discard(draft, session.id);
      else if (!draft.active) {
        draft.round = 1;
        draft.nextMode = "focus";
      }
      return true;
    }, () => { statusMessage.textContent = "已重置，可以开始新的专注。"; });
  }

  function tickClock() {
    if (!state) return;
    const now = Date.now();
    if (new Date(now).toDateString() !== statsDate) displayStats(now);
    const session = state.active;
    if (departureFor(session) !== null) {
      refresh();
      return;
    }
    if (!pending && session?.status === "running" && StudyData.remaining(session, now) === 0) {
      complete(true);
      return;
    }
    redraw(now);
  }

  modeSelect.addEventListener("change", () => {
    const kind = modeSelect.value;
    save(draft => { if (!draft.active) draft.nextMode = kind; });
  });
  StudyData.subscribe(refresh);
  window.addEventListener("focus", refresh);
  window.addEventListener("pageshow", refresh);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) leaveStudy();
    else refresh();
  });
  window.addEventListener("pagehide", leaveStudy);
  window.addEventListener("storage", event => { if (event.key === departureKey) refresh(); });
  setInterval(tickClock, 250);
  btnStart.disabled = true;
  refresh();

  return { start, pause, complete, reset, redraw, save, navigationLocked, current: () => state, active: () => state?.active };
})();

function prettyTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return minutes ? `${minutes} 分 ${remainder} 秒` : `${remainder} 秒`;
}

function startTimer() { return StudyClock.start(); }
function pauseTimer() { return StudyClock.pause(); }
function finishTimer() { return StudyClock.complete(); }
function resetTimer() { return StudyClock.reset(); }

async function addTask() {
  const text = taskInput.value.trim().slice(0, 60);
  if (!text) return;
  const id = StudyData.id();
  const saved = await StudyClock.save(state => {
    state.tasks.push({ id, text, done: false });
    return true;
  });
  if (saved) {
    taskInput.value = "";
    taskInput.focus();
  }
}

function toggleTask(id) {
  return StudyClock.save(state => {
    const task = state.tasks.find(item => item.id === id);
    if (task) task.done = !task.done;
  });
}

function deleteTask(id) {
  return StudyClock.save(state => { state.tasks = state.tasks.filter(item => item.id !== id); });
}

function editTask(id) {
  const task = tasks.find(item => item.id === id);
  if (!task) return;
  const text = prompt("修改任务内容", task.text)?.trim().slice(0, 60);
  if (!text) return;
  return StudyClock.save(state => {
    const saved = state.tasks.find(item => item.id === id);
    if (saved) saved.text = text;
  });
}
