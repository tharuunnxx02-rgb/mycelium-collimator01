(() => {
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const levelDisplay = document.getElementById("level-display");
  const nodesDisplay = document.getElementById("nodes-display");
  const scoreDisplay = document.getElementById("score-display");
  const timerDisplay = document.getElementById("timer-display");
  const levelNameEl = document.getElementById("level-name");
  const winBanner = document.getElementById("win-banner");
  const gameoverBanner = document.getElementById("gameover-banner");
  const startBanner = document.getElementById("start-banner");
  const winSub = document.getElementById("win-sub");

  const btnStart = document.getElementById("btn-start");
  const btnRetry = document.getElementById("btn-retry");

  const btnPrev = document.getElementById("btn-prev");
  const btnNext = document.getElementById("btn-next");
  const btnReset = document.getElementById("btn-reset");
  const btnMute = document.getElementById("btn-mute");
  const btnContinue = document.getElementById("btn-continue");

  // Color wavelengths
  const COLORS = {
    cyan: { hex: "#3ef2c8", glow: "rgba(62, 242, 200, 0.55)", label: "Cyan" },
    amber: { hex: "#ffbe4f", glow: "rgba(255, 190, 79, 0.55)", label: "Amber" },
    magenta: { hex: "#e95cff", glow: "rgba(233, 92, 255, 0.55)", label: "Magenta" },
  };

  // Web Audio API simple synth for node activation & win chime
  let audioCtx = null;
  let muted = false;

  function playTone(freq, duration = 0.14, type = "sine", vol = 0.08) {
    if (muted) return;
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  }

  // Levels use normalized coordinates (0..1) so it adapts to any single-screen size
  const LEVELS = [
    {
      name: "I. Tutorial Chamber",
      emitters: [{ x: 0.12, y: 0.5, angle: 0, color: "cyan" }],
      nodes: [{ x: 0.84, y: 0.52, color: "cyan", r: 24, openAngle: Math.PI }],
      obstacles: [],
      reflectiveWalls: [{ x1: 0.62, y1: 0.18, x2: 0.76, y2: 0.32 }],
      optics: [{ type: "collimator", x: 0.36, y: 0.5, angle: -0.2 }],
    },
    {
      name: "II. Twin Bumpers",
      emitters: [{ x: 0.1, y: 0.5, angle: 0, color: "cyan" }],
      nodes: [
        { x: 0.86, y: 0.22, color: "cyan", r: 22, openAngle: Math.PI },
        { x: 0.86, y: 0.78, color: "cyan", r: 22, openAngle: Math.PI },
      ],
      obstacles: [{ x: 0.55, y: 0.5, w: 0.05, h: 0.22 }],
      reflectiveWalls: [
        { x1: 0.58, y1: 0.14, x2: 0.72, y2: 0.26 },
        { x1: 0.58, y1: 0.86, x2: 0.72, y2: 0.74 },
        { x1: 0.44, y1: 0.42, x2: 0.52, y2: 0.58 },
      ],
      sporeZones: [{ x: 0.65, y: 0.5, r: 0.05, vx: 0.35, vy: 0.45 }],
      optics: [
        { type: "splitter", x: 0.3, y: 0.5, angle: 0 },
        { type: "collimator", x: 0.3, y: 0.22, angle: 0 },
        { type: "mirror", x: 0.3, y: 0.78, angle: -Math.PI * 0.25 },
      ],
    },
    {
      name: "III. Chromatic Shift",
      emitters: [{ x: 0.1, y: 0.3, angle: 0, color: "cyan" }],
      nodes: [
        { x: 0.86, y: 0.3, color: "amber", r: 22 },
        { x: 0.86, y: 0.72, color: "cyan", r: 22 },
      ],
      obstacles: [
        { x: 0.46, y: 0.18, w: 0.04, h: 0.28 },
        { x: 0.62, y: 0.62, w: 0.04, h: 0.28 },
      ],
      reflectiveWalls: [{ x1: 0.72, y1: 0.86, x2: 0.84, y2: 0.74 }],
      optics: [
        { type: "splitter", x: 0.3, y: 0.3, angle: 0 },
        { type: "shifter", x: 0.55, y: 0.3, angle: 0, targetColor: "amber" },
        { type: "mirror", x: 0.3, y: 0.72, angle: -Math.PI * 0.25 },
      ],
    },
    {
      name: "IV. Subterranean Maze",
      emitters: [{ x: 0.08, y: 0.8, angle: 0, color: "cyan" }],
      nodes: [
        { x: 0.88, y: 0.2, color: "magenta", r: 22 },
        { x: 0.88, y: 0.5, color: "amber", r: 22 },
      ],
      obstacles: [
        { x: 0.32, y: 0.55, w: 0.04, h: 0.45 },
        { x: 0.58, y: 0.32, w: 0.04, h: 0.42 },
      ],
      sporeZones: [{ x: 0.72, y: 0.35, r: 0.055 }],
      optics: [
        { type: "mirror", x: 0.2, y: 0.8, angle: -Math.PI * 0.25 },
        { type: "splitter", x: 0.2, y: 0.2, angle: Math.PI * 0.5 },
        { type: "shifter", x: 0.45, y: 0.2, angle: 0, targetColor: "magenta" },
        { type: "mirror", x: 0.45, y: 0.5, angle: Math.PI * 0.25 },
        { type: "shifter", x: 0.72, y: 0.5, angle: 0, targetColor: "amber" },
      ],
    },
    {
      name: "V. Resonance Core",
      emitters: [
        { x: 0.08, y: 0.25, angle: 0, color: "cyan" },
        { x: 0.08, y: 0.75, angle: 0, color: "amber" },
      ],
      nodes: [
        { x: 0.88, y: 0.2, color: "amber", r: 22 },
        { x: 0.88, y: 0.5, color: "magenta", r: 22 },
        { x: 0.88, y: 0.8, color: "cyan", r: 22 },
      ],
      obstacles: [
        { x: 0.48, y: 0.25, w: 0.04, h: 0.24 },
        { x: 0.48, y: 0.75, w: 0.04, h: 0.24 },
      ],
      optics: [
        { type: "mirror", x: 0.26, y: 0.25, angle: Math.PI * 0.25 },
        { type: "mirror", x: 0.26, y: 0.75, angle: -Math.PI * 0.25 },
        { type: "splitter", x: 0.65, y: 0.5, angle: 0 },
        { type: "shifter", x: 0.75, y: 0.2, angle: 0, targetColor: "amber" },
        { type: "shifter", x: 0.75, y: 0.5, angle: 0, targetColor: "magenta" },
      ],
    },
  ];

  let currentLevelIdx = 0;
  let score = 0;
  let timeLeft = 60;
  let holdTime = 0;
  let lastTick = performance.now();
  let gameStarted = false;
  let gameOver = false;
  let state = null;
  let selectedOptic = null;
  let draggingOptic = null;
  let aimingOptic = null;
  let dragOffset = { x: 0, y: 0 };
  let levelWon = false;
  let particles = [];
  let bgMushrooms = [];
  let bgMotes = [];
  let time = 0;

  function initBackground(w, h) {
    bgMushrooms = [];
    const count = Math.max(10, Math.floor(w / 75));
    const palette = ["#3ef2c8", "#38bdf8", "#e95cff", "#ffbe4f"];
    for (let i = 0; i < count; i++) {
      const x = (i + 0.5) * (w / count) + (Math.random() - 0.5) * 45;
      const scale = 0.55 + Math.random() * 0.95;
      const stemH = (35 + Math.random() * 70) * scale;
      const capR = (16 + Math.random() * 24) * scale;
      const y = h - 6 - Math.random() * 22;
      const color = palette[Math.floor(Math.random() * palette.length)];
      bgMushrooms.push({
        x,
        y,
        stemH,
        capR,
        lean: (Math.random() - 0.5) * 14,
        color,
        phase: Math.random() * Math.PI * 2,
      });
    }

    bgMotes = [];
    for (let i = 0; i < 42; i++) {
      bgMotes.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 0.8 + Math.random() * 1.8,
        vy: -0.12 - Math.random() * 0.25,
        vx: (Math.random() - 0.5) * 0.15,
        phase: Math.random() * Math.PI * 2,
        color: palette[Math.floor(Math.random() * palette.length)],
      });
    }
  }

  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = rect.width * window.devicePixelRatio;
    canvas.height = rect.height * window.devicePixelRatio;
    ctx.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);
    initBackground(rect.width, rect.height);
  }

  function loadLevel(idx) {
    currentLevelIdx = (idx + LEVELS.length) % LEVELS.length;
    const def = LEVELS[currentLevelIdx];
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;

    state = {
      emitters: def.emitters.map((e) => ({ ...e, px: e.x * w, py: e.y * h })),
      nodes: def.nodes.map((n) => ({
        ...n,
        px: n.x * w,
        py: n.y * h,
        charge: 0,
        active: false,
        scored: false,
      })),
      obstacles: def.obstacles.map((o) => ({
        px: o.x * w - (o.w * w) / 2,
        py: o.y * h - (o.h * h) / 2,
        pw: o.w * w,
        ph: o.h * h,
      })),
      reflectiveWalls: (def.reflectiveWalls || []).map((rw) => ({
        x1: rw.x1 * w,
        y1: rw.y1 * h,
        x2: rw.x2 * w,
        y2: rw.y2 * h,
      })),
      sporeZones: (def.sporeZones || []).map((sz) => ({
        px: sz.x * w,
        py: sz.y * h,
        r: sz.r * Math.min(w, h),
        vx: sz.vx || 0,
        vy: sz.vy || 0,
      })),
      optics: def.optics.map((op, i) => ({
        id: i,
        ...op,
        px: op.x * w,
        py: op.y * h,
        radius: 24,
      })),
      beams: [],
    };

    selectedOptic = null;
    draggingOptic = null;
    aimingOptic = null;
    levelWon = false;
    gameOver = false;
    holdTime = 0;
    timeLeft = 60;
    lastTick = performance.now();
    timerDisplay.textContent = "60s";
    winBanner.classList.add("hidden");
    gameoverBanner.classList.add("hidden");
    levelDisplay.textContent = `${currentLevelIdx + 1} / ${LEVELS.length}`;
    levelNameEl.textContent = def.name;
    updateRays();
  }

  // Raycasting helpers
  function intersectSegment(rx, ry, rdx, rdy, x1, y1, x2, y2) {
    const v1x = rx - x1;
    const v1y = ry - y1;
    const v2x = x2 - x1;
    const v2y = y2 - y1;
    const v3x = -rdy;
    const v3y = rdx;

    const dot = v2x * v3x + v2y * v3y;
    if (Math.abs(dot) < 1e-6) return null;

    const t1 = (v2x * v1y - v2y * v1x) / dot;
    const t2 = (v1x * v3x + v1y * v3y) / dot;

    if (t1 > 2 && t2 >= 0 && t2 <= 1) {
      return { t: t1, x: rx + rdx * t1, y: ry + rdy * t1 };
    }
    return null;
  }

  function intersectCircle(rx, ry, rdx, rdy, cx, cy, r) {
    const fx = rx - cx;
    const fy = ry - cy;
    const b = 2 * (fx * rdx + fy * rdy);
    const c = fx * fx + fy * fy - r * r;
    let disc = b * b - 4 * c;
    if (disc < 0) return null;
    disc = Math.sqrt(disc);
    const t1 = (-b - disc) / 2;
    if (t1 > 2) {
      return { t: t1, x: rx + rdx * t1, y: ry + rdy * t1 };
    }
    return null;
  }

  function traceBeam(x, y, angle, color, depth, beams, bouncedOffBumper = false) {
    if (depth > 14) return;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;

    let closest = { t: 2000, x: x + dx * 2000, y: y + dy * 2000, hit: null };

    // Screen bounds
    const bounds = [
      [0, 0, w, 0],
      [w, 0, w, h],
      [w, h, 0, h],
      [0, h, 0, 0],
    ];
    for (const [x1, y1, x2, y2] of bounds) {
      const hit = intersectSegment(x, y, dx, dy, x1, y1, x2, y2);
      if (hit && hit.t < closest.t) closest = { ...hit, hit: { type: "wall" } };
    }

    // Obstacles
    for (const ob of state.obstacles) {
      const edges = [
        [ob.px, ob.py, ob.px + ob.pw, ob.py],
        [ob.px + ob.pw, ob.py, ob.px + ob.pw, ob.py + ob.ph],
        [ob.px + ob.pw, ob.py + ob.ph, ob.px, ob.py + ob.ph],
        [ob.px, ob.py + ob.ph, ob.px, ob.py],
      ];
      for (const [x1, y1, x2, y2] of edges) {
        const hit = intersectSegment(x, y, dx, dy, x1, y1, x2, y2);
        if (hit && hit.t < closest.t) closest = { ...hit, hit: { type: "obstacle" } };
      }
    }

    // Reflective angled walls
    for (const rw of state.reflectiveWalls) {
      const hit = intersectSegment(x, y, dx, dy, rw.x1, rw.y1, rw.x2, rw.y2);
      if (hit && hit.t < closest.t) closest = { ...hit, hit: { type: "reflectiveWall", obj: rw } };
    }

    // Glowing spore zones (absorb beams on touch)
    for (const sz of state.sporeZones) {
      const hit = intersectCircle(x, y, dx, dy, sz.px, sz.py, sz.r);
      if (hit && hit.t < closest.t) closest = { ...hit, hit: { type: "sporeZone" } };
    }

    // Nodes
    for (const node of state.nodes) {
      const hit = intersectCircle(x, y, dx, dy, node.px, node.py, node.r);
      if (hit && hit.t < closest.t) closest = { ...hit, hit: { type: "node", obj: node } };
    }

    // Optics
    for (const op of state.optics) {
      const len = 24;
      const cos = Math.cos(op.angle);
      const sin = Math.sin(op.angle);
      const x1 = op.px - cos * len;
      const y1 = op.py - sin * len;
      const x2 = op.px + cos * len;
      const y2 = op.py + sin * len;
      const hit = intersectSegment(x, y, dx, dy, x1, y1, x2, y2);
      if (hit && hit.t < closest.t) closest = { ...hit, hit: { type: "optic", obj: op } };
    }

    beams.push({ x1: x, y1: y, x2: closest.x, y2: closest.y, color });

    if (!closest.hit) return;

    if (closest.hit.type === "node") {
      const node = closest.hit.obj;
      const openAngle = node.openAngle !== undefined ? node.openAngle : Math.PI;
      const hitAngle = Math.atan2(closest.y - node.py, closest.x - node.px);
      let diff = Math.abs(hitAngle - openAngle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      const throughOpening = diff <= Math.PI * 0.32;

      if (node.color === color && bouncedOffBumper && throughOpening) {
        node.hitThisFrame = true;
      }
      return;
    }

    if (closest.hit.type === "reflectiveWall") {
      const rw = closest.hit.obj;
      const wx = rw.x2 - rw.x1;
      const wy = rw.y2 - rw.y1;
      const len = Math.hypot(wx, wy) || 1;
      const nx = -wy / len;
      const ny = wx / len;
      const dot = dx * nx + dy * ny;
      const rx = dx - 2 * dot * nx;
      const ry = dy - 2 * dot * ny;
      traceBeam(closest.x, closest.y, Math.atan2(ry, rx), color, depth + 1, beams, true);
      return;
    }

    if (closest.hit.type === "optic") {
      const op = closest.hit.obj;
      if (op.type === "mirror") {
        const nx = -Math.sin(op.angle);
        const ny = Math.cos(op.angle);
        const dot = dx * nx + dy * ny;
        const rx = dx - 2 * dot * nx;
        const ry = dy - 2 * dot * ny;
        traceBeam(closest.x, closest.y, Math.atan2(ry, rx), color, depth + 1, beams, bouncedOffBumper);
      } else if (op.type === "splitter") {
        // Passes straight through AND reflects 90 deg
        traceBeam(closest.x, closest.y, angle, color, depth + 1, beams, bouncedOffBumper);
        const nx = -Math.sin(op.angle);
        const ny = Math.cos(op.angle);
        const dot = dx * nx + dy * ny;
        const rx = dx - 2 * dot * nx;
        const ry = dy - 2 * dot * ny;
        traceBeam(closest.x, closest.y, Math.atan2(ry, rx), color, depth + 1, beams, bouncedOffBumper);
      } else if (op.type === "shifter") {
        traceBeam(closest.x, closest.y, angle, op.targetColor, depth + 1, beams, bouncedOffBumper);
      } else if (op.type === "collimator") {
        // Fungal collimator node: narrows beam into two tight parallel rays
        const dirX = Math.cos(op.angle);
        const dirY = Math.sin(op.angle);
        const perpX = -dirY;
        const perpY = dirX;
        const offset = 7;
        traceBeam(op.px + perpX * offset, op.py + perpY * offset, op.angle, color, depth + 1, beams, bouncedOffBumper);
        traceBeam(op.px - perpX * offset, op.py - perpY * offset, op.angle, color, depth + 1, beams, bouncedOffBumper);
      }
    }
  }

  function triggerLevelWin() {
    if (levelWon) return;
    levelWon = true;
    playTone(660, 0.14, "sine", 0.09);
    setTimeout(() => playTone(880, 0.24, "sine", 0.1), 110);

    const isFinal = currentLevelIdx === LEVELS.length - 1;
    const winTitle = winBanner.querySelector("h2");
    if (isFinal) {
      winTitle.textContent = "FINAL VICTORY";
      winSub.textContent = `All subterranean chambers harmonized! Final Score: ${score}`;
      btnContinue.textContent = "Play Again ↺";
    } else {
      winTitle.textContent = "COLONY NOURISHED";
      winSub.textContent = "All mycelium nodes are resonating.";
      btnContinue.textContent = "Next Chamber →";
    }
    winBanner.classList.remove("hidden");
  }

  function updateRays() {
    if (!state) return;
    for (const node of state.nodes) node.hitThisFrame = false;

    const beams = [];
    for (const em of state.emitters) {
      traceBeam(em.px, em.py, em.angle, em.color, 0, beams);
    }
    state.beams = beams;

    let activeCount = 0;
    for (const node of state.nodes) {
      const wasActive = node.active;
      node.active = !!node.hitThisFrame;
      if (node.active && !wasActive) {
        if (!node.scored) {
          node.scored = true;
          score += 100;
          scoreDisplay.textContent = score;
        }
        playTone(520 + activeCount * 110, 0.16, "triangle", 0.09);
      }
      if (node.active) activeCount++;
    }

    nodesDisplay.textContent = `${activeCount} / ${state.nodes.length}`;

    if (activeCount === state.nodes.length && state.nodes.length > 0 && !levelWon) {
      if (currentLevelIdx !== 1) {
        triggerLevelWin();
      }
    } else if (currentLevelIdx === 1) {
      holdTime = 0;
    }
  }

  // Drawing
  function drawBackground(w, h) {
    // Deep cavern gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, "#04070b");
    bgGrad.addColorStop(0.65, "#071018");
    bgGrad.addColorStop(1, "#0b1a22");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Distant cavern floor ridge
    ctx.fillStyle = "#060d13";
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 40) {
      const y = h - 28 - Math.sin(x * 0.008) * 14 - Math.cos(x * 0.02) * 6;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Glowing underground mushrooms
    for (const m of bgMushrooms) {
      const pulse = 0.72 + Math.sin(time * 0.025 + m.phase) * 0.28;
      const topX = m.x + m.lean;
      const topY = m.y - m.stemH;

      // Stem
      ctx.strokeStyle = "rgba(110, 160, 155, 0.22)";
      ctx.lineWidth = Math.max(2, m.capR * 0.2);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.quadraticCurveTo(m.x + m.lean * 0.3, m.y - m.stemH * 0.5, topX, topY);
      ctx.stroke();

      // Cap glow
      ctx.save();
      ctx.globalAlpha = 0.18 * pulse;
      const glow = ctx.createRadialGradient(topX, topY, 2, topX, topY, m.capR * 2.2);
      glow.addColorStop(0, m.color);
      glow.addColorStop(1, "transparent");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(topX, topY, m.capR * 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Mushroom cap dome
      ctx.globalAlpha = 0.36 * pulse;
      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.arc(topX, topY, m.capR, Math.PI, 0, false);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Drifting ambient spore motes
    for (const mote of bgMotes) {
      mote.x += mote.vx;
      mote.y += mote.vy;
      if (mote.y < -10) {
        mote.y = h + 10;
        mote.x = Math.random() * w;
      }
      if (mote.x < 0) mote.x = w;
      if (mote.x > w) mote.x = 0;

      const alpha = 0.18 + Math.sin(time * 0.04 + mote.phase) * 0.12;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = mote.color;
      ctx.beginPath();
      ctx.arc(mote.x, mote.y, mote.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawGrid(w, h) {
    ctx.strokeStyle = "rgba(62, 242, 200, 0.04)";
    ctx.lineWidth = 1;
    const step = 40;
    ctx.beginPath();
    for (let x = 0; x < w; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = 0; y < h; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();
  }

  function drawBeams() {
    for (const b of state.beams) {
      const col = COLORS[b.color];
      ctx.save();
      ctx.lineCap = "round";

      // Wide outer bioluminescent glow
      ctx.strokeStyle = col.glow;
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();

      // Main colored beam
      ctx.strokeStyle = col.hex;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();

      // Crisp inner filament
      ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();

      // Animated traveling energy pulses along the beam
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.2;
      ctx.setLineDash([8, 22]);
      ctx.lineDashOffset = -time * 2.4;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.restore();

      // Spawn flowing spore particles
      if (Math.random() < 0.35) {
        const t = Math.random();
        particles.push({
          x: b.x1 + (b.x2 - b.x1) * t,
          y: b.y1 + (b.y2 - b.y1) * t,
          vx: (b.x2 - b.x1) * 0.008,
          vy: (b.y2 - b.y1) * 0.008,
          life: 1,
          color: col.hex,
        });
      }
    }
  }

  function drawParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.03;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawObstacles() {
    for (const ob of state.obstacles) {
      ctx.fillStyle = "#101822";
      ctx.strokeStyle = "rgba(124, 163, 155, 0.25)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(ob.px, ob.py, ob.pw, ob.ph, 6);
      ctx.fill();
      ctx.stroke();
    }
  }

  function drawSporeZones() {
    for (const sz of state.sporeZones) {
      const pulse = 1 + Math.sin(time * 0.05) * 0.08;
      ctx.save();
      ctx.translate(sz.px, sz.py);

      const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, sz.r * 1.4 * pulse);
      grad.addColorStop(0, "rgba(168, 85, 247, 0.45)");
      grad.addColorStop(0.65, "rgba(168, 85, 247, 0.16)");
      grad.addColorStop(1, "transparent");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, sz.r * 1.4 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(192, 132, 252, 0.55)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, sz.r * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  function drawReflectiveWalls() {
    for (const rw of state.reflectiveWalls) {
      ctx.save();
      ctx.lineCap = "round";
      ctx.strokeStyle = "rgba(125, 211, 252, 0.3)";
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(rw.x1, rw.y1);
      ctx.lineTo(rw.x2, rw.y2);
      ctx.stroke();

      ctx.strokeStyle = "#bae6fd";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(rw.x1, rw.y1);
      ctx.lineTo(rw.x2, rw.y2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawEmitters() {
    for (const em of state.emitters) {
      const col = COLORS[em.color];
      const pulse = 1 + Math.sin(time * 0.08) * 0.14;

      ctx.save();
      ctx.translate(em.px, em.py);

      // Outer glowing aura
      const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 42 * pulse);
      aura.addColorStop(0, col.glow);
      aura.addColorStop(1, "transparent");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, 42 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Rotating collimator ring
      ctx.save();
      ctx.rotate(time * 0.025);
      ctx.strokeStyle = col.hex;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      ctx.rotate(em.angle);

      // Emitter housing
      ctx.shadowColor = col.hex;
      ctx.shadowBlur = 16;
      ctx.fillStyle = "#0b1620";
      ctx.strokeStyle = col.hex;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glowing core & nozzle
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(0, 0, 5.5 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = col.hex;
      ctx.beginPath();
      ctx.moveTo(11, -6);
      ctx.lineTo(24, 0);
      ctx.lineTo(11, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Emit fictional particle bursts from the source nozzle
      if (Math.random() < 0.65) {
        const spread = (Math.random() - 0.5) * 0.16;
        const speed = 2.2 + Math.random() * 2.0;
        const a = em.angle + spread;
        particles.push({
          x: em.px + Math.cos(em.angle) * 22,
          y: em.py + Math.sin(em.angle) * 22,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          life: 1,
          color: Math.random() < 0.3 ? "#ffffff" : col.hex,
        });
      }
    }
  }

  function drawNodes() {
    for (const n of state.nodes) {
      const col = COLORS[n.color];
      const pulse = n.active ? 1 + Math.sin(time * 0.08) * 0.12 : 1;

      ctx.save();
      ctx.translate(n.px, n.py);
      ctx.scale(pulse, pulse);

      if (n.active) {
        ctx.shadowColor = col.hex;
        ctx.shadowBlur = 22;
      }

      ctx.fillStyle = n.active ? col.glow : "rgba(14, 24, 34, 0.9)";
      ctx.beginPath();
      ctx.arc(0, 0, n.r, 0, Math.PI * 2);
      ctx.fill();

      // Draw outer shell with a visible directional opening
      const openAngle = n.openAngle !== undefined ? n.openAngle : Math.PI;
      const gap = Math.PI * 0.32;
      ctx.strokeStyle = col.hex;
      ctx.lineWidth = n.active ? 3.5 : 2.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(0, 0, n.r, openAngle + gap, openAngle + Math.PI * 2 - gap);
      ctx.stroke();

      // Inner spore core
      ctx.fillStyle = n.active ? "#ffffff" : col.hex;
      ctx.beginPath();
      ctx.arc(0, 0, n.active ? 7 : 4, 0, Math.PI * 2);
      ctx.fill();

      // 3-second hold progress ring in Chamber II
      if (currentLevelIdx === 1 && n.active && holdTime > 0) {
        const progress = Math.min(1, holdTime / 3.0);
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, n.r + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawOptics() {
    for (const op of state.optics) {
      const isSel = selectedOptic === op;
      ctx.save();
      ctx.translate(op.px, op.py);

      // Selection ring & mouse-aim handle
      if (isSel) {
        ctx.strokeStyle = "rgba(62, 242, 200, 0.45)";
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, op.radius + 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Aim handle extending along op.angle
        const hx = Math.cos(op.angle) * (op.radius + 14);
        const hy = Math.sin(op.angle) * (op.radius + 14);
        ctx.strokeStyle = "rgba(62, 242, 200, 0.7)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(hx, hy);
        ctx.stroke();

        ctx.fillStyle = "#3ef2c8";
        ctx.beginPath();
        ctx.arc(hx, hy, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.rotate(op.angle);

      if (op.type === "mirror") {
        ctx.strokeStyle = "#9efce6";
        ctx.lineWidth = 5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-22, 0);
        ctx.lineTo(22, 0);
        ctx.stroke();
      } else if (op.type === "splitter") {
        ctx.strokeStyle = "#7dd3fc";
        ctx.lineWidth = 4;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(-22, 0);
        ctx.lineTo(22, 0);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (op.type === "shifter") {
        const col = COLORS[op.targetColor];
        ctx.fillStyle = col.glow;
        ctx.strokeStyle = col.hex;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(-20, -7, 40, 14, 5);
        ctx.fill();
        ctx.stroke();
      } else if (op.type === "collimator") {
        // Fungal collimator node: organic bioluminescent lens with parallel focal slits
        ctx.fillStyle = "rgba(62, 242, 200, 0.16)";
        ctx.strokeStyle = "#3ef2c8";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(0, 0, 10, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Parallel ray slits
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-6, -7);
        ctx.lineTo(10, -7);
        ctx.moveTo(-6, 7);
        ctx.lineTo(10, 7);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  function drawTutorialHints(w, h) {
    if (currentLevelIdx !== 0 || levelWon) return;
    const x = 24;
    const y = 22;
    const boxW = Math.min(360, w - 48);
    const boxH = 88;

    ctx.save();
    ctx.fillStyle = "rgba(8, 15, 22, 0.82)";
    ctx.strokeStyle = "rgba(62, 242, 200, 0.35)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(x, y, boxW, boxH, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#3ef2c8";
    ctx.font = "700 11px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText("TUTORIAL: COLLIMATOR CONTROLS", x + 14, y + 20);

    ctx.fillStyle = "#c8e6df";
    ctx.font = "12px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText("• Select: Click the fungal collimator", x + 14, y + 40);
    ctx.fillText("• Rotate: Press A / D, Arrow keys, or Scroll", x + 14, y + 58);
    ctx.fillText("• Aim: Drag the cyan knob (or Right-click) at the bumper", x + 14, y + 76);
    ctx.restore();
  }

  function loop() {
    const now = performance.now();
    const dt = (now - lastTick) / 1000;
    lastTick = now;

    if (gameStarted && !levelWon && !gameOver) {
      timeLeft = Math.max(0, timeLeft - dt);
      timerDisplay.textContent = `${Math.ceil(timeLeft)}s`;
      if (timeLeft <= 0) {
        gameOver = true;
        playTone(180, 0.3, "sawtooth", 0.06);
        gameoverBanner.classList.remove("hidden");
      }
    }

    // Move drifting spore zones slowly across the room
    if (state && state.sporeZones.length > 0 && !levelWon && !gameOver) {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      let moved = false;
      for (const sz of state.sporeZones) {
        if (sz.vx || sz.vy) {
          sz.px += sz.vx;
          sz.py += sz.vy;
          if (sz.px < w * 0.2 || sz.px > w * 0.8) sz.vx *= -1;
          if (sz.py < h * 0.15 || sz.py > h * 0.85) sz.vy *= -1;
          moved = true;
        }
      }
      if (moved) updateRays();
    }

    // Level 2: require both targets to stay active for 3 seconds
    if (currentLevelIdx === 1 && state && !levelWon && !gameOver) {
      const allActive = state.nodes.length > 0 && state.nodes.every((n) => n.active);
      if (allActive) {
        holdTime += dt;
        if (holdTime >= 3.0) {
          triggerLevelWin();
        }
      } else {
        holdTime = 0;
      }
    }

    time++;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    ctx.clearRect(0, 0, w, h);

    drawBackground(w, h);
    drawGrid(w, h);
    if (state) {
      drawBeams();
      drawParticles();
      drawObstacles();
      drawSporeZones();
      drawReflectiveWalls();
      drawEmitters();
      drawNodes();
      drawOptics();
      drawTutorialHints(w, h);
    }

    requestAnimationFrame(loop);
  }

  // Input handling
  function getPointerPos(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  canvas.addEventListener("pointerdown", (e) => {
    if (!gameStarted || levelWon || gameOver) return;
    const pos = getPointerPos(e);

    // Check if clicking the aim handle of the currently selected optic
    if (selectedOptic) {
      const hx = selectedOptic.px + Math.cos(selectedOptic.angle) * (selectedOptic.radius + 14);
      const hy = selectedOptic.py + Math.sin(selectedOptic.angle) * (selectedOptic.radius + 14);
      if (Math.hypot(pos.x - hx, pos.y - hy) <= 12) {
        aimingOptic = selectedOptic;
        canvas.style.cursor = "crosshair";
        return;
      }
    }

    let found = null;
    for (let i = state.optics.length - 1; i >= 0; i--) {
      const op = state.optics[i];
      if (Math.hypot(pos.x - op.px, pos.y - op.py) <= op.radius + 6) {
        found = op;
        break;
      }
    }
    selectedOptic = found;
    if (found) {
      if (e.button === 2 || e.shiftKey) {
        aimingOptic = found;
        found.angle = Math.atan2(pos.y - found.py, pos.x - found.px);
        updateRays();
        canvas.style.cursor = "crosshair";
      } else {
        draggingOptic = found;
        dragOffset.x = pos.x - found.px;
        dragOffset.y = pos.y - found.py;
        canvas.style.cursor = "grabbing";
      }
    }
  });

  window.addEventListener("pointermove", (e) => {
    if (aimingOptic) {
      const pos = getPointerPos(e);
      aimingOptic.angle = Math.atan2(pos.y - aimingOptic.py, pos.x - aimingOptic.px);
      updateRays();
      return;
    }
    if (!draggingOptic) {
      const pos = getPointerPos(e);
      let cursor = "default";
      if (selectedOptic) {
        const hx = selectedOptic.px + Math.cos(selectedOptic.angle) * (selectedOptic.radius + 14);
        const hy = selectedOptic.py + Math.sin(selectedOptic.angle) * (selectedOptic.radius + 14);
        if (Math.hypot(pos.x - hx, pos.y - hy) <= 12) cursor = "crosshair";
      }
      if (cursor === "default" && state) {
        for (const op of state.optics) {
          if (Math.hypot(pos.x - op.px, pos.y - op.py) <= op.radius + 6) {
            cursor = "grab";
            break;
          }
        }
      }
      canvas.style.cursor = cursor;
      return;
    }
    const pos = getPointerPos(e);
    draggingOptic.px = Math.max(24, Math.min(canvas.clientWidth - 24, pos.x - dragOffset.x));
    draggingOptic.py = Math.max(24, Math.min(canvas.clientHeight - 24, pos.y - dragOffset.y));
    updateRays();
  });

  window.addEventListener("pointerup", () => {
    draggingOptic = null;
    aimingOptic = null;
    canvas.style.cursor = "default";
  });

  canvas.addEventListener(
    "wheel",
    (e) => {
      if (!selectedOptic) return;
      e.preventDefault();
      selectedOptic.angle += (e.deltaY > 0 ? 1 : -1) * (Math.PI / 24);
      updateRays();
    },
    { passive: false }
  );

  window.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") e.preventDefault();
    if (!gameStarted || levelWon || gameOver) {
      if (e.key === "r" || e.key === "R") loadLevel(currentLevelIdx);
      return;
    }
    if (e.key === "q" || e.key === "Q" || e.key === "a" || e.key === "A" || e.key === "ArrowLeft") {
      if (selectedOptic) {
        selectedOptic.angle -= Math.PI / 24;
        updateRays();
      }
    } else if (e.key === "e" || e.key === "E" || e.key === "d" || e.key === "D" || e.key === "ArrowRight") {
      if (selectedOptic) {
        selectedOptic.angle += Math.PI / 24;
        updateRays();
      }
    } else if (e.key === "r" || e.key === "R") {
      loadLevel(currentLevelIdx);
    } else if (e.key === "m" || e.key === "M") {
      muted = !muted;
      btnMute.textContent = muted ? "🔇" : "🔊";
    }
  });

  btnStart.addEventListener("click", () => {
    startBanner.classList.add("hidden");
    gameStarted = true;
    loadLevel(0);
    playTone(440, 0.12, "sine", 0.08);
  });
  btnRetry.addEventListener("click", () => loadLevel(currentLevelIdx));
  btnPrev.addEventListener("click", () => loadLevel(currentLevelIdx - 1));
  btnNext.addEventListener("click", () => loadLevel(currentLevelIdx + 1));
  btnReset.addEventListener("click", () => loadLevel(currentLevelIdx));
  btnContinue.addEventListener("click", () => {
    if (currentLevelIdx === LEVELS.length - 1) {
      score = 0;
      scoreDisplay.textContent = "0";
      loadLevel(0);
    } else {
      loadLevel(currentLevelIdx + 1);
    }
  });
  btnMute.addEventListener("click", () => {
    muted = !muted;
    btnMute.textContent = muted ? "🔇" : "🔊";
  });

  window.addEventListener("resize", () => {
    resize();
    loadLevel(currentLevelIdx);
  });

  resize();
  loadLevel(0);
  requestAnimationFrame(loop);
})();
