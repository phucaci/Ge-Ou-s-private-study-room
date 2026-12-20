(() => {
  const scene = document.getElementById("room-scene");
  const staticSetting = document.getElementById("roomReducedMotion");
  const systemReduced = matchMedia("(prefers-reduced-motion: reduce)");
  const preferenceKey = "studyRoom.reducedMotion";
  let randomTimer;
  let actionTimer;
  let generation = 0;
  let actionPriority = 0;
  let previousAction;
  const studyActions = [
    ["flip", 2800], ["write", 3200], ["drink", 2350], ["stretch", 1850], ["nod", 1700],
  ];

  function cancel() {
    generation += 1;
    clearTimeout(randomTimer);
    clearTimeout(actionTimer);
    actionPriority = 0;
    delete scene.dataset.action;
  }

  function canAnimate() {
    return ["study", "room", "garden"].includes(document.body.dataset.page) &&
      !document.hidden && !staticSetting.checked && !systemReduced.matches;
  }

  function planCompanionAction() {
    clearTimeout(randomTimer);
    const roomPreview = scene.dataset.view === "iso" && scene.dataset.phase === "idle";
    if (!canAnimate() || !scene.querySelector(".room-plush") || scene.dataset.view === "garden" ||
        (scene.dataset.phase !== "focus" && !roomPreview)) return;
    const token = generation;
    randomTimer = setTimeout(() => {
      if (token !== generation) return;
      const actions = scene.querySelector(".has-reading-pose") ? [...studyActions, ["read", 6500]] : studyActions;
      const choices = actions.filter(([action]) => action !== previousAction &&
        (action !== "drink" || scene.querySelector(".desk-mug")));
      const [action, duration] = choices[Math.floor(Math.random() * choices.length)];
      previousAction = action;
      play(action, duration, 1);
    }, 14000 + Math.random() * 26000);
  }

  function play(action, duration, priority) {
    if (!canAnimate() || !scene.querySelector(".room-plush") || actionPriority > priority) return;
    cancel();
    scene.dataset.action = action;
    actionPriority = priority;
    const token = generation;
    actionTimer = setTimeout(() => {
      if (token !== generation) return;
      cancel();
      planCompanionAction();
    }, duration);
  }

  function sync() {
    scene.dataset.motion = canAnimate() ? "on" : "off";
    document.body.classList.toggle("reduced-motion", staticSetting.checked);
    cancel();
    planCompanionAction();
  }

  try { staticSetting.checked = localStorage.getItem(preferenceKey) === "true"; } catch {}
  staticSetting.addEventListener("change", () => {
    try { localStorage.setItem(preferenceKey, String(staticSetting.checked)); } catch {}
    sync();
  });
  systemReduced.addEventListener("change", sync);
  document.addEventListener("visibilitychange", sync);
  scene.addEventListener("study:scenechange", sync);
  new MutationObserver(() => {
    sync();
    if (scene.dataset.phase === "done") play("celebrate", 720, 3);
    if (scene.dataset.phase === "shortBreak" && scene.querySelector(".desk-mug")) play("drink", 2350, 3);
  }).observe(scene, { attributeFilter: ["data-phase"] });
  scene.addEventListener("click", event => {
    if (event.target.closest(".room-character-anchor")) play("greet", 650, 2);
  });
  scene.addEventListener("keydown", event => {
    if (event.target.matches(".room-character-anchor") && ["Enter", " "].includes(event.key)) {
      event.preventDefault();
      play("greet", 650, 2);
    }
  });
  window.addEventListener("study:route", sync);
  sync();
})();
