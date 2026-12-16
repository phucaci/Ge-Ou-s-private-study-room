/* =============================================================
   SECTION 1: CONSTANTS (fixed values that never change)
   We use const for values that are SET ONCE and never reassigned.
   Think of const like a label on a jar — you can use what's inside,
   but you can't relabel the jar.
   ============================================================= */

let focusMinutes     = 25;  // Default focus session = 25 min
let breakMinutes     = 5;   // Default short break = 5 min
let longBreakMinutes = 15;  // Default long break after 4 rounds = 15 min
const MAX_ROUNDS     = 4;   // A full Pomodoro cycle = 4 focus sessions
/*
  WHY change const to let here?
  const = can NEVER be reassigned after creation.
  let   = CAN be reassigned later.

  We changed these to let because applySettings() will overwrite them
  when the user types a new number and clicks Apply.

  MAX_ROUNDS stays const because we never let the user change it.
*/


/* =============================================================
   SECTION 2: DOM REFERENCES
   DOM = Document Object Model = the live map of all HTML elements.
   Here we "grab" the HTML elements we need to control.
   We do this ONCE at the top and store them in variables,
   because searching for them every second would be slow.

   命令解释: document.getElementById("someId")
   → Tells the browser: "Find me the element with id='someId'"
   → Returns the element so we can store and use it.
   ============================================================= */

const timerDisplay  = document.getElementById("timerDisplay");
const timerMascot = document.getElementById("timerMascot");
const modeLabel     = document.getElementById("modeLabel");
const progressBar   = document.getElementById("progressBar");
const roundInfo     = document.getElementById("roundInfo");
const btnStart      = document.getElementById("btnStart");
const btnPause      = document.getElementById("btnPause");
const statusMessage = document.getElementById("statusMessage");

// Settings panel elements
const settingsPanel  = document.getElementById("settingsPanel");
const btnSettings    = document.getElementById("btnSettings");
const inputFocus     = document.getElementById("inputFocus");
const inputBreak     = document.getElementById("inputBreak");
const inputLongBreak = document.getElementById("inputLongBreak");
const settingsError  = document.getElementById("settingsError");
const savedMessage   = document.getElementById("settings-saved");

// Active task display (📌 bar above timer)
const activeTaskDisplay = document.getElementById("activeTaskDisplay");
const activeTaskText    = document.getElementById("activeTaskText");

// Fullscreen button (⛶ top-right of card)
const btnFullscreen = document.getElementById("btnFullscreen");

// Weekly stats chart
const weeklyChart = document.getElementById("weeklyChart");
const weekTotal   = document.getElementById("weekTotal");

// Daily goal
const goalCountEl = document.getElementById("goalCount");
const inputGoal   = document.getElementById("inputGoal");


/* =============================================================
   SECTION 3: STATE VARIABLES
   These variables track the CURRENT STATE of the timer.
   They change as the user interacts with the app.

   We use let (not const) because these values WILL change.
   let = a box where you can swap what's inside.
   ============================================================= */

let totalSeconds;           // Total seconds left in the current session
let isRunning    = false;   // Is the timer currently running?
let isFocusMode  = true;    // true = Focus, false = Break (short or long)
let isLongBreak  = false;   // true only during the long break after round 4
let currentRound = 1;       // Which round we're on (1 to 4)
let sessionSeconds;         // Total seconds in the FULL session (for progress bar)

// Daily goal
let dailyGoal = 8;          // How many pomodoros the user wants to complete today

// Active task (Feature H)
let activeTaskId = null;    // id of the task the user pinned for this session

// Streak (Feature E)
let streakCount = 0;        // How many consecutive days the user has studied

// Weekly stats (Feature F)
let weeklyData = {};        // { "Thu Jun 12 2026": 3, "Fri Jun 13 2026": 5, ... }

// Ambient sound (Feature G) — YouTube IFrame Player
let ambientType = "off"; // "off"|"ocean"|"rain"|"forest"|"lofi"|"jazz1"|"jazz2"


/* =============================================================
   SECTION 4: SOUND ALERT
   Uses the Web Audio API — built into every browser, no files needed.

   WHAT IS Web Audio API?
   The browser has a built-in "music studio" called AudioContext.
   You can tell it: "create a sound wave, play it for 0.3 seconds."
   No mp3 file needed — the sound is generated from math.
   ============================================================= */

function playBeep(type) {
  if (!document.getElementById("roomChime").checked) return;

  /*
    AudioContext is the browser's sound engine.
    Older Safari uses "webkitAudioContext" — the || handles both.
  */
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;

  const ctx = new AudioCtx();

  /*
    Play a sequence of notes instead of a single beep:
      focus complete → 3 ascending notes (C5, E5, G5) — cheerful "well done!"
      break complete → 2 descending notes (E5, C5)    — gentle "back to work"

    Each note: oscillator → gainNode → speakers.
    We stagger the start times so they play one after another.
  */
  const notes = type === "focus"
    ? [{ freq: 523, t: 0 }, { freq: 659, t: 0.18 }, { freq: 784, t: 0.36 }]
    : [{ freq: 659, t: 0 }, { freq: 523, t: 0.18 }];

  notes.forEach(({ freq, t }) => {
    const osc  = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.type = "sine";
    osc.frequency.value = freq;

    const start = ctx.currentTime + t;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.35, start + 0.05); // quick attack
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.38); // smooth fade
    osc.start(start);
    osc.stop(start + 0.4);
  });
}


/* =============================================================
   SECTION 5: LOAD SAVED SETTINGS
   Reads focusMinutes and breakMinutes from localStorage.
   Called once before initialise() so the timer starts with saved values.
   ============================================================= */

function loadSettings() {
  const savedFocus = localStorage.getItem("focusMinutes");
  const savedBreak = localStorage.getItem("breakMinutes");
  /*
    localStorage.getItem() returns either:
      - A STRING like "30"  → if the user saved a value before
      - null                → if nothing was ever saved (first time opening)

    We check for null before using the value.
    If it's null, we just keep the defaults (25 and 5) that were set at the top.
  */

  if (savedFocus !== null && Number.isInteger(Number(savedFocus)) && Number(savedFocus) >= 1 && Number(savedFocus) <= 60) {
    /*
      !== means "is NOT equal to" (strict version).
      === means "is equal to" (strict).
      != and == are the loose versions (avoid them — they can cause surprises).

      savedFocus !== null → "only run this if savedFocus is NOT null"
      i.e. only if there is actually a saved value to load.
    */
    focusMinutes      = parseInt(savedFocus); // "30" → 30 (number)
    inputFocus.value  = focusMinutes;         // Show saved value in the input box
  }

  if (savedBreak !== null && Number.isInteger(Number(savedBreak)) && Number(savedBreak) >= 1 && Number(savedBreak) <= 30) {
    breakMinutes     = parseInt(savedBreak);
    inputBreak.value = breakMinutes;
  }

  const savedLongBreak = localStorage.getItem("longBreakMinutes");
  if (savedLongBreak !== null && Number.isInteger(Number(savedLongBreak)) && Number(savedLongBreak) >= 5 && Number(savedLongBreak) <= 60) {
    longBreakMinutes     = parseInt(savedLongBreak);
    inputLongBreak.value = longBreakMinutes;
    /*
      Same pattern as focus/break: read the saved string, parse it to a number,
      and display it in the input box so the user sees their saved setting.
    */
  }
}


