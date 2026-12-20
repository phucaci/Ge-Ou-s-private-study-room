const StudyArt = (() => {
  const draftDirectory = "./assets/miniatures/";
  const studioDirectory = "./assets/studio/";
  const roomThemes = ["strawberry", "cloud", "honey", "rose"];
  const characters = ["kitty", "cinnamoroll", "bear", "melody"];
  const roomSamples = {
    melody: { name: "玫瑰兔兔屋", front: "rose-front", iso: "rose-iso-wide" },
    kuromi: {
      name: "紫月夜读屋",
      front: "kuromi-preview-front",
      iso: "kuromi-preview-iso",
    },
    pompompurin: {
      name: "焦糖布丁屋",
      front: "pompompurin-preview-front",
      iso: "pompompurin-preview-iso",
    },
  };
  const gardenArt = {
    meadow: "meadow-garden",
    bridge: "bridge-garden",
    stars: "stars-garden",
  };

  function mount(parent, path, className, onLoad, onError) {
    if (!path || !path.startsWith("./assets/")) return;
    const image = new Image();
    image.className = className;
    image.alt = "";
    image.hidden = true;
    image.onload = () => {
      if (!image.isConnected) return;
      image.hidden = false;
      onLoad?.();
    };
    image.onerror = () => {
      image.remove();
      onError?.();
    };
    image.src = path;
    parent.prepend(image);
    return image;
  }

  function placeRoom(art, theme, view) {
    if (art.classList.contains("room-composite")) {
      mount(art, `${studioDirectory}${roomSamples[theme][view]}.webp`, "study-art-background",
        () => art.classList.add("has-rendered-room", "studio-room"));
      return;
    }
    const garden = view === "garden" && gardenArt[theme];
    if (!garden && (!roomThemes.includes(theme) || !["front", "iso"].includes(view))) return;
    const wide = view === "iso";
    const path = `${studioDirectory}${garden || `${theme}-${view}${wide ? "-wide" : ""}`}.webp`;
    mount(art, path, "study-art-background", () => {
      art.classList.add("has-rendered-room");
      art.classList.add("studio-room");
      art.classList.toggle("wide-room", wide);
      if (view !== "garden" && !wide && theme !== "rose") {
        mount(art, path, "study-art-foreground studio-desk");
      }
      if (!garden) {
        const props = document.createElement("section");
        props.className = "study-desk-props";
        props.setAttribute("aria-hidden", "true");
        const hasPaintedMug = !wide && ["strawberry", "cloud"].includes(theme);
        const propsOnDesk = hasPaintedMug ? ["notebook", "pencil"] : ["notebook", "pencil", "mug"];
        for (const name of propsOnDesk) {
          const prop = document.createElement("span");
          prop.className = `desk-${name}`;
          if (name === "mug") prop.append(document.createElement("i"));
          props.append(prop);
        }
        art.append(props);
      }
    }, () => {
      if (!art.isConnected) return;
      const roomFallback = ["honey", "rose"].includes(theme) ? "strawberry" : theme;
      const fallback = garden ? "strawberry-garden" : `${roomFallback}-${view}`;
      mount(art, `${draftDirectory}${fallback}.webp`, "study-art-background",
        () => art.classList.add("has-rendered-room"));
      if (view !== "garden") {
        mount(art, `${draftDirectory}${roomFallback}-${view}-desk.webp`, "study-art-foreground");
      }
    });
  }

  function placeCharacter(scene) {
    const anchor = scene.querySelector(".room-character-anchor");
    if (!anchor) return;
    const { character, view } = scene.dataset;
    if (!characters.includes(character) || !["front", "iso"].includes(view)) return;
    const studyPlush = character !== "bear";
    const path = studyPlush ? `${studioDirectory}${character}-${view}.webp` : `${draftDirectory}${character}-${view}.webp`;
    const previous = anchor.querySelector(".study-art-character:not(.companion-reading)");
    if (previous?.getAttribute("src") === path) return;
    previous?.remove();
    anchor.querySelector(".studio-role-frame")?.remove();
    anchor.classList.remove("has-art-character");
    const target = studyPlush ? document.createElement("div") : anchor;
    if (studyPlush) {
      const frame = document.createElement("div");
      frame.className = "studio-role-frame";
      target.className = "studio-role-artwork";
      frame.append(target);
      anchor.prepend(frame);
    }
    mount(target, path, "study-art-character", () => {
      anchor.classList.add("has-art-character");
      anchor.classList.toggle("studio-character", studyPlush);
      if (view === "front" && ["kitty", "cinnamoroll"].includes(character)) {
        mount(target, `${studioDirectory}${character}-reading.webp`, "study-art-character companion-reading",
          () => anchor.classList.add("has-reading-pose"));
      }
    });
  }

  return { placeRoom, placeCharacter, roomSamples };
})();
