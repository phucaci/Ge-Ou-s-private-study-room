(() => {
  const names = {
    study: "自习室", room: "我的房间", tasks: "今日计划", stats: "学习统计",
    literature: "文学长廊", english: "英语小院",
    garden: "我的花园", shop: "商店", settings: "设置与备份",
  };
  const main = document.getElementById("workspace-main");
  const notice = document.getElementById("workspace-notice");
  const title = document.getElementById("workspace-page-title");
  const menu = document.getElementById("workspace-menu");
  const pages = [...main.querySelectorAll("[data-pages]")];
  const links = [...document.querySelectorAll("[data-route]")];
  main.querySelector(".study-panels").prepend(document.getElementById("settingsPanel"));
  let shown;
  const blocked = (route, locked) => locked && route === "settings";

  function requested() {
    const route = location.hash.slice(2);
    return Object.hasOwn(names, route) ? route : "study";
  }

  function setMenu(open) {
    document.body.classList.toggle("workspace-menu-open", open);
    menu.setAttribute("aria-expanded", String(open));
    menu.setAttribute("aria-label", open ? "关闭导航" : "展开导航");
  }

  function markLocked(locked) {
    const value = String(locked);
    document.body.dataset.focusLock = value;
    for (const link of links) {
      if (link.dataset.route === "settings") link.setAttribute("aria-disabled", value);
    }
  }

  function render(route, focus = false) {
    if (!StudyClock.current() && route !== "study") return;
    const locked = StudyClock.navigationLocked();
    markLocked(locked);
    if (blocked(route, locked)) {
      history.replaceState(null, "", "#/study");
      route = "study";
      notice.hidden = false;
      notice.textContent = "暂停或结束计时后，就可以修改设置。";
    }
    if (route === shown) return;
    shown = route;
    document.body.dataset.page = route;
    title.textContent = names[route];
    for (const panel of pages) panel.hidden = !panel.dataset.pages.split(" ").includes(route);
    for (const link of links) {
      if (link.dataset.route === route) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
    document.getElementById("workspace-timer").hidden = route === "study";
    main.hidden = false;
    setMenu(false);
    window.scrollTo(0, 0);
    if (focus) title.focus({ preventScroll: true });
    window.dispatchEvent(new CustomEvent("study:route", { detail: route }));
    if (route === "stats") renderWeeklyChart();
  }

  function navigate(route) {
    if (!Object.hasOwn(names, route)) return;
    if (route !== "study" && !StudyClock.current()) return;
    if (blocked(route, StudyClock.navigationLocked())) {
      notice.hidden = false;
      notice.textContent = "暂停或结束计时后，就可以修改设置。";
      return;
    }
    notice.hidden = true;
    const hash = "#/" + route;
    if (location.hash !== hash) history.pushState(null, "", hash);
    render(route, true);
  }

  for (const link of links) {
    link.addEventListener("click", event => {
      const route = link.dataset.route;
      if ((event.ctrlKey || event.metaKey || event.shiftKey) && !StudyClock.navigationLocked()) return;
      event.preventDefault();
      navigate(route);
    });
  }
  menu.addEventListener("click", () => setMenu(menu.getAttribute("aria-expanded") !== "true"));
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") setMenu(false);
  });
  window.addEventListener("study:navigate", event => navigate(event.detail));
  window.addEventListener("hashchange", () => render(requested(), true));
  window.addEventListener("popstate", () => render(requested(), true));
  window.addEventListener("study:state", () => {
    if (!StudyClock.navigationLocked()) notice.hidden = true;
    render(requested());
  });
  window.addEventListener("study:lockchange", () => {
    if (!StudyClock.navigationLocked()) notice.hidden = true;
    render(requested());
  });
  window.addEventListener("study:unavailable", () => render("study"));
  if (StudyClock.current()) render(requested());
})();