/* =============================================================
   SECTION 6: INITIALISATION
   This runs ONCE when the page loads to set up the starting state.
   ============================================================= */

function initialise() {
  /*
    A function is a NAMED BLOCK of code you can run whenever you want.
    Syntax:
      function functionName() {
        // code goes here
      }
    You run it by calling: functionName()
  */

  totalSeconds   = focusMinutes * 60;  // e.g. 25 * 60 = 1500 seconds
  sessionSeconds = totalSeconds;         // Save a copy for progress bar
  updateDisplay();                       // Show "25:00" on screen
  updateRoundInfo();                     // Show "Round 1 / 4"
}



/* =============================================================
   SECTION 5: DISPLAY UPDATER
   Converts raw seconds into MM:SS format and updates the screen.
   ============================================================= */

function updateDisplay() {
  /*
    Math.floor() rounds DOWN to the nearest whole number.
    Example: Math.floor(90 / 60) = Math.floor(1.5) = 1  → 1 minute

    % is the MODULO (remainder) operator.
    Example: 90 % 60 = 30 → 30 seconds left after removing full minutes

    So for 90 total seconds:
      minutes = Math.floor(90 / 60) = 1
      seconds = 90 % 60             = 30
      display = "01:30"
  */

  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  /*
    String.padStart(2, "0") adds a leading zero if needed.
    Example: String(5).padStart(2, "0") = "05"  (not just "5")
    This keeps the timer looking like "04:09" instead of "4:9".
  */
  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");

  timerDisplay.textContent = `${mm}:${ss}`;
  /*
    Template literal (backtick string): `${variable}`
    This is a modern way to build strings with variables.
    `${mm}:${ss}` becomes e.g. "25:00" or "04:59"
    It's cleaner than: mm + ":" + ss
  */

  // Update the browser tab title so user can see time even in another tab
  const modeEmoji = isFocusMode ? "🍅" : "☕";
  document.title = `${mm}:${ss} ${modeEmoji} 欧小鸽の私人自习室`;
  /*
    document.title controls the text shown on the browser TAB.
    We update it every second (inside updateDisplay) so it stays in sync.

    isFocusMode ? "🍅" : "☕"  → ternary: show tomato if focusing, coffee if break
    Result: tab shows "24:59 🍅 Pomodoro" or "04:30 ☕ Pomodoro"

    WHY do this? If user switches to another tab while studying,
    they can still glance at the tab to see how much time is left.
  */

  // Update the progress bar width as a percentage
  const percentLeft = (totalSeconds / sessionSeconds) * 100;
  /*
    Example: 750 seconds left out of 1500 total = 50%
    progressBar.style.width = "50%" → bar is half-filled
  */
  progressBar.style.width = percentLeft + "%";
}


/* =============================================================
   SECTION 6: ROUND INFO UPDATER
   ============================================================= */

function updateRoundInfo() {
  roundInfo.textContent = `第 ${currentRound} 轮，共 ${MAX_ROUNDS} 轮`;
  /* Updates the "Round 1 / 4" text using a template literal */
}


/* =============================================================
   SECTION 7: START TIMER
   This runs when the user clicks the ▶ Start button.
   ============================================================= */



/* =============================================================
   SECTION 8: TICK (called every second)
   This is the CORE of the timer — it runs once per second.
   ============================================================= */



/* =============================================================
   SECTION 9: SESSION COMPLETE
   Called when the countdown reaches zero.
   ============================================================= */



/* =============================================================
   SECTION 10: PAUSE TIMER
   ============================================================= */



/* =============================================================
   SECTION 11: RESET TIMER
   Brings everything back to the initial state.
   ============================================================= */



/* =============================================================
   SECTION 12: TOGGLE SETTINGS PANEL
   Shows or hides the ⚙ settings panel when gear button is clicked.
   ============================================================= */

function toggleSettings() {
  /*
    classList.toggle("x") is a shortcut that:
      - ADDS class "x" if it's not there yet
      - REMOVES class "x" if it's already there

    It's the same as writing:
      if (element.classList.contains("x")) {
        element.classList.remove("x");
      } else {
        element.classList.add("x");
      }

    One line instead of five — very handy for open/close toggles.
  */
  const open = settingsPanel.classList.toggle("settings-open");
  btnSettings.classList.toggle("active", open);
  btnSettings.setAttribute("aria-expanded", String(open));
  settingsPanel.inert = !open;
  /*
    When "settings-open" is added to the panel:
      CSS: max-height goes from 0 → 200px = panel slides down (visible)
    When "settings-open" is removed:
      CSS: max-height goes from 200px → 0 = panel slides back up (hidden)

    When "active" is added to the gear button:
      CSS: button turns red and rotates 90° = shows user settings are open
  */

  // Clear any old error message whenever the panel is toggled
  settingsError.textContent = "";
}


/* =============================================================
   SECTION 13: APPLY SETTINGS
   Reads user input, validates it, then updates the timer durations.
   ============================================================= */

function rememberDurations() {
  localStorage.setItem("focusMinutes", focusMinutes);
  localStorage.setItem("breakMinutes", breakMinutes);
  localStorage.setItem("longBreakMinutes", longBreakMinutes);
  StudyClock.redraw();
  savedMessage.textContent = StudyClock.active() ? "下次计时生效。" : "时长已保存。";
}

function applySettings() {
  for (const [input, label] of [[inputFocus, "专注"], [inputBreak, "短休息"], [inputLongBreak, "长休息"]]) {
    if (!input.value || !input.checkValidity()) {
      settingsError.textContent = `${label}请填 ${input.min}–${input.max} 之间的整分钟。`;
      input.focus();
      return;
    }
  }
  settingsError.textContent = "";
  focusMinutes = Number(inputFocus.value);
  breakMinutes = Number(inputBreak.value);
  longBreakMinutes = Number(inputLongBreak.value);
  rememberDurations();
}

function saveDailyGoal() {
  if (!inputGoal.reportValidity() || !inputGoal.value) return;
  dailyGoal = Number(inputGoal.value);
  localStorage.setItem("dailyGoal", dailyGoal);
  updateGoalDisplay();
  document.getElementById("goal-saved").textContent = "每日目标已保存。";
}

