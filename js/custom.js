(function () {
  const ASTRO_COLORS = [
    { name: "Lunar Blue", hex: "#A8D8EA" },
    { name: "Celestial Blue", hex: "#0072CE" },
    { name: "Blast-Off Blue", hex: "#009FDF" },
    { name: "Gamma Green", hex: "#64A70B" },
    { name: "Martian Green", hex: "#97D700" },
    { name: "Terra Green", hex: "#009A44" },
    { name: "Cosmic Orange", hex: "#FF5800" },
    { name: "Orbit Orange", hex: "#FF8F1C" },
    { name: "Solar Yellow", hex: "#FFD100" },
    { name: "Lift-Off Lemon", hex: "#F3E500" },
    { name: "Sunburst Yellow", hex: "#FFC72C" },
    { name: "Fireball Fuchsia", hex: "#E10098" },
    { name: "Pulsar Pink", hex: "#FF3EB5" },
    { name: "Plasma Pink", hex: "#F476B3" },
    { name: "Rocket Red", hex: "#DA291C" },
    { name: "Re-Entry Red", hex: "#C8102E" },
    { name: "Outrageous Orchid", hex: "#9E6EB5" },
    { name: "Gravity Grape", hex: "#6A2A82" },
    { name: "Planetary Purple", hex: "#5C068C" },
    { name: "Vulcan Green", hex: "#006A4E" },
    { name: "Venus Violet", hex: "#7A52C7" },
    { name: "Galactic Gold", hex: "#D4A017" },
    { name: "Groovy Gray", hex: "#9EA2A2" },
    { name: "Eclipse Black", hex: "#373634" }
  ];

  const DESIGNS = {
    dog: {
      name: "Golden Retriever",
      src: "/photos/custom/custom-dog.webp",
      layers: [
        { id: 0, label: "Layer 1", sourceRgb: [70, 145, 220], target: null },
        { id: 1, label: "Layer 2", sourceRgb: [65, 165, 85], target: null },
        { id: 2, label: "Layer 3", sourceRgb: [235, 195, 55], target: null },
        { id: 3, label: "Layer 4", sourceRgb: [215, 75, 65], target: null }
      ]
    },
    bison: {
      name: "Colorado Bison",
      src: "/photos/custom/custom-bison.jpg",
      layers: [
        { id: 0, label: "Layer 1", sourceRgb: [195, 200, 198], target: null },
        { id: 1, label: "Layer 2", sourceRgb: [176, 158, 130], target: null },
        { id: 2, label: "Layer 3", sourceRgb: [248, 202, 24], target: null },
        { id: 3, label: "Layer 4", sourceRgb: [214, 70, 82], target: null }
      ]
    }
  };

  const layers = DESIGNS.dog.layers.map((layer) => ({ ...layer, target: null }));
  let activeLayer = 0;
  let pickingMode = false;
  let originalImageData = null;
  let activeDesignKey = "dog";

  const canvas = document.getElementById("preview-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const emptyEl = document.getElementById("canvas-empty");
  const tolSlider = document.getElementById("tolerance-slider");
  const tolVal = document.getElementById("tolerance-val");
  const eyedropBtn = document.getElementById("eyedrop-btn");

  function hexToRgb(hex) {
    const h = hex.replace("#", "");
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }

  function rgbToHex(r, g, b) {
    return "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
  }

  function colorDist(r1, g1, b1, r2, g2, b2) {
    return Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2);
  }

  function renderLayerButtons() {
    const wrap = document.getElementById("layer-buttons");
    wrap.innerHTML = layers.map((l) => {
      const isActive = l.id === activeLayer;
      const swatchHex = l.target ? l.target.hex : rgbToHex(...l.sourceRgb);
      const sub = l.target ? l.target.name : "Original photo color";
      return `
        <button type="button" class="layer-btn${isActive ? " is-active" : ""}" data-layer="${l.id}">
          <span class="swatch-dot" style="background:${swatchHex}"></span>
          <span>
            <strong>Layer ${l.id + 1}</strong><br>
            <span>${sub}</span>
          </span>
        </button>`;
    }).join("");
    wrap.querySelectorAll("[data-layer]").forEach((btn) => {
      btn.addEventListener("click", () => selectLayer(Number(btn.dataset.layer)));
    });
    const label = document.getElementById("active-layer-label");
    if (label) label.textContent = layers[activeLayer].label;
    renderSummary();
  }

  function renderSwatches() {
    const grid = document.getElementById("swatch-grid");
    const currentTarget = layers[activeLayer].target?.name;
    grid.innerHTML = ASTRO_COLORS.map((c) => {
      const active = c.name === currentTarget ? " is-active" : "";
      return `
        <button type="button" class="swatch-btn${active}" title="${c.name} (${c.hex})" aria-label="${c.name}" data-swatch="${c.name}">
          <span class="swatch-dot" style="background:${c.hex}"></span>
          <span>${c.name.split(" ")[0]}</span>
        </button>`;
    }).join("");
    grid.querySelectorAll("[data-swatch]").forEach((btn) => {
      btn.addEventListener("click", () => applySwatch(btn.dataset.swatch));
    });
  }

  function renderSummary() {
    const list = document.getElementById("palette-summary");
    if (!list) return;
    list.innerHTML = layers.map((l) => {
      const name = l.target ? l.target.name : "Original photo color";
      return `<li><strong>Layer ${l.id + 1}:</strong> ${name}</li>`;
    }).join("") + "<li><strong>Layer 5:</strong> Eclipse Black (locked)</li>";
  }

  function selectLayer(id) {
    activeLayer = id;
    renderLayerButtons();
    renderSwatches();
  }

  function applySwatch(colorName) {
    const color = ASTRO_COLORS.find((c) => c.name === colorName);
    if (!color) return;
    layers[activeLayer].target = color;
    renderLayerButtons();
    renderSwatches();
    recolorCanvas();
  }

  function recolorCanvas() {
    if (!originalImageData) return;
    const src = originalImageData.data;
    const out = ctx.createImageData(originalImageData.width, originalImageData.height);
    const dst = out.data;
    const tol = Number(tolSlider.value);

    for (let i = 0; i < src.length; i += 4) {
      const r = src[i], g = src[i + 1], b = src[i + 2], a = src[i + 3];
      let matched = null;
      let bestDist = tol;

      for (const l of layers) {
        if (!l.target) continue;
        const d = colorDist(r, g, b, l.sourceRgb[0], l.sourceRgb[1], l.sourceRgb[2]);
        if (d < bestDist) {
          bestDist = d;
          matched = l;
        }
      }

      if (matched) {
        const [tr, tg, tb] = hexToRgb(matched.target.hex);
        const srcLum = (0.299 * r + 0.587 * g + 0.114 * b) || 1;
        const baseLum = (0.299 * matched.sourceRgb[0] + 0.587 * matched.sourceRgb[1] + 0.114 * matched.sourceRgb[2]) || 1;
        const shade = Math.max(0.55, Math.min(1.25, srcLum / baseLum));
        dst[i] = Math.min(255, tr * shade);
        dst[i + 1] = Math.min(255, tg * shade);
        dst[i + 2] = Math.min(255, tb * shade);
        dst[i + 3] = a;
      } else {
        dst[i] = r;
        dst[i + 1] = g;
        dst[i + 2] = b;
        dst[i + 3] = a;
      }
    }
    ctx.putImageData(out, 0, 0);
  }

  function loadImageOntoCanvas(img) {
    const maxDim = 900;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    originalImageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    if (emptyEl) emptyEl.hidden = true;
    recolorCanvas();
  }

  function switchDesign(key) {
    if (!DESIGNS[key]) return;
    activeDesignKey = key;
    const d = DESIGNS[key];
    document.querySelectorAll(".design-btn").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.design === key);
    });
    layers.length = 0;
    d.layers.forEach((l) => layers.push({ ...l, sourceRgb: [...l.sourceRgb], target: null }));
    activeLayer = 0;
    renderLayerButtons();
    renderSwatches();
    const nextImg = new Image();
    nextImg.onload = () => loadImageOntoCanvas(nextImg);
    nextImg.src = d.src;
  }

  function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => loadImageOntoCanvas(img);
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  function sampleFromCanvas(event) {
    if (!pickingMode || !originalImageData) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.round((event.clientX - rect.left) * (canvas.width / rect.width));
    const y = Math.round((event.clientY - rect.top) * (canvas.height / rect.height));
    if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) return;
    const pixel = ctx.getImageData(x, y, 1, 1).data;
    layers[activeLayer].sourceRgb = [pixel[0], pixel[1], pixel[2]];
    pickingMode = false;
    canvas.style.cursor = "crosshair";
    if (eyedropBtn) eyedropBtn.setAttribute("aria-pressed", "false");
    renderLayerButtons();
    recolorCanvas();
  }

  document.querySelectorAll(".design-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchDesign(btn.dataset.design));
  });
  document.getElementById("photo-upload")?.addEventListener("change", handleFileUpload);
  document.getElementById("photo-upload-replace")?.addEventListener("change", handleFileUpload);
  canvas.addEventListener("click", sampleFromCanvas);

  tolSlider?.addEventListener("input", () => {
    if (tolVal) tolVal.textContent = tolSlider.value;
    recolorCanvas();
  });

  document.getElementById("reset-btn")?.addEventListener("click", () => {
    layers.forEach((l) => {
      l.target = null;
    });
    renderLayerButtons();
    renderSwatches();
    recolorCanvas();
  });

  document.getElementById("high-contrast-btn")?.addEventListener("click", () => {
    const testColors = [
      { name: "Rocket Red", hex: "#E31C23" },
      { name: "Planetary Purple", hex: "#5B0F8B" },
      { name: "Blast-Off Blue", hex: "#0095C8" },
      { name: "Gamma Green", hex: "#64A70B" }
    ];
    layers.forEach((l, i) => {
      if (testColors[i]) l.target = testColors[i];
    });
    if (tolSlider) tolSlider.value = 90;
    if (tolVal) tolVal.textContent = "90";
    renderLayerButtons();
    renderSwatches();
    recolorCanvas();
  });

  eyedropBtn?.addEventListener("click", () => {
    pickingMode = !pickingMode;
    eyedropBtn.setAttribute("aria-pressed", pickingMode ? "true" : "false");
    canvas.style.cursor = pickingMode ? "copy" : "crosshair";
  });

  function customFramed() {
    return document.querySelector('input[name="custom-frame"]:checked')?.value === "framed";
  }

  function updateCustomPrice() {
    const framed = customFramed();
    const price = framed ? 75 : 60;
    const priceEl = document.getElementById("custom-price");
    const addCustomBtn = document.getElementById("add-custom-cart-btn");
    if (priceEl) priceEl.textContent = "$" + price;
    if (addCustomBtn) addCustomBtn.textContent = "Add Custom Piece to Cart — $" + price;
  }

  document.querySelectorAll('input[name="custom-frame"]').forEach((input) => {
    input.addEventListener("change", updateCustomPrice);
  });
  updateCustomPrice();

  const addCustomBtn = document.getElementById("add-custom-cart-btn");
  addCustomBtn?.addEventListener("click", () => {
    const warnEl = document.getElementById("custom-color-warning");
    if (layers.every((l) => !l.target)) {
      if (warnEl) warnEl.hidden = false;
      return;
    }
    if (warnEl) warnEl.hidden = true;
    const framed = customFramed();
    const price = framed ? 75 : 60;
    const colorNotes = layers.map((l) => `${l.id + 1}: ${l.target ? l.target.name : "Original"}`).join(" | ");
    const item = {
      title: "Custom Colored " + DESIGNS[activeDesignKey].name + " (" + colorNotes + ")" + (framed ? " (Framed)" : ""),
      src: DESIGNS[activeDesignKey].src,
      framed,
      custom: true,
      price,
      qty: 1
    };
    if (typeof window.addItem === "function") {
      window.addItem(item);
    } else {
      const c = typeof window.getCart === "function" ? window.getCart() : [];
      c.push(item);
      if (typeof window.saveCart === "function") window.saveCart(c);
    }
    if (typeof window.flashAdded === "function") {
      window.flashAdded(addCustomBtn, "Add Custom Piece to Cart — $" + price);
    }
  });

  renderLayerButtons();
  renderSwatches();
  switchDesign("dog");
})();
