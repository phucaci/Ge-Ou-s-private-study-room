(() => {
  const scene = document.getElementById("room-scene");
  const garden = document.getElementById("study-garden-controls");
  const shop = document.getElementById("study-shop-controls");
  const wallet = document.getElementById("study-wallet");
  const history = document.getElementById("study-history");
  const localeDate = new Intl.DateTimeFormat("zh-CN", { dateStyle: "short", timeStyle: "short" });
  const gardenLooks = [["meadow", "初始花园"], ["bridge", "桥畔庭院"], ["stars", "星灯花园"]];
  const preferenceKeys = [
    "studyRoom.gardenLook", "studyRoom.character", "studyRoom.view", "studyRoom.chime", "studyRoom.reducedMotion",
    "focusMinutes", "breakMinutes", "longBreakMinutes", "dailyGoal", "ambientPreference",
  ];
  let latest;
  let selectedPlot;
  let shopCategory = "characters";
  let furnitureRoom;
  let displayedRoom;
  const furnishings = document.getElementById("room-furnishings");

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function button(label, action, disabled = false) {
    const node = element("button", label);
    node.type = "button";
    node.disabled = disabled;
    node.addEventListener("click", async () => {
      node.disabled = true;
      try { await action(); }
      finally { if (node.isConnected) node.disabled = disabled; }
    });
    return node;
  }

  function picker(label, options, selected) {
    const wrapper = element("label", label);
    const select = element("select");
    for (const [value, text] of options) {
      const option = element("option", text);
      option.value = value;
      select.append(option);
    }
    if ([...select.options].some(option => option.value === selected)) select.value = selected;
    wrapper.append(select);
    return { wrapper, select };
  }

  async function commit(panel, success, mutation) {
    const status = document.getElementById(`${panel}-panel-message`);
    status.textContent = "正在保存……";
    try {
      await StudyData.write(mutation);
      status.textContent = success;
    } catch (error) {
      status.textContent = error.name === "Error" ? error.message : "保存未完成，请稍后重试。";
    }
  }

  function plantPortrait(id) {
    const image = element("img", undefined, "study-plant-portrait");
    image.src = `./assets/studio/portrait-${id}.webp`;
    image.alt = "";
    image.loading = "lazy";
    image.onerror = () => image.remove();
    return image;
  }

  function drawGarden(state) {
    const looks = picker("花园外观", gardenLooks, scene.dataset.garden);
    looks.select.addEventListener("change", () => window.dispatchEvent(
      new CustomEvent("study:garden-look", { detail: looks.select.value })));
    const studied = StudyData.totalStudySeconds(state);
    const nextLevel = StudyData.gardenLevels.find(level => studied < level.minutes * 60);
    const plots = Object.keys(StudyData.slots).filter(id => id.startsWith("garden-") && StudyData.slotAvailable(state, id));
    const occupied = state.plants.filter(plant => plots.includes(plant.placement));
    const summary = element("p", nextLevel
      ? `${plots.length - occupied.length} 个空位 · 再学习 ${prettyTime(nextLevel.minutes * 60 - studied)}，多开一个种植位。`
      : `${plots.length - occupied.length} 个空位。`);
    garden.replaceChildren(looks.wrapper, summary);
    const plant = occupied.find(item => item.placement === selectedPlot);
    if (plant) garden.append(plantCard(state, plant));
    else if (plots.includes(selectedPlot)) garden.append(seedCard(state, selectedPlot));
    else garden.append(element("p", "点花盆上的「＋」种一株，或点已经播种的盆查看成长。"));

    const collection = element("details", undefined, "garden-collection");
    collection.append(element("summary", "我的植物与图鉴"));
    const grid = element("div", undefined, "study-grid");
    for (const item of state.plants) grid.append(plantCard(state, item));
    if (!state.plants.length) grid.append(element("p", "你种的第一株植物会出现在这里。"));
    collection.append(grid);
    for (const [id, discovery] of Object.entries(state.dex)) {
      collection.append(element("p", `${StudyData.species[id].name} · 已养成 ${discovery.count} 株`));
    }
    garden.append(collection);
  }

  function seedCard(state, plot) {
    const card = element("section", undefined, "study-entry");
    const match = Object.entries(StudyData.species).filter(([, spec]) => spec.slotType === StudyData.slots[plot].type);
    const inBag = match.find(([id]) => state.seeds[id] > 0)?.[0];
    const selection = picker("想种什么？", match.map(([id, spec]) => {
      const count = state.seeds[id] ?? 0;
      return [id, `${spec.name} · ${spec.seedPrice ? (count ? `有 ${count} 包` : "需买种子") : "免费"}`];
    }), inBag);
    const portrait = element("div");
    const timing = element("p");
    const sow = button("种下", () => {
      const id = StudyData.id();
      const speciesId = selection.select.value;
      return commit("garden", `${StudyData.species[speciesId].name}种好了。`, draft => StudyData.plantSeed(draft, speciesId, plot, id));
    });
    const shopLink = element("a", "去买种子");
    shopLink.href = "#/shop";
    shopLink.addEventListener("click", () => { shopCategory = "plants"; drawShop(state); });
    const showSeed = () => {
      const id = selection.select.value;
      const spec = StudyData.species[id];
      portrait.replaceChildren(plantPortrait(id));
      timing.textContent = `学习满 ${spec.milestones[3]} 分钟就会长成。`;
      sow.disabled = !!spec.seedPrice && !state.seeds[id];
      shopLink.hidden = !sow.disabled;
    };
    selection.select.addEventListener("change", showSeed);
    showSeed();
    card.append(element("h3", StudyData.slots[plot].name), selection.wrapper, portrait, timing, sow, shopLink);
    return card;
  }

  function plantCard(state, plant) {
    const card = element("section", undefined, "study-entry");
    const spec = StudyData.species[plant.species];
    const stage = StudyData.plantProgress(plant);
    const chosen = (state.active ? state.active.plantId : state.selectedPlant) === plant.id;
    card.append(element("h3", spec.name), plantPortrait(plant.matureAt ? plant.species : "sprout"),
      element("p", `${StudyData.plantStages[stage.index]} · ${StudyData.slots[plant.placement]?.name ?? "收藏"}`));
    const meter = element("progress");
    meter.max = plant.target;
    meter.value = plant.growth;
    meter.setAttribute("aria-label", `${spec.name}成长进度`);
    card.append(meter, element("p", `已培育 ${prettyTime(plant.growth)}，共需 ${prettyTime(plant.target)}。`));
    if (!plant.matureAt) {
      card.append(element("p", `距下一阶段还有 ${prettyTime(stage.remaining)}。`),
        button(chosen ? "正在培育这株" : "下次学习培育这株", () => commit("garden", `下次学习会培育${spec.name}。`, draft =>
          StudyData.selectPlant(draft, plant.id)), !!state.active || chosen));
      if (state.active && !chosen) card.append(element("p", "先结束这轮学习，就能更换培育目标。"));
      return card;
    }
    const positions = [["", "收进收藏"], ...Object.entries(StudyData.slots)
      .filter(([id, entry]) => entry.type === spec.slotType && StudyData.slotAvailable(state, id) &&
        !state.plants.some(other => other.id !== plant.id && other.placement === id))
      .map(([id, entry]) => [id, entry.name])];
    const place = picker("搬到", positions, plant.placement ?? "");
    card.append(place.wrapper, button("移动", () => commit("garden", "已经搬好了。", draft =>
      StudyData.placePlant(draft, plant.id, place.select.value))));
    return card;
  }

  function drawShop(state) {
    const coin = element("img", undefined, "study-coin-icon");
    coin.src = "./assets/studio/coin-facepalm.svg";
    coin.alt = "";
    coin.width = coin.height = 26;
    wallet.setAttribute("aria-label", `${state.wallet.coins} 枚金币`);
    wallet.replaceChildren(coin, document.createTextNode(` ${state.wallet.coins}`));
    const tabs = element("div", undefined, "shop-tabs");
    const grid = element("div", undefined, "study-grid");
    for (const [id, title] of [["characters", "角色"], ["plants", "植物"], ["furniture", "家具"]]) {
      const tab = button(title, () => { shopCategory = id; drawShop(state); shop.querySelector('[aria-pressed="true"]').focus(); });
      tab.setAttribute("aria-pressed", id === shopCategory);
      tabs.append(tab);
    }
    if (shopCategory === "characters") {
      for (const [id, item] of Object.entries(StudyData.items).filter(([, item]) => item.type === "character" && !item.retired)) {
        const owned = state.owned.includes(id);
        const card = element("section", undefined, "study-entry");
        card.append(element("h3", `${item.icon} ${item.name}`));
        const sample = StudyArt.roomSamples[id];
        if (sample) card.append(roomSample(id, item.name, sample));
        if (owned) card.append(element("p", item.price ? "已拥有" : "免费"));
        else {
          if (item.bundleRoom) card.append(element("p", "含专属房间和三件家具"));
          card.append(button(`解锁 · ${item.price} 金币`, () => commit("shop", "", draft =>
            StudyData.buy(draft, id, StudyData.id(), Date.now())), state.wallet.coins < item.price));
        }
        grid.append(card);
      }
    } else if (shopCategory === "plants") {
      for (const [id, spec] of Object.entries(StudyData.species).filter(([, spec]) => spec.seedPrice)) {
        const card = element("section", undefined, "study-entry");
        card.append(element("h3", `${spec.name}种子`), plantPortrait(id),
          element("p", `学习 ${spec.milestones[3]} 分钟成熟 · 已有 ${state.seeds[id] ?? 0} 包`),
          button(`买一包 · ${spec.seedPrice} 金币`, () => {
            const order = StudyData.id();
            return commit("shop", `买到一包${spec.name}种子，去花园种下吧。`, draft => StudyData.buySeed(draft, id, order));
          }, state.wallet.coins < spec.seedPrice));
        grid.append(card);
      }
    }
    if (shopCategory === "furniture") {
      const rooms = Object.entries(StudyData.roomFurniture).filter(([, value]) => !value.retired && !value.bundle);
      const field = picker("挑一个房间", rooms.map(([id, value]) => [id, value.name]),
        furnitureRoom ?? scene.dataset.theme);
      field.select.addEventListener("change", () => {
        furnitureRoom = field.select.value;
        drawShop(state);
        shop.querySelector("select").focus();
      });
      for (const [id, item] of furnitureFor(field.select.value)) {
        const card = element("section", undefined, "study-entry");
        const image = furnitureImage(item, "furniture-preview");
        const preview = element("div", undefined, "furniture-image-wrap");
        const unavailable = element("small", "预览图暂不可用");
        unavailable.hidden = true;
        image.addEventListener("error", () => {
          if (!item.art && !image.src.endsWith("-front.webp")) {
            image.src = `./assets/studio/${item.room}-${item.type}-front.webp`;
            return;
          }
          image.hidden = true;
          unavailable.hidden = false;
        });
        preview.append(image, unavailable);
        card.append(element("h3", item.name), preview);
        if (state.owned.includes(id)) card.append(element("p", "已拥有 · 去房间摆放"));
        else card.append(button(`购买 · ${item.price} 金币`, () => commit("shop", `${item.name}买好了，去房间摆上吧。`,
          draft => StudyData.buy(draft, id, StudyData.id(), Date.now())), state.wallet.coins < item.price));
        grid.append(card);
      }
      shop.replaceChildren(tabs, field.wrapper, grid);
      return;
    }
    shop.replaceChildren(tabs, grid);
  }

  function roomSample(id, characterName, sample) {
    const details = element("details", undefined, "shop-room-sample");
    const frame = element("div", undefined, "shop-room-sample-frame");
    const room = element("img", undefined, "shop-room-sample-background");
    frame.append(room);
    const plush = id === "melody" ? element("img", undefined, "shop-room-sample-plush") : null;
    if (plush) {
      plush.alt = "";
      frame.append(plush);
    }
    const field = picker("视角", [["front", "正面"], ["iso", "斜俯视"]], "front");
    const furniture = element("ul", undefined, "shop-room-sample-furniture");
    const furnitureImages = Object.entries(StudyData.roomFurniture[id]?.bundle ?? {}).map(([kind, name]) => {
      const item = element("li");
      const image = element("img");
      image.alt = "";
      image.width = image.height = 400;
      item.append(image, element("span", name));
      furniture.append(item);
      return [kind, image];
    });
    function showView() {
      const view = field.select.value;
      frame.dataset.view = view;
      room.alt = `${characterName}的${sample.name} · ${field.select.selectedOptions[0].textContent}`;
      room.src = `./assets/studio/${sample[view]}.webp`;
      if (plush) plush.src = `./assets/studio/${id}-${view}.webp`;
      for (const [kind, image] of furnitureImages) {
        image.src = `./assets/studio/${id}-preview-${kind}-${view}.webp`;
      }
    }
    details.addEventListener("toggle", () => {
      if (details.open && !room.hasAttribute("src")) showView();
    });
    field.select.addEventListener("change", showView);
    details.append(element("summary", sample.name), frame, field.wrapper);
    if (furnitureImages.length) details.append(furniture);
    return details;
  }

  function furnitureFor(room) {
    return Object.entries(StudyData.items).filter(([, item]) => item.room === room);
  }

  function furnitureImage(item, className) {
    const image = element("img", undefined, className);
    const view = className === "furniture-preview" ? "iso" : scene.dataset.view;
    const name = item.art ? `cabinet-${item.art}` : `${item.room}-${item.bundled ? "preview-" : ""}${item.type}-${view}`;
    image.src = `./assets/studio/${name}.webp`;
    image.dataset.room = item.room;
    image.dataset.furniture = item.type;
    image.alt = "";
    return image;
  }

  function drawFurnishings(state) {
    const theme = scene.dataset.theme;
    if (displayedRoom !== theme) {
      document.getElementById("room-panel-message").textContent = "";
      displayedRoom = theme;
    }
    const owned = furnitureFor(theme).filter(([id]) => state.owned.includes(id));
    const fields = Object.entries(StudyData.roomDisplaySlots).map(([slot, name]) => {
      const options = owned.filter(([, item]) => item.type === slot).map(([id, item]) => [id, item.name]);
      const field = picker(name, [["", "无"], ...options], state.rooms[theme]?.[slot] ?? "");
      field.select.addEventListener("change", () => {
        const selected = field.select.value;
        void commit("room", selected ? `摆上了${StudyData.items[selected].name}。` : `${name}已收进收藏。`, draft =>
          StudyData.placeFurniture(draft, theme, slot, selected));
      });
      return field.wrapper;
    });
    const link = button("看看这个房间的家具", () => {
      shopCategory = "furniture";
      furnitureRoom = theme;
      drawShop(state);
      window.dispatchEvent(new CustomEvent("study:navigate", { detail: "shop" }));
    });
    furnishings.replaceChildren(...fields);
    if (!StudyData.roomFurniture[theme]?.bundle) furnishings.append(link);
  }

  function drawHistory(state) {
    const total = state.history.reduce((sum, entry) => sum + entry.seconds, 0);
    const today = state.history.filter(entry => new Date(entry.finishedAt).toDateString() === new Date().toDateString())
      .reduce((sum, entry) => sum + entry.seconds, 0);
    const counts = element("p", `今日有效学习 ${prettyTime(today)} · 累计 ${prettyTime(total)}`);
    const list = element("ol", undefined, "study-list");
    if (!state.history.length) list.append(element("li", "还没有可按秒统计的学习记录。"));
    for (const entry of [...state.history].reverse()) {
      list.append(element("li", `${localeDate.format(new Date(entry.finishedAt))} · ${entry.kind === "focus" ? "番茄钟" : "正向计时"} · ${prettyTime(entry.seconds)} · ${entry.coins} 枚金币`));
    }
    history.replaceChildren(counts, list);
  }

  function drawScene(state) {
    const art = scene.querySelector(".room-art");
    if (!art) return;
    art.querySelectorAll(".study-card-item, .garden-plots, .room-furniture, .room-cabinet").forEach(item => item.remove());
    const gardenView = scene.dataset.view === "garden";
    const theme = scene.dataset.theme;
    if (!gardenView) {
      for (const slot of Object.keys(StudyData.roomDisplaySlots)) {
        const item = StudyData.items[state.rooms[theme]?.[slot]];
        if (item?.room === theme) art.append(furnitureImage(item, slot === "cabinet" ? "room-cabinet" : "room-furniture"));
      }
    }
    if (gardenView) {
      const plots = element("div", undefined, "garden-plots");
      for (const [id, slot] of Object.entries(StudyData.slots)) {
        if (!id.startsWith("garden-") || !StudyData.slotAvailable(state, id)) continue;
        const spot = element("div", undefined, "garden-plot");
        spot.dataset.slot = id;
        spot.dataset.type = slot.type;
        const plant = state.plants.find(item => item.placement === id);
        const label = plant ? StudyData.species[plant.species].name : "＋ 种一株";
        const control = button(label, () => {
          selectedPlot = id;
          drawGarden(state);
          const card = garden.querySelector(".study-entry");
          card.querySelector("select, button:not(:disabled)")?.focus();
          card.scrollIntoView({ block: "nearest" });
        });
        control.setAttribute("aria-label", `${slot.name} · ${label}`);
        const pot = element("span", undefined, "garden-planter");
        pot.setAttribute("aria-hidden", "true");
        const rim = element("span", undefined, "garden-planter-rim");
        rim.setAttribute("aria-hidden", "true");
        control.className = "garden-plot-control";
        control.replaceChildren(element("span", plant ? label : "＋", "garden-plot-caption"));
        control.title = plant ? label : "种一株";
        spot.append(pot, rim, control);
        spot.classList.toggle("planted", !!plant);
        plots.append(spot);
      }
      art.append(plots);
    }
    for (const plant of state.plants) {
      if (!plant.placement) continue;
      const stage = StudyData.plantProgress(plant).index;
      if (!stage && !gardenView) continue;
      const item = element("span", undefined, "study-card-item garden-plant-art");
      item.dataset.growthStage = stage;
      item.dataset.plantSize = StudyData.species[plant.species].slotType;
      if (!stage) item.classList.add("garden-seed-dot");
      const sprite = element("img");
      sprite.src = `./assets/studio/plant-${stage === 4 ? plant.species : "sprout"}.webp`;
      sprite.alt = "";
      sprite.onerror = () => item.replaceChildren(StudyData.species[plant.species].icon);
      if (stage) item.append(sprite);
      item.setAttribute("aria-hidden", "true");
      if (gardenView && plant.placement.startsWith("garden-")) {
        art.querySelector(`[data-slot="${plant.placement}"]`)?.append(item);
      } else if (!gardenView && plant.placement === `${theme}:room-plant`) {
        item.dataset.position = "room-plant";
        art.append(item);
      }
    }
  }

  function render(state) {
    latest = state;
    for (const option of document.getElementById("room-character").options) {
      option.hidden = option.disabled = !state.owned.includes(option.value);
    }
    drawScene(state);
    drawFurnishings(state);
    drawGarden(state);
    drawShop(state);
    drawHistory(state);
  }

  window.addEventListener("study:state", event => render(event.detail));
  scene.addEventListener("study:scenechange", () => {
    if (latest) {
      drawScene(latest);
      drawFurnishings(latest);
      if (scene.dataset.view === "garden") drawGarden(latest);
    }
  });
  if (StudyClock.current()) render(StudyClock.current());
  document.getElementById("study-export").addEventListener("click", async () => {
    if (!latest) return;
    const status = document.getElementById("backup-panel-message");
    try {
      const { state } = await StudyData.read();
      const preferences = Object.fromEntries(preferenceKeys.map(key => [key, localStorage.getItem(key)]));
      const blob = new Blob([JSON.stringify({ format: "study-room", state: { ...state, active: null }, preferences }, null, 2)],
        { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = element("a");
      link.href = url;
      link.download = "欧小鸽の私人自习室备份.json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      status.textContent = state.active ? "备份已导出，包含已结算的学习记录。" : "备份已导出。";
    } catch {
      status.textContent = "暂时无法导出备份，可稍后重试。";
    }
  });
  document.getElementById("study-undo-import").addEventListener("click", async () => {
    if (!confirm("将当前记录和导入前的记录互换，确定继续？")) return;
    const status = document.getElementById("backup-panel-message");
    try {
      await StudyData.undoImport();
      status.textContent = "已恢复导入前的存档。";
    } catch (error) {
      status.textContent = error.name === "Error" ? error.message : "未能恢复，现有记录保持。";
    }
  });
  const importInput = document.getElementById("study-import");
  document.getElementById("study-import-button").addEventListener("click", () => importInput.click());
  importInput.addEventListener("change", async event => {
    const file = event.target.files[0];
    if (!file) return;
    const status = document.getElementById("backup-panel-message");
    try {
      const backup = JSON.parse(await file.text());
      if (backup.format !== "study-room") throw new Error("请选择自习室导出的备份文件。");
      if (!confirm("导入备份会替换当前存档，包括阅读和单词记录，确定继续？")) return;
      await StudyData.write((draft, store) => StudyData.importBackup(draft, backup.state, store));
      if (backup.preferences && typeof backup.preferences === "object") {
        for (const key of preferenceKeys) {
          const value = backup.preferences[key];
          if (value === null) localStorage.removeItem(key);
          else if (typeof value === "string" && value.length <= 100) localStorage.setItem(key, value);
        }
      }
      status.textContent = "备份已导入。刷新页面可载入备份中的界面偏好。";
    } catch (error) {
      status.textContent = error instanceof SyntaxError ? "文件不是有效的备份，原有记录仍保留。" :
        error.name === "Error" ? error.message : "未能导入文件。";
    } finally {
      event.target.value = "";
    }
  });
})();