for (const preset of document.querySelectorAll("[data-focus-minutes]")) {
  preset.addEventListener("click", () => {
    focusMinutes = Number(preset.dataset.focusMinutes);
    inputFocus.value = focusMinutes;
    settingsError.textContent = "";
    rememberDurations();
  });
}
const durationDetails = document.getElementById("focus-duration");
const customTime = document.getElementById("custom-time");
customTime.addEventListener("click", () => {
  durationDetails.open = true;
  inputFocus.focus();
});
durationDetails.addEventListener("toggle", () => customTime.setAttribute("aria-expanded", durationDetails.open));


/* =============================================================
   LEARNING SUMMARY — KEY CONCEPTS USED IN THIS FILE:
   ─────────────────────────────────────────────────────────────
   const / let          → Declare variables (const = fixed, let = changeable)
   function name() {}  → Define a reusable block of code
   if / else           → Make decisions based on conditions
   condition ? a : b   → Ternary: shorthand if/else
   setInterval(fn, ms) → Run a function every X milliseconds
   clearInterval(id)   → Stop a setInterval
   setTimeout(fn, ms)  → Run a function ONCE after X milliseconds
   variable--          → Decrement (subtract 1)
   Math.floor()        → Round down to whole number
   % (modulo)          → Get the remainder after division
   template literal    → `Hello ${name}` (backtick string with variables)
   document.getElementById()  → Find HTML element by id
   document.querySelector()   → Find HTML element by CSS selector
   element.textContent        → Read or set the text inside an element
   element.style.property     → Change a CSS property via JavaScript
   element.classList.add()    → Add a CSS class to an element
   element.classList.remove() → Remove a CSS class from an element
   element.disabled           → Enable or disable a button
   JSON.stringify()           → Convert array/object → string (for localStorage)
   JSON.parse()               → Convert string → array/object (from localStorage)
   array.push()               → Add item to end of array
   array.filter()             → Return new array keeping only items that pass a test
   array.find()               → Return the first item that passes a test
   array.forEach()            → Loop through every item in an array
   array.length               → How many items are in an array
   Date.now()                 → Current timestamp in ms — useful as a unique ID
   document.createElement()   → Create a new HTML element in JavaScript
   element.append()           → Add child elements into a parent element
   element.dataset.id         → Read/write data-id="..." attributes
   event.key                  → Which keyboard key was pressed
   ============================================================= */


/* =============================================================
   ╔══════════════════════════════════════════════════════════╗
   ║          FEATURE A: KEYBOARD SHORTCUTS                   ║
   ╚══════════════════════════════════════════════════════════╝
   ============================================================= */

/* =============================================================
   SECTION A1: KEYBOARD SHORTCUTS
   Space = start / pause toggle   R = reset

   We listen on `document` (the whole page), not on a single button.
   This means the shortcut works wherever the user's focus is,
   as long as they are NOT typing in a text input.
   ============================================================= */

document.addEventListener("keydown", function(event) {
  /*
    addEventListener("keydown", fn) attaches a listener to the document.
    "keydown" fires the moment a key is PRESSED DOWN (before it's released).
    The browser passes an event object — we named it "event".

    event.key  = the CHARACTER of the key pressed ("a", " ", "R", "Enter"...)
    event.code = the PHYSICAL key on keyboard ("Space", "KeyR", "Enter"...)

    We check event.code for Space because event.key = " " (a space character)
    which can be confusing. event.code = "Space" is clearer.
  */

  // ── GUARD: don't fire shortcuts while user is typing ──────────────────
  const activeTag = document.activeElement.tagName;
  /*
    document.activeElement = the element that currently has FOCUS
    (i.e. the one that receives keyboard input).
    .tagName returns its tag name in UPPERCASE: "INPUT", "TEXTAREA", "BUTTON"...

    If the user is typing in the task input box or the settings number inputs,
    we must NOT trigger shortcuts — otherwise pressing Space would pause the
    timer while they're mid-sentence.
  */
  if (document.body.dataset.page !== "study" ||
      ["INPUT", "TEXTAREA", "SELECT", "BUTTON", "SUMMARY", "A"].includes(activeTag) ||
      document.activeElement.matches('[role="button"]') || document.activeElement.isContentEditable) return;
  /*
    If focus is on any <input> or <textarea>, exit this function immediately.
    The keypress goes to the input as normal text, not as a shortcut.
  */

  // ── SPACE: toggle start / pause ───────────────────────────────────────
  if (event.code === "Space") {
    event.preventDefault();
    /*
      By default, pressing Space scrolls the page DOWN.
      event.preventDefault() cancels that default browser behaviour.
      Now Space only does what WE want it to do.
    */

    if (isRunning) {
      pauseTimer();  // Timer is running → pause it
    } else {
      startTimer();  // Timer is paused / stopped → start it
    }
  }

});


/* =============================================================
   ╔══════════════════════════════════════════════════════════╗
   ║          FEATURE B: TODAY'S POMODORO COUNT               ║
   ╚══════════════════════════════════════════════════════════╝
   ============================================================= */

/* =============================================================
   SECTION B1: STATS — DOM REFERENCE & STATE
   ============================================================= */

const pomodoroCountEl = document.getElementById("pomodoroCount");
/*
  We named this pomodoroCountEl (El = element) to avoid confusion with
  any variable also named pomodoroCount.
*/

let pomodoroCount = 0;
// How many focus sessions completed today. Resets to 0 at midnight.


/* =============================================================
   SECTION B2: LOAD STATS
   Called once on page load. Reads saved count from localStorage
   and checks if it belongs to today — if not, resets to 0.
   ============================================================= */



/* =============================================================
   SECTION B3: SAVE STATS
   Saves the current count + today's date to localStorage.
   ============================================================= */



/* =============================================================
   SECTION B4: INCREMENT STATS
   Called each time a FOCUS session ends.
   ============================================================= */



/* =============================================================
   SECTION B5: UPDATE STATS DISPLAY
   Refreshes the 🍅 × N text and plays a bounce animation.
   ============================================================= */

function updateStatsDisplay() {
  pomodoroCountEl.textContent = `🍅 × ${pomodoroCount}`;
  // Example: "🍅 × 3"  or  "🍅 × 0"

  if (pomodoroCount > 0) {
    // Trigger the bounce animation by adding class "bump"...
    pomodoroCountEl.classList.add("bump");

    setTimeout(() => pomodoroCountEl.classList.remove("bump"), 350);
    /*
      ...then remove it 350ms later.
      The CSS transition takes care of the spring animation.
      Adding and removing a class is a very common pattern to
      "fire" a CSS animation on demand from JavaScript.
    */
  }
}


/* =============================================================
   ╔══════════════════════════════════════════════════════════╗
   ║          FEATURE C: BROWSER NOTIFICATIONS                ║
   ╚══════════════════════════════════════════════════════════╝
   ============================================================= */

