(() => {
  const scene = document.getElementById("room-scene");
  const title = document.getElementById("room-title");
  const characterSelect = document.getElementById("room-character");
  const chime = document.getElementById("roomChime");
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const themes = {
    strawberry: {
      label: "草莓甜心屋",
      color: "#fff0f5",
      views: { front: "strawberry-front", iso: "strawberry-iso", garden: "shared-garden" },
    },
    cloud: {
      label: "云朵梦境屋",
      color: "#f0f8ff",
      views: { front: "cloud-front", iso: "cloud-iso", garden: "shared-garden" },
    },
    rose: {
      label: "玫瑰兔兔屋",
      color: "#fff2e6",
      views: { front: "strawberry-front", iso: "strawberry-iso", garden: "shared-garden" },
    },
    kuromi: { label: StudyArt.roomSamples.kuromi.name, color: "#f5edf8", composite: true },
    pompompurin: { label: StudyArt.roomSamples.pompompurin.name, color: "#fff3dc", composite: true },
  };
  const characters = {
    kitty: { label: "凯蒂猫", templateId: "room-character-kitty", room: "strawberry" },
    cinnamoroll: { label: "玉桂狗", templateId: "room-character-cinnamoroll", room: "cloud" },
    melody: { label: "美乐蒂", templateId: "room-character-cinnamoroll", room: "rose" },
    kuromi: { label: "库洛米", room: "kuromi" },
    pompompurin: { label: "布丁狗", room: "pompompurin" },
  };
  const characterKey = "studyRoom.character";
  const chimeKey = "studyRoom.chime";
  const fallback = scene.firstElementChild;
  let characterId = readChoice(characterKey, characters, "kitty");
  const gardens = { meadow: "初始花园", bridge: "桥畔庭院", stars: "星灯花园" };
  const gardenKey = "studyRoom.gardenLook";
  let gardenId = readChoice(gardenKey, gardens, "meadow");
  let viewId = "front";

  function readPreference(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function readChoice(key, choices, defaultValue) {
    const value = readPreference(key);
    return Object.hasOwn(choices, value) ? value : defaultValue;
  }

  function savePreference(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Keep the current view usable when preference storage is unavailable.
    }
  }

  function renderScene() {
    const character = characters[characterId];
    const themeId = character.room;
    const theme = themes[themeId];
    const composite = theme.composite && viewId !== "garden";
    const viewTemplate = viewId === "garden" ? "shared-garden" : theme.views?.[viewId];
    const template = document.getElementById(viewTemplate);
    const content = composite ? document.createElement("div") : template?.content.cloneNode(true);
    const art = composite ? content : content?.querySelector(".room-art");
    if (composite) {
      art.className = `room-art room-${viewId} room-composite`;
      art.setAttribute("role", "group");
      art.setAttribute("aria-label", `${character.label}的${theme.label}`);
    }
    const anchor = art?.querySelector(".room-character-anchor");
    const characterTemplate = document.getElementById(character.templateId);
    if (anchor) {
      if (characterTemplate) {
        anchor.append(characterTemplate.content.cloneNode(true));
        art.setAttribute("role", "group");
        art.setAttribute("aria-label", `${theme.label} · ${art.getAttribute("aria-label")}`);
        anchor.removeAttribute("aria-hidden");
        anchor.setAttribute("role", "button");
        anchor.setAttribute("aria-label", `和${character.label}打招呼`);
        anchor.tabIndex = 0;
      } else {
        anchor.classList.add("room-character-fallback");
      }
    }
    if (document.body.dataset.theme !== themeId) {
      document.body.dataset.theme = themeId;
      themeColor.content = theme.color;
      renderWeeklyChart();
    }
    scene.dataset.theme = themeId;
    scene.dataset.character = characterId;
    scene.dataset.view = viewId;
    scene.dataset.garden = gardenId;
    characterSelect.closest(".room-choices").hidden = viewId === "garden";
    scene.replaceChildren(content ?? fallback);
    if (art) StudyArt.placeRoom(art, viewId === "garden" ? gardenId : themeId, viewId);
    StudyArt.placeCharacter(scene);
    title.textContent = viewId === "garden" ? gardens[gardenId] : theme.label;
    scene.dispatchEvent(new CustomEvent("study:scenechange"));
  }

  function updatePhase() {
    const state = document.body.classList;
    const phase = [
      ["done", "done"],
      ["paused", "paused"],
      ["long-break-mode", "longBreak"],
      ["break-mode", "shortBreak"],
      ["running", "focus"],
    ].find(([className]) => state.contains(className));
    const next = phase?.[1] ?? "idle";
    if (scene.dataset.phase !== next) {
      scene.dataset.phase = next;
      StudyArt.placeCharacter(scene);
    }
  }

  chime.checked = readPreference(chimeKey) === "true";
  chime.addEventListener("change", () => savePreference(chimeKey, String(chime.checked)));
  characterSelect.value = characterId;
  characterSelect.addEventListener("change", () => {
    if (!Object.hasOwn(characters, characterSelect.value) || !StudyClock.current()?.owned.includes(characterSelect.value)) {
      characterSelect.value = characterId;
      return;
    }
    characterId = characterSelect.value;
    savePreference(characterKey, characterId);
    renderScene();
  });
  window.addEventListener("study:garden-look", event => {
    if (!Object.hasOwn(gardens, event.detail) || event.detail === gardenId) return;
    gardenId = event.detail;
    savePreference(gardenKey, gardenId);
    if (viewId === "garden") renderScene();
  });
  window.addEventListener("study:route", event => {
    const view = { study: "front", room: "iso", garden: "garden" }[event.detail];
    if (!view || view === viewId) return;
    viewId = view;
    renderScene();
  });

  window.addEventListener("study:state", () => {
    const selected = readChoice(characterKey, characters, "kitty");
    const allowed = StudyClock.current()?.owned.includes(selected) ? selected : "kitty";
    if (allowed === characterId) return;
    characterId = allowed;
    characterSelect.value = characterId;
    renderScene();
  });
  renderScene();
  updatePhase();
  const timerStateObserver = new MutationObserver(updatePhase);
  timerStateObserver.observe(document.body, { attributeFilter: ["class"] });
})();
