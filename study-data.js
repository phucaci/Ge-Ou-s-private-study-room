const StudyData = (() => {
  const species = {
    daisy: { name: "小雏菊", milestones: [5, 10, 18, 25], slotType: "pot", icon: "🌼" },
    tulip: { name: "郁金香", milestones: [5, 10, 18, 25], slotType: "pot", icon: "🌷" },
    pine: { name: "松树", milestones: [5, 10, 18, 25], slotType: "tree", icon: "🌲" },
    heart: { name: "爱心树", milestones: [7, 14, 25, 35], slotType: "tree", icon: "💗", seedPrice: 8 },
    cloud: { name: "云朵树", milestones: [9, 18, 30, 45], slotType: "tree", icon: "☁️", seedPrice: 8 },
    lavender: { name: "薰衣草", milestones: [6, 12, 20, 30], slotType: "pot", icon: "🪻", seedPrice: 5 },
    peach: { name: "蜜桃树", milestones: [8, 16, 28, 40], slotType: "tree", icon: "🍑", seedPrice: 10 },
    sunflower: { name: "向日葵", milestones: [5, 10, 18, 25], slotType: "pot", icon: "🌻" },
    berry: { name: "小草莓", milestones: [6, 12, 22, 30], slotType: "pot", icon: "🍓", seedPrice: 5 },
    apple: { name: "苹果树", milestones: [8, 16, 28, 40], slotType: "tree", icon: "🍎", seedPrice: 9 },
  };
  const roomFurniture = {
    strawberry: { name: "草莓甜心屋", cabinets: ["草莓玻璃柜", "奶油三斗柜"], table: "草莓奶霜边几", stool: "莓果布丁软凳" },
    cloud: { name: "云朵梦境屋", cabinets: ["星夜陈列柜", "蓝云矮柜"], table: "月白双层边几", stool: "星点云蓝软凳" },
    honey: { name: "蜂蜜小熊屋", cabinets: ["蜂蜜玻璃柜", "橡木三斗柜"], table: "蜂蜜橡木边几", stool: "焦糖蜂巢软凳", retired: true },
    rose: { name: "玫瑰兔兔屋", cabinets: ["玫瑰玻璃柜", "花瓣收纳柜"], table: "蔷薇花托边几", stool: "玫瑰花蕊软凳" },
    kuromi: { name: "紫月夜读屋", bundle: { cabinet: "紫月藏书柜", "side-table": "月影双层边几", stool: "暮紫绒面凳" } },
    pompompurin: { name: "焦糖布丁屋", bundle: { cabinet: "焦糖甜点柜", "side-table": "焦糖滴边几", stool: "布丁软凳" } },
  };
  const roomDisplaySlots = { cabinet: "柜子", "side-table": "边几", stool: "软凳" };
  const roomBundlePrice = 80;
  const items = {
    kitty: { name: "凯蒂猫", type: "character", price: 0, icon: "🎀" },
    cinnamoroll: { name: "玉桂狗", type: "character", price: 0, icon: "☁️" },
    bear: { name: "奶油小熊", type: "character", price: 60, icon: "🧸", retired: true },
    melody: { name: "美乐蒂", type: "character", price: 80, icon: "🌷" },
    kuromi: { name: "库洛米", type: "character", icon: "🌙", price: roomBundlePrice, bundleRoom: "kuromi" },
    pompompurin: { name: "布丁狗", type: "character", icon: "🍮", price: roomBundlePrice, bundleRoom: "pompompurin" },
    "pink-bow": { name: "草莓蝴蝶结", type: "clothing", price: 40, icon: "🎀" },
    "blue-desk": { name: "蓝白书桌", type: "desk", price: 100, icon: "🪑" },
    "star-lamp": { name: "星星台灯", type: "lamp", price: 60, icon: "💡" },
    "cloud-cushion": { name: "云朵抱枕", type: "decor", price: 50, icon: "☁️" },
    ...Object.fromEntries(Object.entries(roomFurniture).flatMap(([room, { cabinets, table, stool, bundle }]) => bundle ?
      Object.entries(bundle).map(([type, name]) => [`${room}-${type}`, { name, type, room, bundled: true }]) : [
      ...cabinets.map((name, index) => {
        const art = index === 0 ? "display" : "drawers";
        return [`${room}-${art}`, { name, type: "cabinet", room, art, price: index === 0 ? 24 : 16 }];
      }),
      [`${room}-side-table`, { name: table, type: "side-table", room, price: 18 }],
      [`${room}-stool`, { name: stool, type: "stool", room, price: 12 }],
    ])),
  };
  const slots = {
    "garden-flower-1": { name: "花园左侧花盆", type: "pot" },
    "garden-flower-2": { name: "花园右侧花盆", type: "pot" },
    "garden-tree-1": { name: "花园树位", type: "tree" },
    "garden-flower-3": { name: "花径花盆", type: "pot", minutes: 20 },
    "garden-tree-2": { name: "桥畔树位", type: "tree", minutes: 45 },
    "garden-tree-3": { name: "星灯树位", type: "tree", minutes: 90 },
    "garden-flower-4": { name: "花盆 3", type: "pot" },
    "garden-flower-5": { name: "花盆 4", type: "pot" },
    "garden-flower-6": { name: "花盆 5", type: "pot" },
    "garden-flower-7": { name: "花盆 6", type: "pot" },
    "garden-tree-4": { name: "树位 2", type: "tree" },
    "strawberry:room-plant": { name: "草莓甜心屋盆栽位", type: "pot" },
    "cloud:room-plant": { name: "云朵梦境屋盆栽位", type: "pot" },
  };
  const gardenLevels = [
    { title: "初始小院", minutes: 0 },
    { title: "花径庭院", minutes: 20 },
    { title: "桥畔庭院", minutes: 45 },
    { title: "星灯庭院", minutes: 90 },
  ];
  const plantStages = ["种子", "发芽", "幼苗", "花苞或小树冠", "成熟"];
  const furnitureSlots = ["desk", "lamp", "decor", ...Object.keys(roomDisplaySlots)];
  const clockModes = ["focus", "stopwatch", "shortBreak", "longBreak"];
  const maxDuration = 12 * 60 * 60 * 1000;
  const bankSeconds = 60;
  const channel = typeof BroadcastChannel === "function" ? new BroadcastChannel("study-room-changes") : null;
  const listeners = new Set();
  let connection;

  function readLegacy(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  const emptyReading = () => ({ favorites: [], days: {} });
  const emptyEnglish = () => ({ newGoal: 10, reviewGoal: 20, words: {}, days: {}, custom: {} });

  function initialState() {
    const balance = readLegacy("coins", 0);
    const legacyStats = readLegacy("pomodoroStats", {});
    const legacyWeekly = readLegacy("weeklyStats", {});
    const legacy = {
      stats: legacyStats,
      weekly: legacyWeekly,
      streak: readLegacy("streakData", {}),
      pet: readLegacy("petState", null),
    };
    const oldTasks = readLegacy("tasks", []);
    return {
      version: 1,
      revision: 0,
      wallet: { coins: Number.isSafeInteger(balance) && balance >= 0 ? balance : 0, remainder: 0 },
      active: null,
      nextMode: "focus",
      round: 1,
      tasks: Array.isArray(oldTasks)
        ? oldTasks.filter(validTask).map(task => ({ ...task, id: String(task.id) }))
        : [],
      history: [],
      purchases: [],
      seedOrders: [],
      seeds: {},
      owned: ["kitty", "cinnamoroll"],
      equipped: {},
      rooms: { strawberry: {}, cloud: {} },
      plants: [],
      selectedPlant: null,
      dex: {},
      unlocked: [],
      readLetters: [],
      reading: emptyReading(),
      english: emptyEnglish(),
      legacy,
    };
  }

  function open() {
    if (!connection) {
      connection = new Promise((resolve, reject) => {
        const request = indexedDB.open("private-study-room", 1);
        request.onupgradeneeded = () => request.result.createObjectStore("state");
        request.onerror = () => reject(request.error);
        request.onblocked = () => reject(new Error("自习室存档正在被其他页面使用。"));
        request.onsuccess = () => {
          const database = request.result;
          database.onversionchange = () => {
            database.close();
            connection = undefined;
          };
          resolve(database);
        };
      }).catch(error => {
        connection = undefined;
        throw error;
      });
    }
    return connection;
  }

  async function transaction(change, readCheckpoint = false) {
    const database = await open();
    return new Promise((resolve, reject) => {
      const tx = database.transaction("state", change ? "readwrite" : "readonly");
      const store = tx.objectStore("state");
      const checkpoint = readCheckpoint ? store.get("before-import") : null;
      const request = store.get("room");
      let state;
      let result;
      let cause;
      request.onsuccess = () => {
        state = request.result ?? initialState();
        state.seedOrders ??= [];
        state.seeds ??= {};
        state.reading ??= emptyReading();
        state.english ??= emptyEnglish();
        if (!change) return;
        try {
          result = change(state, store, checkpoint?.result);
          state.revision += 1;
          store.put(state, "room");
        } catch (error) {
          cause = error;
          tx.abort();
        }
      };
      tx.onabort = () => reject(cause ?? tx.error ?? new Error("保存未完成。"));
      tx.oncomplete = () => {
        if (change) {
          channel?.postMessage(state.revision);
          for (const listener of listeners) listener();
        }
        resolve({ state, result });
      };
    });
  }

  channel?.addEventListener("message", () => {
    for (const listener of listeners) listener();
  });

  function remaining(session, now) {
    if (session.kind === "stopwatch") return null;
    return Math.max(0, session.durationMs - elapsed(session, now));
  }

  function elapsed(session, now) {
    const interval = session.status === "running" ? Math.max(0, now - session.runningSince) : 0;
    const value = session.elapsedMs + interval;
    return session.kind === "stopwatch" ? value : Math.min(session.durationMs, value);
  }

  function start(state, { kind, durationMs, taskId, now, id, ownerId }) {
    if (state.active) {
      if (state.active.status === "paused") {
        state.active.status = "running";
        state.active.runningSince = now;
        state.active.ownerId = ownerId;
      }
      return state.active;
    }
    if (!clockModes.includes(kind)) throw new Error("请选择有效的计时方式。");
    const plant = state.plants.find(item => item.id === state.selectedPlant && !item.matureAt);
    state.active = {
      id, kind, durationMs, taskId, ownerId, status: "running", startedAt: now, runningSince: now,
      elapsedMs: 0, plantId: kind === "focus" || kind === "stopwatch" ? plant?.id ?? null : null,
    };
    return state.active;
  }

  function pause(state, id, now) {
    const session = state.active;
    if (session?.id !== id || session.status !== "running") return;
    session.elapsedMs = elapsed(session, now);
    session.status = "paused";
    session.runningSince = null;
  }

  function finish(state, id, now, { expired = false, confirmedLong = false } = {}) {
    const session = state.active;
    if (!session || session.id !== id || state.history.some(entry => entry.id === id)) return null;
    if (expired && (session.status !== "running" || remaining(session, now) !== 0)) return null;
    const milliseconds = elapsed(session, now);
    if (session.kind === "stopwatch" && milliseconds > maxDuration && !confirmedLong) {
      throw new Error("本次正向计时超过 12 小时，请在结束前确认。");
    }
    const isStudy = session.kind === "focus" || session.kind === "stopwatch";
    const seconds = Math.floor(milliseconds / 1000);
    state.active = null;
    state.nextMode = session.kind === "stopwatch" ? "stopwatch" : "focus";
    if (!isStudy) return { kind: session.kind, coins: 0 };
    if (seconds === 0) return { kind: session.kind, coins: 0 };

    const bankTotal = state.wallet.remainder + seconds;
    const coins = Math.floor(bankTotal / bankSeconds);
    state.wallet.coins += coins;
    state.wallet.remainder = bankTotal % bankSeconds;
    const plant = state.plants.find(entry => entry.id === session.plantId && !entry.matureAt);
    let matured = false;
    if (plant) {
      plant.growth = Math.min(plant.target, plant.growth + seconds);
      if (plant.growth === plant.target) {
        plant.matureAt = now;
        const discovery = state.dex[plant.species] ?? { count: 0, firstAt: now };
        discovery.count += 1;
        state.dex[plant.species] = discovery;
        if (state.selectedPlant === plant.id) state.selectedPlant = null;
        matured = true;
      }
    }
    const finishedAt = expired ? Math.min(now, session.runningSince + session.durationMs - session.elapsedMs) : now;
    state.history.push({
      id, kind: session.kind, startedAt: session.startedAt, finishedAt, seconds,
      taskId: session.taskId, plantId: session.plantId, coins,
    });
    if (expired && session.kind === "focus") {
      const task = state.tasks.find(item => item.id === session.taskId);
      if (task) task.done = true;
      state.nextMode = state.round === 4 ? "longBreak" : "shortBreak";
      state.round = state.round === 4 ? 1 : state.round + 1;
    }
    return { kind: session.kind, seconds, coins, plant: plant?.species, matured };
  }

  function discard(state, id) {
    if (state.active?.id !== id) return;
    state.active = null;
    state.round = 1;
    state.nextMode = "focus";
  }

  function buy(state, id, purchaseId, now) {
    if (!Object.hasOwn(items, id)) throw new Error("此商品当前不可购买。");
    if (state.owned.includes(id) || state.purchases.some(purchase => purchase.id === purchaseId)) return;
    const item = items[id];
    if (item.bundled || item.retired || roomFurniture[item.room]?.retired) throw new Error("此商品当前不可购买。");
    if (state.wallet.coins < item.price) throw new Error("金币不足。");
    state.wallet.coins -= item.price;
    state.owned.push(id);
    if (item.bundleRoom) {
      const room = item.bundleRoom;
      state.rooms[room] ??= {};
      for (const slot of Object.keys(roomFurniture[room].bundle)) {
        const furnitureId = `${room}-${slot}`;
        if (!state.owned.includes(furnitureId)) state.owned.push(furnitureId);
        state.rooms[room][slot] ??= furnitureId;
      }
    }
    state.purchases.push({ id: purchaseId, itemId: id, coins: item.price, at: now });
  }

  function buySeed(state, speciesId, orderId) {
    const price = Object.hasOwn(species, speciesId) && species[speciesId].seedPrice;
    if (!price) throw new Error("这种种子可以在花园免费领取。");
    if (state.seedOrders.includes(orderId)) return;
    if (state.wallet.coins < price) throw new Error("金币还不够。");
    state.wallet.coins -= price;
    state.seedOrders.push(orderId);
    state.seeds[speciesId] = (state.seeds[speciesId] ?? 0) + 1;
  }

  function plantSeed(state, speciesId, slotId, id) {
    const plantSpecies = species[speciesId];
    if (!Object.hasOwn(species, speciesId) || !slotId.startsWith("garden-") || slots[slotId]?.type !== plantSpecies.slotType) {
      throw new Error("请选择适合这种植物的空花园槽位。");
    }
    if (state.plants.some(plant => plant.id === id)) return;
    if (!slotAvailable(state, slotId)) throw new Error("这个槽位尚未解锁。");
    if (state.plants.some(plant => plant.placement === slotId)) throw new Error("这个位置已经有植物了。");
    if (plantSpecies.seedPrice && !state.seeds[speciesId]) throw new Error("先到商店买一包种子。");
    const milestones = plantSpecies.milestones.map(minutes => minutes * 60);
    if (plantSpecies.seedPrice) state.seeds[speciesId] -= 1;
    state.plants.push({ id, species: speciesId, growth: 0, target: milestones[3], milestones, matureAt: null, placement: slotId });
    if (!state.active && !state.selectedPlant) state.selectedPlant = id;
  }

  function totalStudySeconds(state) {
    return state.history.reduce((sum, entry) => sum + entry.seconds, 0);
  }

  function slotAvailable(state, slotId) {
    return Object.hasOwn(slots, slotId) &&
      (!slots[slotId].minutes || totalStudySeconds(state) >= slots[slotId].minutes * 60);
  }

  function plantProgress(plant, preview = 0) {
    const boundaries = plant.milestones ?? [.25, .5, .75, 1].map(part => Math.ceil(plant.target * part));
    const progress = Math.min(plant.target, plant.growth + preview);
    const index = boundaries.filter(boundary => progress >= boundary).length;
    return { index, remaining: index === 4 ? 0 : boundaries[index] - progress };
  }

  function selectPlant(state, id) {
    if (state.active) throw new Error("本次会话已绑定培养目标，请先结束计时。");
    if (id && !state.plants.some(plant => plant.id === id && !plant.matureAt)) throw new Error("请选择一株正在成长的植物。");
    state.selectedPlant = id || null;
  }

  function placePlant(state, id, slotId) {
    const plant = state.plants.find(value => value.id === id && value.matureAt);
    if (!plant) throw new Error("植物成熟后才可以移动。");
    if (!slotId) {
      plant.placement = null;
      return;
    }
    if (!Object.hasOwn(slots, slotId) || slots[slotId].type !== species[plant.species].slotType) {
      throw new Error("该槽位与植物不匹配。");
    }
    if (!slotAvailable(state, slotId)) throw new Error("这个槽位尚未解锁。");
    if (state.plants.some(value => value.id !== id && value.placement === slotId)) throw new Error("该槽位已被占用。");
    plant.placement = slotId;
  }

  function placeFurniture(state, themeId, slot, itemId) {
    if (!Object.hasOwn(roomFurniture, themeId) || !furnitureSlots.includes(slot)) throw new Error("家具槽位无效。");
    if (!itemId) {
      if (state.rooms[themeId]) delete state.rooms[themeId][slot];
      return;
    }
    const item = items[itemId];
    if (!state.owned.includes(itemId) || item?.type !== slot || (item.room && item.room !== themeId)) {
      throw new Error("请先获得这个房间能用的家具。");
    }
    (state.rooms[themeId] ??= {})[slot] = itemId;
  }

  function equip(state, characterId, itemId) {
    if (!state.owned.includes(characterId) || items[characterId]?.type !== "character") throw new Error("该角色尚未解锁。");
    if (itemId && (!state.owned.includes(itemId) || items[itemId]?.type !== "clothing")) throw new Error("请先获得这件服装。");
    if (itemId) state.equipped[characterId] = itemId;
    else delete state.equipped[characterId];
  }

  function validTask(task) {
    return task && ["string", "number"].includes(typeof task.id) && typeof task.text === "string" &&
      task.text.trim().length > 0 && task.text.length <= 60 && typeof task.done === "boolean";
  }

  function validLearningExtras(data, object, whole, unique) {
    const id = value => typeof value === "string" && /^[a-z0-9-]{1,80}$/.test(value);
    const list = values => Array.isArray(values) && values.every(id) && unique(values);
    const day = value => /^\d{4}-\d{2}-\d{2}$/.test(value);
    const shortText = (value, max) => typeof value === "string" && value.trim().length > 0 && value.length <= max;
    const { reading, english } = data;
    if (reading !== undefined && (!object(reading) || !list(reading.favorites) ||
        !object(reading.days) || !Object.entries(reading.days).every(([key, value]) => day(key) && list(value)))) return false;
    if (english === undefined) return true;
    const goal = value => whole(value) && value >= 1 && value <= 100;
    return object(english) && goal(english.newGoal) && goal(english.reviewGoal) &&
      object(english.words) && Object.entries(english.words).every(([key, entry]) =>
        id(key) && object(entry) && whole(entry.level) && entry.level <= 5 && day(entry.due) && whole(entry.misses)) &&
      object(english.days) && Object.entries(english.days).every(([key, entry]) =>
        day(key) && object(entry) && list(entry.learned) && list(entry.reviewed)) &&
      object(english.custom) && Object.entries(english.custom).every(([key, entry]) =>
        /^custom-[a-z0-9-]{1,73}$/.test(key) && object(entry) &&
        shortText(entry.word, 60) && shortText(entry.meaning, 160) &&
        (entry.example === undefined || shortText(entry.example, 240)));
  }

  function validBackup(data) {
    const whole = value => Number.isSafeInteger(value) && value >= 0;
    const timestamp = value => whole(value) && value <= 253402300799999;
    const unique = values => new Set(values).size === values.length;
    const object = value => value && typeof value === "object" && !Array.isArray(value);
    if (!object(data) || data.version !== 1 || data.active !== null || !object(data.wallet) ||
        !whole(data.wallet.coins) || !whole(data.wallet.remainder) || data.wallet.remainder >= bankSeconds ||
        !clockModes.includes(data.nextMode) || ![1, 2, 3, 4].includes(data.round) ||
        !Array.isArray(data.tasks) || !data.tasks.every(validTask) || !unique(data.tasks.map(task => String(task.id))) ||
        !Array.isArray(data.history) || !data.history.every(entry => object(entry) && typeof entry.id === "string" &&
          ["focus", "stopwatch"].includes(entry.kind) && whole(entry.seconds) && whole(entry.coins) &&
          timestamp(entry.startedAt) && timestamp(entry.finishedAt) && entry.startedAt <= entry.finishedAt) ||
        !unique(data.history.map(entry => entry.id)) ||
        !Array.isArray(data.purchases) || !data.purchases.every(entry => object(entry) && typeof entry.id === "string" &&
          Object.hasOwn(items, entry.itemId) && whole(entry.coins) && whole(entry.at)) ||
        !unique(data.purchases.map(entry => entry.id)) ||
        !Array.isArray(data.owned) || !data.owned.every(id => Object.hasOwn(items, id)) || !unique(data.owned) ||
        !data.owned.includes("kitty") || !data.owned.includes("cinnamoroll") ||
        !object(data.equipped) || !Object.entries(data.equipped).every(([character, item]) =>
          data.owned.includes(character) && items[character].type === "character" &&
          data.owned.includes(item) && items[item].type === "clothing") ||
        !object(data.rooms) || !Object.entries(data.rooms).every(([theme, room]) =>
          Object.hasOwn(roomFurniture, theme) && object(room) &&
          Object.entries(room).every(([slot, id]) => furnitureSlots.includes(slot) &&
            data.owned.includes(id) && items[id].type === slot && (!items[id].room || items[id].room === theme))) ||
        (data.seeds !== undefined && (!object(data.seeds) || !Object.entries(data.seeds).every(([id, count]) =>
          Object.hasOwn(species, id) && species[id].seedPrice && whole(count)))) ||
        (data.seedOrders !== undefined && (!Array.isArray(data.seedOrders) ||
          !data.seedOrders.every(id => typeof id === "string") || !unique(data.seedOrders))) ||
        !Array.isArray(data.plants) || !data.plants.every(plant => object(plant) && typeof plant.id === "string" &&
          Object.hasOwn(species, plant.species) && whole(plant.target) && plant.target > 0 &&
          whole(plant.growth) && plant.growth <= plant.target &&
          (plant.milestones === undefined || (Array.isArray(plant.milestones) && plant.milestones.length === 4 &&
            plant.milestones.every((point, index) => whole(point) && point > (index ? plant.milestones[index - 1] : 0)) &&
            plant.milestones[3] === plant.target)) &&
          (plant.matureAt === null ? plant.growth < plant.target : timestamp(plant.matureAt) && plant.growth === plant.target) &&
          (plant.placement === null || (Object.hasOwn(slots, plant.placement) &&
            slots[plant.placement].type === species[plant.species].slotType))) ||
        !unique(data.plants.map(plant => plant.id)) || !unique(data.plants.map(plant => plant.placement).filter(Boolean)) ||
        (data.selectedPlant !== null && !data.plants.some(plant => plant.id === data.selectedPlant && !plant.matureAt)) ||
        !object(data.dex) || !Object.entries(data.dex).every(([id, entry]) =>
          Object.hasOwn(species, id) && object(entry) && whole(entry.count) && whole(entry.firstAt)) ||
        !Array.isArray(data.unlocked) || !data.unlocked.every(key => ["first-study", "first-bloom", "cloud-wish"].includes(key)) ||
        !Array.isArray(data.readLetters) || !data.readLetters.every(key => data.unlocked.includes(key)) ||
        !object(data.legacy)) return false;
    return validLearningExtras(data, object, whole, unique);
  }

  function importBackup(state, backup, store) {
    if (state.active) throw new Error("请先结束当前计时，再导入备份。");
    if (!validBackup(backup)) throw new Error("备份格式不正确，原存档没有改动。");
    if (store) store.put(state, "before-import");
    for (const key of Object.keys(state)) {
      if (key !== "revision" && Object.hasOwn(backup, key)) state[key] = structuredClone(backup[key]);
    }
    state.seeds = structuredClone(backup.seeds ?? {});
    state.seedOrders = [...(backup.seedOrders ?? [])];
    state.reading = structuredClone(backup.reading ?? emptyReading());
    state.english = structuredClone(backup.english ?? emptyEnglish());
    state.tasks = state.tasks.map(task => ({ id: String(task.id), text: task.text, done: task.done }));
  }

  function undoImport() {
    return transaction((state, store, previous) => {
      if (!previous) throw new Error("还没有可以恢复的导入前存档。");
      importBackup(state, previous, store);
    }, true);
  }

  return {
    species, items, slots, roomFurniture, roomDisplaySlots, gardenLevels, plantStages, totalStudySeconds, slotAvailable, plantProgress,
    maxDuration, elapsed, remaining, start, pause, finish, discard, buy,
    buySeed, plantSeed, selectPlant, placePlant, placeFurniture, equip, importBackup, undoImport,
    read: () => transaction(),
    write: transaction,
    subscribe: listener => { listeners.add(listener); },
    id: () => crypto.randomUUID(),
  };
})();