/* =============================================================
   SECTION C1: NOTIFICATIONS — DOM REFERENCE & STATE
   ============================================================= */

const btnNotification = document.getElementById("btnNotification");

let notificationsEnabled = false;
// Tracks whether the user has granted notification permission.


/* =============================================================
   SECTION C2: REQUEST NOTIFICATION PERMISSION
   Called when user clicks the 🔔/🔕 button.

   IMPORTANT: Browsers only allow requestPermission() to be called
   as a DIRECT result of a user action (a click).
   We can NEVER call it automatically on page load — browsers block it.
   This is a privacy protection rule.
   ============================================================= */

async function requestNotificationPermission() {
  /*
    "async" before a function means it can use "await" inside.
    async/await is a modern way to handle ASYNCHRONOUS operations —
    things that take time (like waiting for user to click "Allow").

    Without async/await, we'd need to use .then() callbacks (older style).
    async/await is cleaner and easier to read.
  */

  // ── Check 1: Does this browser support notifications at all? ──────────
  if (!("Notification" in window)) {
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    if (isIOS) {
      statusMessage.textContent = "在苹果手机或平板上，请先将自习室添加到主屏幕，再开启通知。";
    } else {
      statusMessage.textContent = "当前浏览器不支持通知，可以换用支持通知的浏览器。";
    }
    return;
  }

  // ── Check 2: Already denied? Can't re-ask programmatically ────────────
  if (Notification.permission === "denied") {
    /*
      Notification.permission is a string — one of three values:
        "default"  → user hasn't been asked yet
        "granted"  → user said Allow
        "denied"   → user said Block

      Once "denied", the browser won't show the permission pop-up again.
      The user must manually unblock in browser settings.
    */
    statusMessage.textContent = "通知已被阻止，可在浏览器设置中重新允许。";
    return;
  }

  // ── Check 3: Already granted? Just toggle off ─────────────────────────
  if (Notification.permission === "granted" && notificationsEnabled) {
    notificationsEnabled = false;
    updateBellButton();
    statusMessage.textContent = "通知已关闭。";
    return;
    /*
      If notifications were already ON and user clicks the bell again,
      we toggle them OFF (disable without revoking the browser permission).
    */
  }

  // ── Ask for permission ────────────────────────────────────────────────
  const permission = await Notification.requestPermission();
  /*
    await pauses this function until the user clicks Allow or Block.
    The browser shows its native permission dialog.
    After the user responds, permission = "granted" or "denied".

    This is why the function must be async — await only works inside async functions.
  */

  notificationsEnabled = (permission === "granted");
  /*
    (permission === "granted") evaluates to true or false.
    We assign that boolean directly to notificationsEnabled.
    Cleaner than: if (permission === "granted") { notificationsEnabled = true; }
  */

  updateBellButton();

  if (notificationsEnabled) {
    statusMessage.textContent = "通知已开启，计时结束后会提醒你。🔔";
  } else {
    statusMessage.textContent = "未开启通知。🔕";
  }
}


/* =============================================================
   SECTION C3: UPDATE BELL BUTTON APPEARANCE
   Swaps the emoji and CSS class to reflect current state.
   ============================================================= */

function updateBellButton() {
  if (notificationsEnabled) {
    btnNotification.textContent = "🔔"; // Bell with sound = ON
    btnNotification.classList.add("active");
    /*
      CSS class "active" gives the bell a golden glow (see timer.css).
      classList.add() adds it. classList.remove() takes it away.
    */
  } else {
    btnNotification.textContent = "🔕"; // Bell muted = OFF
    btnNotification.classList.remove("active");
  }
}


/* =============================================================
   SECTION C4: SHOW NOTIFICATION
   Creates and displays a desktop notification pop-up.
   Called from sessionComplete() when a session ends.
   ============================================================= */

function showNotification(title, body) {
  /*
    Parameters:
      title → the bold heading of the notification pop-up
      body  → the smaller description text below the title
  */

  if (!notificationsEnabled) return;
  // If user didn't enable notifications, do nothing.

  if (Notification.permission !== "granted") return;
  // Double-check permission is still granted (user can revoke in browser settings).

  new Notification(title, { body: body });
  /*
    new Notification(title, options) creates and immediately shows a
    desktop notification.

    "new" creates a new INSTANCE of the Notification class.
    options is an object: { body: "...", icon: "...", ... }

    The pop-up appears even if the user is looking at a different tab
    or a different application — that's the whole point!

    What the user sees:
    ┌────────────────────────────────┐
    │ 🔔  timer.html                 │
    │ Focus session complete! 🎉     │  ← title
    │ Time for a well-earned break   │  ← body
    └────────────────────────────────┘
  */
}


/* =============================================================
   ████████╗ █████╗ ███████╗██╗  ██╗    ██╗     ██╗███████╗████████╗
      ██╔══╝██╔══██╗██╔════╝██║ ██╔╝    ██║     ██║██╔════╝╚══██╔══╝
      ██║   ███████║███████╗█████╔╝     ██║     ██║███████╗   ██║
      ██║   ██╔══██║╚════██║██╔═██╗     ██║     ██║╚════██║   ██║
      ██║   ██║  ██║███████║██║  ██╗    ███████╗██║███████║   ██║
      ╚═╝   ╚═╝  ╚═╝╚══════╝╚═╝  ╚═╝   ╚══════╝╚═╝╚══════╝   ╚═╝
   ============================================================= */


/* =============================================================
   SECTION 14: TASK LIST — DOM REFERENCES
   Grab the HTML elements we need to read and update.
   ============================================================= */

const taskInput  = document.getElementById("taskInput");
const btnAddTask = document.getElementById("btnAddTask");
const taskList   = document.getElementById("taskList");
const taskCount  = document.getElementById("taskCount");


/* =============================================================
   SECTION 15: TASK LIST — STATE
   ============================================================= */

let tasks = [];
/*
  tasks is an ARRAY — a list that holds multiple items.
  Each item (task) is an OBJECT with three properties:

    { id: 1749600000000, text: "Write essay", done: false }

  id   → a unique number (we use Date.now() which gives the current
          timestamp in milliseconds — always different each time)
  text → the task description the user typed
  done → true = completed, false = still todo

  [] = empty array (no tasks yet when the page first loads)
*/


/* =============================================================
   SECTION 16: ADD TASK
   Called when user clicks "+" or presses Enter.
   ============================================================= */



/* =============================================================
   SECTION 17: TOGGLE TASK (mark done / undo)
   ============================================================= */



/* =============================================================
   SECTION 18: DELETE TASK
   Plays a removal animation, then removes from the array.
   ============================================================= */



/* =============================================================
   SECTION 19: RENDER TASKS
   Clears the list and redraws every task from the tasks[] array.
   This is called the "re-render" pattern — simple but powerful.
   ============================================================= */

function renderTasks() {
  taskList.innerHTML = "";
  /*
    innerHTML = "" clears ALL child elements inside the task list.
    We start fresh every time renderTasks() is called.

    Then we rebuild from scratch using the tasks array.
    This is simpler than trying to update individual items in place.
  */

  // Update the "X / Y" counter in the header
  const doneCount = tasks.filter(t => t.done).length;
  /*
    tasks.filter(t => t.done)  → new array with only completed tasks
    .length                    → how many items in that array

    Example: tasks has 5 items, 2 are done
      doneCount = 2
  */
  taskCount.textContent = `${doneCount} / ${tasks.length}`;

  const groups = [false, true].map(done => {
    const section = document.createElement("section");
    section.className = "task-group";
    const heading = document.createElement("h3");
    heading.textContent = done ? "已完成" : "待完成";
    section.append(heading);
    if (!tasks.some(task => task.done === done)) {
      const empty = document.createElement("p");
      empty.className = "task-empty";
      empty.textContent = done ? "还没有完成的计划。" : "今天想做什么？写一条试试。";
      section.append(empty);
    }
    taskList.append(section);
    return section;
  });

  // Build a DOM element for each task in the array
  tasks.forEach(task => {
    /*
      Array.forEach() loops through every item in the array.
      For each item, it runs the function once with that item as the argument.

      tasks.forEach(task => { ... })
      = "For each task in tasks, run this function with that task"
    */

    // --- Create the outer container div ---
    const item = document.createElement("div");
    item.className = "task-item" + (task.done ? " done" : "");
    /*
      Ternary: if task.done is true, add class "done", otherwise add nothing.
      Result: "task-item" or "task-item done"
    */
    item.dataset.id = task.id;
    /*
      element.dataset.id = value sets the HTML attribute data-id="value".
      We use this to identify WHICH task was clicked in deleteTask() and toggleTask().
      dataset is a built-in JS object that maps data-* attributes.
    */

    // --- Create the circular check button ---
    const checkBtn = document.createElement("button");
    checkBtn.className   = "task-check";
    checkBtn.type = "button";
    checkBtn.textContent = task.done ? "↶ 撤销完成" : "✓ 完成";
    checkBtn.setAttribute("aria-label", task.done ? "标为未完成" : "标为已完成");
    /*
      If done: show ✓ inside the circle
      If not done: empty circle (the border is still visible via CSS)
    */
    checkBtn.addEventListener("click", () => toggleTask(task.id));
    /*
      addEventListener is the PROFESSIONAL way to attach event listeners.
      It's better than onclick="..." in HTML because:
        1. Keeps JS separate from HTML
        2. Can attach multiple listeners to one element
        3. Works inside loops correctly (each button gets the right task.id)

      "click" = listen for click events
      () => toggleTask(task.id) = arrow function that calls toggleTask with this task's id

      WHY arrow function here and not just toggleTask directly?
      If we wrote: addEventListener("click", toggleTask)
      → toggleTask would be called without an id argument — broken!
      We need: addEventListener("click", () => toggleTask(task.id))
      → Now when clicked, it calls toggleTask with the correct id.
    */

    // --- Create the text span ---
    const textSpan = document.createElement("span");
    textSpan.className   = "task-text";
    textSpan.textContent = task.text;
    /*
      Using .textContent (not .innerHTML) for user-typed text.
      WHY? SECURITY — textContent treats everything as plain text.
      If a user typed: <script>alert("hacked")</script>
        textContent → shows it as text (safe ✓)
        innerHTML   → would EXECUTE it as HTML (dangerous ✗)
      This is called XSS (Cross-Site Scripting) prevention.
    */

    // --- Create the PIN button (📌 — set this as current focus task) ---
    const pinBtn = document.createElement("button");
    pinBtn.className   = "task-pin" + (task.id === activeTaskId ? " pinned" : "");
    pinBtn.textContent = task.id === activeTaskId ? "取消专注" : "设为专注";
    pinBtn.title       = task.id === activeTaskId ? "取消当前专注任务" : "设为当前专注任务";
    /*
      task.id === activeTaskId → this is the currently pinned task → add class "pinned"
      CSS class "pinned" makes the button always visible (opacity: 1) with a pink glow.
      For all other tasks the button is hidden until hover.
    */
    pinBtn.addEventListener("click", () => setActiveTask(task.id));
    /*
      Clicking the pin button calls setActiveTask(task.id).
      If this task is already pinned, setActiveTask toggles it OFF.
      If another task was pinned, setActiveTask switches the pin to this one.
    */

    // --- Create the delete button ---
    const deleteBtn = document.createElement("button");
    deleteBtn.className   = "task-delete";
    deleteBtn.textContent = "删除";
    deleteBtn.setAttribute("aria-label", "删除任务");
    deleteBtn.addEventListener("click", () => deleteTask(task.id));

    // --- Assemble: check | text | pin | delete ---
    const editBtn = document.createElement("button");
    editBtn.className = "task-edit";
    editBtn.textContent = "编辑";
    editBtn.addEventListener("click", () => editTask(task.id));
    item.append(checkBtn, textSpan);
    if (!task.done) item.append(pinBtn);
    item.append(editBtn, deleteBtn);
    /*
      Order matters: pin button sits between the text and delete button.
      Both pin and delete are hidden until hover (CSS opacity: 0 → 1 on hover).
    */

    groups[Number(task.done)].append(item);
  });

  updateActiveTaskDisplay();
  /*
    Called at the end of every render so the 📌 bar above the timer
    always reflects the current tasks array state.
    (e.g. if the pinned task was just deleted, this hides the bar.)
  */
}


/* =============================================================
   SECTION 20: SAVE & LOAD TASKS (localStorage)
   ============================================================= */




/* =============================================================
   SECTION 21: KEYBOARD SHORTCUT — PRESS ENTER TO ADD TASK
   ============================================================= */

taskInput.addEventListener("keydown", function(event) {
  /*
    "keydown" fires every time the user presses a key while the input is focused.

    The browser passes an EVENT OBJECT to our function.
    We named it "event" (you'll also see it called "e" or "evt" — same thing).
    event.key = a string describing which key was pressed:
      "Enter" = Enter key
      "a"     = A key
      "Escape"= Escape key
  */
  if (event.key === "Enter") {
    addTask();
    /*
      If the user pressed Enter, add the task.
      This is a UX improvement — most users expect Enter to submit.
    */
  }
});


/* =============================================================
   SECTION 22: INITIALISE TASKS ON PAGE LOAD
   ============================================================= */

/* =============================================================
   ╔══════════════════════════════════════════════════════════╗
   ║          FEATURE D: MOTIVATIONAL QUOTES                  ║
   ╚══════════════════════════════════════════════════════════╝
   ============================================================= */

const QUOTES = [
  "把注意力放在眼前的任务上。",
  "一次做一件事，慢慢来。",
  "先给自己一段安静的时间。",
  "从手边最小的一步开始。",
  "一点点进步也值得记下来。",
  "准备好了，就从这一页开始。",
  "不必一次做完，先做一小段。",
  "谢谢你为自己留出这段时间。",
  "暂时放下其他事，专心做这一件。",
  "按自己的节奏继续。",
  "先做今天能做的这一点。",
  "生疏很正常，练习会让它慢慢熟悉。",
  "遇到难题，就把它拆小一点。",
  "分心了也没关系，回到手头的事就好。",
  "把这几分钟留给想做好的事。"
];
/*
  A plain array of strings — 15 motivational quotes.
  Math.random() * QUOTES.length picks a random index each time.
*/

function showQuote() {
  const index = Math.floor(Math.random() * QUOTES.length);
  /*
    Math.random() returns a decimal between 0 (inclusive) and 1 (exclusive).
    Multiply by the array length → random decimal in range [0, 15).
    Math.floor() rounds DOWN → whole number index in range [0, 14].
    So we can safely use it as an array index: QUOTES[0] to QUOTES[14].
  */
  statusMessage.textContent = QUOTES[index];

  // Brief fade-in animation so the quote doesn't just snap in
  statusMessage.classList.add("quote-flash");
  setTimeout(() => statusMessage.classList.remove("quote-flash"), 500);
}


/* =============================================================
   ╔══════════════════════════════════════════════════════════╗
   ║          FEATURE E: CONSECUTIVE DAY STREAK 🔥            ║
   ╚══════════════════════════════════════════════════════════╝
   ============================================================= */

const streakCountEl = document.getElementById("streakCount");



function updateStreakDisplay() {
  streakCountEl.textContent = `🔥 × ${streakCount}`;

  if (streakCount > 0) {
    streakCountEl.classList.add("bump");
    setTimeout(() => streakCountEl.classList.remove("bump"), 350);
    /*
      Same bounce animation pattern as the 🍅 counter.
      Add class → wait 350ms → remove class.
      The CSS cubic-bezier spring easing makes it feel lively.
    */
  }
}


/* =============================================================
   ╔══════════════════════════════════════════════════════════╗
   ║          FEATURE F: WEEKLY STATS CHART 📊                ║
   ╚══════════════════════════════════════════════════════════╝
   ============================================================= */




function renderWeeklyChart() {
  const ctx = weeklyChart.getContext("2d");
  const themeStyle = getComputedStyle(document.body);
  const chartAccent = themeStyle.getPropertyValue("--accent").trim();
  const chartText = themeStyle.getPropertyValue("--text-sec").trim();
  const chartMuted = themeStyle.getPropertyValue("--room-chart-muted").trim();
  /*
    .getContext("2d") returns the "2D drawing context" — the toolbox
    we use to draw shapes and text on the <canvas> element.
    Think of it as picking up a paintbrush.
  */

  // HiDPI / Retina fix: scale the canvas backing store to the device pixel ratio.
  // Without this, one CSS pixel = one canvas pixel, making the chart blurry on
  // retina displays (where one CSS pixel = 2 or 3 physical pixels).
  const dpr = window.devicePixelRatio || 1;
  const W = 296; // logical CSS pixels (matches the HTML width attribute)
  const H = 110;
  weeklyChart.width  = W * dpr;
  weeklyChart.height = H * dpr;
  ctx.scale(dpr, dpr);
  // CSS width: 100% in the stylesheet keeps the element the right visual size.

  ctx.clearRect(0, 0, W, H);
  /*
    clearRect(x, y, width, height) erases everything in that rectangle.
    We clear the whole canvas before every redraw to start fresh.
    Without this, old bars would show through the new ones.
  */

  // Build an array of the last 7 days, oldest first
  const DAYS_SHORT = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i); // Go back i days from today
    days.push({
      label: DAYS_SHORT[d.getDay()],  // "Mon", "Tue", etc.
      date:  d.toDateString(),        // "Thu Jun 12 2026"
      count: weeklyData[d.toDateString()] || 0
      /*
        weeklyData[date] = the count for that day.
        If the date isn't in weeklyData, it's undefined → || 0 gives us 0.
        || is the OR operator: "use the left value, unless it's falsy (0, null, undefined...)"
      */
    });
  }

  const today    = new Date().toDateString();
  const maxCount = Math.max(...days.map(d => d.count), 1);
  /*
    Math.max(...array) finds the highest number in the array.
    ...days.map(d => d.count) creates [3, 0, 5, 2, 0, 1, 4] — just the counts.
    The spread operator (...) unpacks the array into individual arguments.
    We include 1 as a fallback so maxCount is never 0 (avoids dividing by zero).
  */

  const labelH  = 16; // Height reserved for day labels at the bottom
  const barAreaH = H - labelH;
  const slotW    = W / 7; // Width per day slot

  days.forEach((day, i) => {
    const barW  = Math.floor(slotW * 0.55);        // Bar is 55% of slot width
    const barX  = i * slotW + (slotW - barW) / 2; // Centered within slot
    const barH  = day.count > 0
      ? Math.max(4, (day.count / maxCount) * (barAreaH - 14))
      : 2;
    /*
      Bar height = proportional to count relative to max.
      Math.max(4, ...) ensures even 1-count bars are at least 4px tall.
      barAreaH - 14 = leaves 14px of headroom above tallest bar for count labels.
      If count is 0, draw a 2px stub so the user can see "there was a day here".
    */
    const barY  = barAreaH - barH; // Bars grow upward from the bottom
    const isToday = (day.date === today);

    // Draw the bar
    ctx.fillStyle = isToday ? chartAccent : chartMuted;

    if (day.count > 0) {
      // Draw rounded-top rectangle using a path
      const r = 3; // corner radius in pixels
      ctx.beginPath();
      ctx.moveTo(barX + r, barY);
      ctx.lineTo(barX + barW - r, barY);
      ctx.quadraticCurveTo(barX + barW, barY, barX + barW, barY + r);
      ctx.lineTo(barX + barW, barAreaH);
      ctx.lineTo(barX, barAreaH);
      ctx.lineTo(barX, barY + r);
      ctx.quadraticCurveTo(barX, barY, barX + r, barY);
      ctx.closePath();
      ctx.fill();
      /*
        ctx.beginPath() starts a new shape.
        ctx.moveTo/lineTo/quadraticCurveTo draws the outline.
        ctx.closePath() connects back to the start.
        ctx.fill() fills the inside with fillStyle color.

        quadraticCurveTo(cpX, cpY, endX, endY) draws a curved line
        using a control point (cp). This rounds the top two corners.
      */
    } else {
      ctx.fillRect(barX, barAreaH - 2, barW, 2); // Flat 2px stub for zero days
    }

    // Count label above each bar
    if (day.count > 0) {
      ctx.fillStyle  = isToday ? chartAccent : chartText;
      ctx.font       = "bold 9px system-ui, sans-serif";
      ctx.textAlign  = "center";
      ctx.fillText(day.count, barX + barW / 2, barY - 3);
    }

    // Day label at the bottom
    ctx.fillStyle = isToday ? chartAccent : chartText;
    ctx.font      = isToday
      ? "bold 10px system-ui, sans-serif"
      : "10px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(day.label, barX + barW / 2, H - 2);
  });

  // Update the "N sessions" badge in the card header
  const weekSum = days.reduce((sum, d) => sum + d.count, 0);
  /*
    Array.reduce() runs a function on every item and accumulates a result.
    (sum, d) => sum + d.count starts with sum = 0, then adds each count.
    Result: the total number of sessions across all 7 days.
  */
  weekTotal.textContent = `${weekSum} 次专注`;
  weeklyChart.setAttribute("aria-label", days.map(day => `${day.label} ${day.count} 次`).join("，"));
  /*
    weekSum !== 1 ? "s" : ""  → "sessions" (plural) or "session" (singular)
    This is a small but polished UX detail.
  */
}


/* =============================================================
   ╔══════════════════════════════════════════════════════════╗
   ║   FEATURE G: AMBIENT SOUNDS — HTML5 Audio + MP3          ║
   ╚══════════════════════════════════════════════════════════╝
   Local MP3 files play as background music using the browser's
   built-in <audio> element — no third-party API, no ads, works offline.

   Files expected in the sounds/ subfolder:
     sounds/ocean.mp3   sounds/rain.mp3   sounds/forest.mp3
     sounds/lofi.mp3    sounds/jazz1.mp3  sounds/jazz2.mp3
   ============================================================= */

// ─── Track metadata: file path + display info ────────────────
const AUDIO_TRACKS = {
  ocean:  { src: "sounds/ocean.mp3",  emoji: "🌊", name: "海浪声" },
  rain:   { src: "sounds/rain.mp3",   emoji: "🌧", name: "钢琴与雨声" },
  forest: { src: "sounds/forest.mp3", emoji: "🌲", name: "钢琴与森林声" },
  lofi:   { src: "sounds/lofi.mp3",   emoji: "🎵", name: "低保真音乐" },
  jazz1:  { src: "sounds/jazz1.mp3",  emoji: "🎷", name: "爵士乐选曲一" },
  jazz2:  { src: "sounds/jazz2.mp3",  emoji: "🎸", name: "爵士乐选曲二" },
};

// One shared Audio element — we swap its src to change tracks.
// Reusing one element avoids creating/destroying audio contexts on every switch.
const audioEl = new Audio();
audioEl.loop = true; // each track loops automatically until the user stops it

// ─── Update progress bar + current-time label as the track plays ──
audioEl.ontimeupdate = function () {
  if (!audioEl.duration) return; // metadata not loaded yet — skip

  /*
    audioEl.currentTime = how many seconds have played so far
    audioEl.duration    = total length of the track in seconds
    pct = percentage of the track that has played → bar width
  */
  const pct = (audioEl.currentTime / audioEl.duration) * 100;
  document.getElementById("audioProgressBar").style.width = pct + "%";
  document.getElementById("audioCurrentTime").textContent =
    formatAudioTime(audioEl.currentTime);
};

// ─── Show the total track length once the browser has read the file ──
audioEl.onloadedmetadata = function () {
  document.getElementById("audioTotalTime").textContent =
    formatAudioTime(audioEl.duration);
};

// ─── Convert raw seconds into "m:ss" string (e.g. 90 → "1:30") ──
function formatAudioTime(secs) {
  /*
    Math.floor(secs / 60)  → whole minutes
    Math.floor(secs % 60)  → remaining seconds
    padStart(2, "0")       → ensures "1:05" not "1:5"
  */
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

// ─── Toggle play / pause for the current track ───────────────────
function toggleAudioPlayback() {
  if (audioEl.paused) {
    playAmbient();
  } else {
    audioEl.pause();
  }
}

// Keep the button icon in sync with the actual audio state
audioEl.onplay = function () {
  const btn = document.getElementById("audioPauseBtn");
  if (btn) btn.textContent = "⏸";
};
audioEl.onpause = function () {
  const btn = document.getElementById("audioPauseBtn");
  if (btn) btn.textContent = "▶";
};

// ─── Seek when user clicks anywhere on the progress track ────────
function seekAudio(event) {
  /*
    getBoundingClientRect() returns the pixel position of the bar on screen.
    (event.clientX - rect.left) = how many pixels from the left edge the user clicked.
    Dividing by the bar's total width gives a 0–1 fraction.
    Multiplying by duration converts that fraction to a time in seconds.
  */
  if (!audioEl.duration) return;
  const bar  = event.currentTarget;
  const rect = bar.getBoundingClientRect();
  const pct  = (event.clientX - rect.left) / rect.width;
  audioEl.currentTime = Math.max(0, Math.min(1, pct)) * audioEl.duration;
}

// ─── Master switch — called by all 7 sound buttons ────────────
function setAmbient(type) {
  /*
    Every time the user clicks a sound button:
      1. Save state, update button highlights, persist to localStorage.
      2a. "off" → pause and clear the audio, hide the player panel.
      2b. Any track → reveal the panel, update the track label,
          load the MP3 if it's different from what's currently loaded,
          then play.
  */
  ambientType = type;
  updateAmbientButtons();
  localStorage.setItem("ambientPreference", type);

  const player = document.getElementById("audioPlayer");

  if (type === "off") {
    audioEl.pause();
    audioEl.src = "";
    // Reset the progress bar and time labels back to zero
    document.getElementById("audioProgressBar").style.width = "0%";
    document.getElementById("audioCurrentTime").textContent = "0:00";
    document.getElementById("audioTotalTime").textContent   = "0:00";
    player.classList.remove("active");
    return;
  }

  const track = AUDIO_TRACKS[type];
  player.classList.add("active");

  // Update the emoji and track name shown in the player header
  document.getElementById("audioEmoji").textContent = track.emoji;
  document.getElementById("audioName").textContent  = track.name;

  // Only change the src if we're switching to a DIFFERENT track.
  // If the user clicks the same button twice, we keep playback position.
  const fullSrc = new URL(track.src, location.href).href;
  if (audioEl.src !== fullSrc) {
    audioEl.src = track.src;
  }

  // .play() returns a Promise — .catch() silently handles the case where
  // the browser blocks autoplay (requires a prior user gesture).
  playAmbient();
}

function playAmbient() {
  audioEl.play().catch(error => {
    if (error.name !== "AbortError") statusMessage.textContent = "暂时无法播放这段环境音，可以联网后再试。";
  });
}

function updateAmbientButtons() {
  /*
    Loop through all 7 button IDs and match each to its type string.
    Toggle class "active" ON for the selected button, OFF for the rest.
    "active" = pink glow border (see CSS .btn-ambient.active).
  */
  const types = ["off",         "ocean",       "rain",       "forest",
                 "lofi",        "jazz1",       "jazz2"];
  const ids   = ["ambientOff",  "ambientOcean","ambientRain","ambientForest",
                 "ambientLofi", "ambientJazz1","ambientJazz2"];
  ids.forEach((id, i) => {
    const btn = document.getElementById(id);
    if (btn) btn.classList.toggle("active", ambientType === types[i]);
  });
}

function loadAmbientPreference() {
  /*
    Restore the user's last-used sound choice from localStorage.
    We only restore the button highlight — we do NOT auto-play,
    because browsers require a user gesture before playing audio.
    The user just clicks the same button again to resume.

    Migration map: old type names → current names, so returning users
    don't get broken state from a previous version of the app.
  */
  const saved = localStorage.getItem("ambientPreference") || "off";
  const migrate = {
    white: "off", cafe: "off",
    jazz: "jazz1", classical: "jazz2",
    ocean: "ocean", rain: "rain", forest: "forest",
    lofi: "lofi", jazz1: "jazz1", jazz2: "jazz2", off: "off",
  };
  ambientType = migrate[saved] ?? "off";
  updateAmbientButtons();
}


/* =============================================================
   ╔══════════════════════════════════════════════════════════╗
   ║          FEATURE H: ACTIVE TASK BINDING 📌               ║
   ╚══════════════════════════════════════════════════════════╝
   ============================================================= */

function setActiveTask(id) {
  if (activeTaskId === id) {
    activeTaskId = null; // Clicking the same pin again = unpin
  } else {
    activeTaskId = id;   // Pin this task
  }
  renderTasks();             // Re-draw so pinned button style updates
  updateActiveTaskDisplay(); // Show/hide the bar above the timer
}

function clearActiveTask() {
  activeTaskId = null;
  updateActiveTaskDisplay();
  renderTasks(); // Re-render so the old pinned button loses its "pinned" style
}

function updateActiveTaskDisplay() {
  if (activeTaskId !== null) {
    const task = tasks.find(t => t.id === activeTaskId);
    if (task && !task.done) {
      activeTaskText.textContent = task.text;
      activeTaskDisplay.classList.add("visible");
      /*
        CSS class "visible" switches display from "none" to "flex",
        revealing the 📌 bar with the task name.
      */
      return;
    }
    // Task was deleted or already done — auto-clear the pin
    activeTaskId = null;
  }
  activeTaskDisplay.classList.remove("visible"); // Hide the bar
}


/* =============================================================
   FULLSCREEN
   ─────────────────────────────────────────────────────────────
   The browser Fullscreen API lets any element (or the whole page)
   fill the entire screen, hiding the browser's address bar and tabs.

   document.documentElement = the <html> element (root of the page).
   requestFullscreen() on <html> = the entire page goes fullscreen,
   including our body gradient, break-mode colors, and all cards.
   The CSS :fullscreen selector then reshapes the layout (hides task
   list, makes timer huge, etc.).

   WHY not call requestFullscreen() on .card directly?
   If we fullscreen just the card, its background would be white
   (default browser fullscreen background). By fullscreening <html>,
   the body's gradient background fills the whole screen correctly.
   ============================================================= */

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    /*
      document.fullscreenElement is null when nothing is fullscreen.
      Requesting fullscreen on documentElement (= <html>) makes the
      ENTIRE page go fullscreen — body gradient, cards, everything.
    */
    document.documentElement.requestFullscreen().catch(err => {
      console.log("Fullscreen request failed:", err.message);
      // May fail if the browser blocks the request (e.g. missing user gesture)
    });
  } else {
    document.exitFullscreen(); // Return to normal browser window
  }
}

// Update the SVG icon when fullscreen state changes
document.addEventListener("fullscreenchange", () => {
  const isFS = !!document.fullscreenElement; // true = currently fullscreen
  const path  = document.querySelector("#iconFullscreen path");
  if (!path) return;

  if (isFS) {
    // Compress icon: four inward-pointing corners → "click to EXIT fullscreen"
    path.setAttribute("d", "M4 1V4H1M13 4H10V1M10 13V10H13M1 10H4V13");
    btnFullscreen.title = "退出全屏";
  } else {
    // Expand icon: four outward-pointing corners → "click to GO fullscreen"
    path.setAttribute("d", "M1 5V1H5M9 1H13V5M13 9V13H9M5 13H1V9");
    btnFullscreen.title = "全屏专注";
  }
  /*
    How the SVG path commands work (a crash course):
      M x y   = Move to (x,y) without drawing
      H x     = draw Horizontal line to x
      V y     = draw Vertical line to y
    The expand path draws 4 corner brackets pointing outward.
    The compress path draws 4 corner brackets pointing inward.
  */
});


/* =============================================================
   PAGE LOAD SEQUENCE
   All variables and functions are fully declared above this point.
   Now we run the startup code in the correct order.

   WHY move this to the bottom?
   JavaScript const/let variables are NOT available before the line
   where they are declared (this is called the "Temporal Dead Zone").
   If we call loadStats() before pomodoroCountEl is declared, the
   browser throws a ReferenceError and the ENTIRE script crashes —
   meaning nothing works: no tasks, no keyboard shortcuts, nothing.
   Putting all init calls here, after every declaration, avoids that.
   ============================================================= */

function loadGoal() {
  const saved = localStorage.getItem("dailyGoal");
  if (saved !== null) {
    dailyGoal = parseInt(saved);
    inputGoal.value = dailyGoal;
  }
  updateGoalDisplay();
}

function updateGoalDisplay(celebrate = false) {
  /*
    celebrate = true when called from incrementStats() (a session just ended).
    When the count lands exactly on the goal, we bounce the cat as a visual reward.
    The false default prevents the animation firing on page load or settings save.
  */
  const achieved = pomodoroCount >= dailyGoal;
  goalCountEl.textContent = `🎯 ${pomodoroCount} / ${dailyGoal}`;
  goalCountEl.classList.toggle("goal-done", achieved);

  if (celebrate && pomodoroCount === dailyGoal) {
    const catWrapper = document.querySelector(".cat-wrapper");
    catWrapper.classList.add("celebrate");
    setTimeout(() => catWrapper.classList.remove("celebrate"), 700);
  }
}

loadSettings();          // 1. Read saved focus/break/long-break times from localStorage
initialise();            // 2. Draw the timer display (needs step 1 first)
updateBellButton();      // Notifications require an explicit opt-in for this page.
loadGoal();              // 6. Draw 🎯 daily goal chip (needs pomodoroCount from step 5)
loadAmbientPreference(); // 9. Resume ambient sound if user had one selected
