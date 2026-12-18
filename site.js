// Gameplay and scaling data. Media paths are relative to this folder.

// Bump when clips are re-rendered under the same file names.
const MEDIA_VERSION = "2026-12-11d";
const WALL_VERSION = "2026-12-15-outfits";
const STILL_VERSION = "2026-12-11e";
const stillFor = ({ id, mediaVersion = STILL_VERSION }) => `media/preview/${id}.webp?v=${mediaVersion}`;

const SITE = {
  // One card per game. Each count is a different recording or camera selection.
  multiplayer: [
    { id: "rivals", name: "Rivals", counts: [2, 4, 6], mediaVersion: "2026-12-15-full-rounds" },
    { id: "volleyball", name: "Volleyball Legends", counts: [6] },
    { id: "street-soccer", name: "Realistic Street Soccer", counts: [2, 4], mediaVersion: "2026-12-12-camera-lock" },
    { id: "jjs", name: "Jujutsu Shenanigans", counts: [2, 4], mediaVersion: "2026-12-14-jjs-retake" },
    { id: "hypershot", name: "Hypershot", counts: [2, 4] },
    { id: "blade-ball", name: "Blade Ball", counts: [2, 4] },
    { id: "toh", name: "Tower of Hell", counts: [1, 2, 4], montageCount: 4, mediaVersion: "2026-12-15-outfits" },
    { id: "ske", name: "Speed Keyboard Escape", counts: [2] },
    { id: "driving-empire", name: "Driving Empire", counts: [1, 4], mediaVersion: "2026-12-15-outfits" },
  ],
  // Training checkpoints from the RoPlay paper.
  checkpoints: [
    { hours: 15625,   label: "16k",  human: 15.5, competency: -0.96 },
    { hours: 31250,   label: "31k",  human: 15.3, competency: -1.10 },
    { hours: 62500,   label: "62k",  human: 22.4, competency: -0.27 },
    { hours: 125000,  label: "125k", human: 24.0, competency:  0.19 },
    { hours: 250000,  label: "250k", human: 27.9, competency:  0.21 },
    { hours: 500000,  label: "500k", human: 27.9, competency:  0.70 },
    { hours: 1000000, label: "1M",   human: 27.2, competency:  1.23 },
  ],
  baselines: [
    { name: "GameScaling-9B", human: 3.1, competency: -1.57 },
    { name: "Script2Play-4B", human: 3.1, competency: -1.41 },
    { name: "open-p2p 1.2B",  human: 7.8, competency: -0.99 },
    { name: "Lumine 2",       human: 7.3, competency: -1.04 },
  ],
  competencySlopes: [
    ["Hypershot", 1.50], ["Realistic Street Soccer", 1.44], ["Rivals", 1.38],
    ["Volleyball Legends", 1.37], ["Tower of Hell", 1.36], ["The Strongest Battlegrounds", 1.33],
    ["Jujutsu Shenanigans", 1.28], ["Blade Ball", 1.25], ["Speed Keyboard Escape", 0.43],
  ],
};

const $ = (sel) => document.querySelector(sel);
const el = (tag, props = {}, children = []) => {
  const node = Object.assign(document.createElement(tag), props);
  for (const child of [].concat(children)) node.append(child);
  return node;
};

// Only delay the scroll cue when it overlays the video, not in the stacked phone layout.
function renderHero() {
  const video = $("#hero-video");
  const playButton = $(".hero-play");
  const next = $("#hero-next");
  const mosaic = $(".hero-mosaic");
  const motion = matchMedia("(prefers-reduced-motion: no-preference)");
  next.hidden = motion.matches && !matchMedia("(width < 700px)").matches;
  const { top, bottom, height } = mosaic.getBoundingClientRect();
  let visible = Math.min(bottom, innerHeight) - Math.max(top, 0) >= height / 4;
  let failed = false;
  // Native looping wraps the playback clock without firing "ended".
  let lastTime = 0;
  const watchFirstLoop = () => {
    if (video.currentTime < lastTime) reveal();
    lastTime = video.currentTime;
  };
  const reveal = () => {
    next.hidden = false;
    video.removeEventListener("timeupdate", watchFirstLoop);
  };
  if (next.hidden) video.addEventListener("timeupdate", watchFirstLoop);
  const offerPlay = () => {
    video.hidden = true;
    playButton.hidden = failed;
    reveal();
  };
  const play = () => {
    // A user can opt into one preview without opting into continuous motion.
    video.loop = motion.matches;
    if (!video.hasAttribute("src")) video.src = `media/preview/wall.mp4?v=${WALL_VERSION}`;
    video.play().catch((error) => {
      if (error.name !== "AbortError") offerPlay();
    });
  };
  const sync = () => {
    if (!visible || document.hidden) video.pause();
    else if (!failed && playButton.hidden && video.paused) play();
  };
  playButton.addEventListener("click", play);
  video.addEventListener("playing", () => {
    if (video.paused) return;
    video.hidden = false;
    playButton.hidden = true;
  });
  video.addEventListener("ended", offerPlay);
  video.addEventListener("error", () => {
    failed = true;
    offerPlay();
  });
  motion.addEventListener("change", () => {
    if (!motion.matches) {
      video.pause();
      video.removeAttribute("src");
      video.load();
      offerPlay();
    } else {
      playButton.hidden = true;
      video.loop = true;
      sync();
    }
  });
  document.addEventListener("visibilitychange", sync);
  new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= 0.25;
    sync();
  }, { threshold: 0.25 }).observe(mosaic);
  if (!motion.matches) offerPlay();
  sync();
}

// Keep native controls and the current seek position when a player leaves view.
function watchPlayer(video, startAt = 0) {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const minVisible = 0.001;
  let fraction = 0;
  let pausedByUser = false;

  function sync() {
    if (fraction < minVisible || document.hidden) {
      if (!video.paused) video.pause();
      return;
    }
    // preload="none" leaves the poster up until autoplay or a manual play.
    if (!video.hasAttribute("src")) video.src = video.dataset.src;
    if (fraction >= startAt && video.paused && !pausedByUser && !motion.matches) {
      video.play().catch(() => {}); // Native play remains available if autoplay is blocked.
    }
  }
  video.addEventListener("pause", () => {
    if (fraction >= minVisible && !document.hidden && video.paused) pausedByUser = true;
  });
  video.addEventListener("play", () => { pausedByUser = false; });
  document.addEventListener("visibilitychange", sync);
  motion.addEventListener("change", () => {
    if (motion.matches) video.pause();
    else sync();
  });
  new IntersectionObserver(entries => {
    const entry = entries.at(-1);
    fraction = entry.isIntersecting ? entry.intersectionRatio : 0;
    sync();
  }, { threshold: startAt ? [minVisible, startAt] : minVisible }).observe(video);

  return (source) => {
    if (video.dataset.src === source) return;
    video.dataset.src = source;
    pausedByUser = false;
    if (video.hasAttribute("src")) {
      video.removeAttribute("src");
      video.load();
    }
    sync();
  };
}

// Keep the game choices alongside one player, with a featured example ready to play.
function renderExplorer() {
  const panel = $("#mp-panel");
  const title = $("#mp-title");
  const note = $("#mp-note");
  const syncNote = note.textContent;
  const counts = $("#mp-counts");
  const video = $("#mp-video");
  const rails = [$("#mp-games-left"), $("#mp-games-right")];
  const compact = matchMedia("(width < 900px)");
  const cards = new Map();
  const lastCount = new Map();
  const setSource = watchPlayer(video);
  let selected;

  const showClip = (game, count) => {
    lastCount.set(game.id, count);
    const montage = game.montageCount === count;
    title.textContent = game.name;
    note.textContent = montage ? "Four agents climb in separate runs." : syncNote;
    for (const pill of counts.querySelectorAll("button")) {
      const active = Number(pill.dataset.count) === count;
      pill.classList.toggle("active", active);
      pill.setAttribute("aria-pressed", String(active));
    }
    setSource(`media/mp/${game.id}-${count}.mp4?v=${game.mediaVersion ?? MEDIA_VERSION}`);
  };
  const selectGame = (game, initial = false) => {
    if (game !== selected) {
      selected = game;
      for (const [id, card] of cards) card.setAttribute("aria-pressed", String(id === game.id));
      video.poster = stillFor(game);
      counts.replaceChildren(el("span", { className: "counts-label", textContent: "Agents" }), ...game.counts.map((n) => {
        const pill = el("button", { className: "tab", type: "button", textContent: String(n) });
        pill.dataset.count = n;
        pill.setAttribute("aria-label", `${n} ${n === 1 ? "agent" : "agents"}`);
        pill.addEventListener("click", () => showClip(game, n));
        return pill;
      }));
      // Feature the three-round Rivals edit with all six views.
      const count = lastCount.get(game.id) ?? (game.id !== "rivals" && game.counts.includes(4) ? 4 : game.counts.at(-1));
      showClip(game, count);
    }
    if (!initial && compact.matches) {
      title.focus({ preventScroll: true });
      panel.scrollIntoView({ block: "start" });
    }
  };
  video.addEventListener("loadedmetadata", () => {
    if (video.videoWidth && video.videoHeight) video.parentElement.style.aspectRatio = `${video.videoWidth} / ${video.videoHeight}`;
  });
  for (const [i, game] of SITE.multiplayer.entries()) {
    const still = el("img", { alt: "", width: 480, height: 270, loading: "lazy", decoding: "async", src: stillFor(game) });
    const card = el("button", { className: "game-card", type: "button" }, [
      still,
      el("span", { className: "game-card-title", textContent: game.name }),
    ]);
    card.dataset.id = game.id;
    card.setAttribute("aria-controls", panel.id);
    card.addEventListener("click", () => selectGame(game));
    cards.set(game.id, card);
    rails[i < 5 ? 0 : 1].append(card);
  }
  selectGame(SITE.multiplayer[0], true);
}

// ---- Charts (inline SVG from SITE data) ----

const svg = (w, h, body) => `<svg viewBox="0 0 ${w} ${h}" role="img" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const fmt = (v, d = 1) => v.toFixed(d);
function renderScalingChart(metric) {
  const human = metric === "human";
  const { checkpoints, baselines } = SITE;
  const W = 620, H = 330, L = 56, R = 24, T = 28, B = 52;
  const minX = Math.log10(checkpoints[0].hours) - 0.12;
  const maxX = Math.log10(checkpoints.at(-1).hours) + 0.12;
  const x = (hours) => L + ((Math.log10(hours) - minX) / (maxX - minX)) * (W - L - R);
  const [minY, maxY] = human ? [0, 55] : [-2, 1.5];
  const y = (v) => T + ((maxY - v) / (maxY - minY)) * (H - T - B);
  const ticks = human ? [0, 10, 20, 30, 40, 50] : [-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5];
  const axis = human ? "Agent picked as human" : "Mean competency";
  const score = (v) => human ? `${fmt(v)}%` : fmt(v, 2);
  const reference = human
    ? "0% means raters never chose the agent. At 50%, raters chose the agent as often as the human."
    : "Nine games count equally. Zero is the mean of the seven RoPlay checkpoints shown, excluding the four baselines.";
  const points = checkpoints.map((p) => ({
    cx: fmt(x(p.hours)), cy: fmt(y(p[metric])), label: p.label,
    title: `${p.hours.toLocaleString("en-US")} hours: ${score(p[metric])}`,
  }));
  const scores = baselines.map((p) => p[metric]);
  const low = Math.min(...scores), high = Math.max(...scores);
  const baselineSummary = baselines.map((p) => `${p.name}: ${score(p[metric])}`).join("; ");
  const summary = points.map((p) => p.title).join("; ");
  let chart = `<title>${axis} versus training hours</title><desc>${reference} ${summary}. Baselines: ${baselineSummary}.</desc>`;
  for (const v of ticks) {
    chart += `<line x1="${L}" x2="${W - R}" y1="${fmt(y(v))}" y2="${fmt(y(v))}" class="${human && v === 50 ? "chance" : "gl"}"/><text x="${L - 8}" y="${fmt(y(v) + 4)}" class="ax" text-anchor="end">${v}${human ? "%" : ""}</text>`;
  }
  chart += human
    ? `<text x="${W - R}" y="${fmt(y(50) - 8)}" class="ax" text-anchor="end">Human and agent chosen equally often</text>`
    : `<text x="${L + 6}" y="${fmt(y(0) - 8)}" class="ax">0 = mean of the 7 checkpoints</text>`;
  chart += `<g><title>${baselineSummary}</title>
    <rect x="${L}" y="${fmt(y(high))}" width="${W - L - R}" height="${fmt(y(low) - y(high))}" class="baseline-band"/>
    <text x="${W - R - 6}" y="${fmt(y((low + high) / 2))}" dominant-baseline="central" class="baseline-label" text-anchor="end">Baselines: ${score(low)} to ${score(high)}</text></g>`;
  chart += `<path d="${points.map(({ cx, cy }, i) => `${i ? "L" : "M"}${cx},${cy}`).join("")}" class="agent-line"/>`;
  for (const { cx, cy, label, title } of points) {
    chart += `<circle cx="${cx}" cy="${cy}" r="5" class="pt"><title>${title}</title></circle><text x="${cx}" y="${H - B + 18}" class="ax" text-anchor="middle">${label}</text>`;
  }
  chart += `<text x="${(L + W - R) / 2}" y="${H - 8}" class="ax" text-anchor="middle">Training hours (log scale)</text>`;
  chart += `<text transform="translate(14,${(T + H - B) / 2}) rotate(-90)" class="ax" text-anchor="middle">${axis}</text>`;
  $(human ? "#study-chart" : "#competency-chart").innerHTML = svg(W, H, chart);
}

function renderCompetencyBreakdown() {
  const label = el("p", { className: "competency-label", textContent: "Estimated gain per 10× more training data: +1.26 points overall" });
  const rows = SITE.competencySlopes.map(([name, value]) => {
    const bar = el("span", { className: "competency-bar" });
    bar.style.setProperty("--bar", `${50 * value}%`);
    bar.setAttribute("aria-hidden", "true");
    return el("li", {}, [el("span", { textContent: name }), bar, el("b", { textContent: `+${fmt(value, 2)}` })]);
  });
  $("#competency-breakdown").replaceChildren(label, el("ul", { className: "competency-bars" }, rows));
}

// The scores are measured. Only the packet timings and keys are illustrative.
const conditions = {
  default: {
    latency: 50, fps: 60, wins: [58, 6],
    note: "The next six inputs arrive in 50 ms and wait in the buffer for 50 ms.",
  },
  latency: {
    latency: 100, fps: 60, wins: [48, 12],
    note: "The next six inputs arrive just as the current chunk finishes.",
  },
  loss: {
    latency: 100, fps: 60, wins: [40, 2], loss: true,
    note: "Every 20th state is lost (red ×). If inputs arrive late, the client holds the last keys and buttons (orange Ⅱ), then resumes in blue.",
  },
  slow: {
    latency: 50, fps: 40, wins: [30, 10],
    note: "At 40 FPS, two of six frame slots are empty (red ×). The client still applies all six inputs over four frames.",
  },
};

// A 100 ms chunk is aligned to the client clock even if its first state is lost.
// Drop every 20th update; only a missing trigger delays a prediction.
const lostState = (test, index) => test.loss && index % 20 === 0;
function prediction(test, index) {
  const start = index * 100;
  const delay = lostState(test, index * 6) ? 100 / 6 : 0;
  const transit = (test.latency - 20) / 2;
  const infer = start + delay + transit;
  return { infer, send: infer + 20, arrival: start + test.latency + delay, due: start + 100 };
}

function drawClock(ctx, width, time, test) {
  const left = width < 500 ? 58 : 76;
  const scale = (width - left) / (width < 500 ? 260 : width < 900 ? 430 : 620);
  const now = width - 100 * scale;
  const x = t => now + (t - time) * scale;
  ctx.clearRect(0, 0, width, 164);
  ctx.font = "600 13px Helvetica, Arial, sans-serif";
  ctx.textAlign = "left";
  const colors = ["#55647e", "#805ce6", "#008678", "#295cf3"];
  [test.loss ? "States" : "Frames", "Predict", "Buffer", "Apply"].forEach((name, i) => {
    ctx.fillStyle = colors[i];
    ctx.fillText(name, 0, 49 + i * 32);
  });
  ctx.save();
  ctx.beginPath();
  ctx.rect(left, 0, width - left, 164);
  ctx.clip();
  ctx.textAlign = "center";
  ctx.font = "12px Helvetica, Arial, sans-serif";
  function bar(from, to, y, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x(from) + 1, y, Math.max(2, (to - from) * scale - 2), 17, 3);
    ctx.fill();
  }
  for (let i = Math.floor((time - now / scale) / 100) - 1; i * 100 < time + 100; i++) {
    const start = i * 100;
    const { infer, send, arrival, due } = prediction(test, i);
    ctx.fillStyle = "#dfe4ed";
    ctx.fillRect(x(start), 23, 1, 137);
    if (Math.abs(x(start) - now) > 54) {
      ctx.fillStyle = "#626b80";
      ctx.fillText(`${start} ms`, x(start), 15);
    }
    // Show all six centered 60 Hz slots, independently of the four or six
    // actual Apply events. At 40 FPS the frames occupy slots 0, 2, 3 and 5.
    const frames = test.fps / 10;
    for (let slot = 0; slot < 6; slot++) {
      const tick = start + slot * 100 / 6;
      const frame = Math.ceil((slot - .5) * frames / 6);
      const empty = Math.round(frame * 6 / frames) !== slot;
      const missed = empty || lostState(test, i * 6 + slot);
      const px = x(tick);
      if (missed && tick <= time) {
        ctx.fillStyle = `rgba(217,58,58,${Math.max(0, 0.3 - (time - tick) / 100)})`;
        ctx.beginPath();
        ctx.arc(px, 44, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#cc303b";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(px - 4, 40);
        ctx.lineTo(px + 4, 48);
        ctx.moveTo(px + 4, 40);
        ctx.lineTo(px - 4, 48);
        ctx.stroke();
      } else {
        ctx.fillStyle = tick <= time ? colors[0] : "#dfe4ed";
        ctx.beginPath();
        ctx.arc(px, 44, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (infer < time) bar(infer, Math.min(send, time), 68, colors[1]);
    if (arrival <= time) {
      if (arrival < due) bar(arrival, Math.min(time, due), 100, colors[2]);
      else {
        ctx.fillStyle = colors[2];
        ctx.beginPath();
        ctx.arc(x(arrival), 108, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (let frame = 0; frame < frames; frame++) {
      const apply = due + frame * 100 / frames;
      const next = due + (frame + 1) * 100 / frames;
      const holding = apply < arrival;
      const color = holding ? "#da5c23" : colors[3];
      bar(apply, next, 132, apply <= time ? color : arrival <= time ? "#adc3ff" : "#e9edf5");
      if (holding && apply <= time) {
        const center = x((apply + next) / 2);
        ctx.fillStyle = "white";
        ctx.fillRect(center - 3, 136, 2, 9);
        ctx.fillRect(center + 1, 136, 2, 9);
      } else if (frames < 6 && apply <= time) {
        // A client frame consumes all centered 60 Hz slots since the last frame.
        const count = Math.round(frame * 6 / frames) - Math.round((frame - 1) * 6 / frames);
        ctx.fillStyle = "white";
        ctx.fillText(count, x((apply + next) / 2), 145);
      }
    }
  }
  ctx.fillStyle = "#142446";
  ctx.fillRect(now - 1, 21, 2, 140);
  ctx.beginPath();
  ctx.roundRect(now - 22, 0, 44, 21, 6);
  ctx.fill();
  ctx.fillStyle = "white";
  ctx.fillText("Now", now, 15);
  ctx.restore();
}

// A traveling pulse through the model lights up the six outputs.
function drawModel(ctx, width, height, time, progress) {
  ctx.clearRect(0, 0, width, height);
  const rows = Math.min(15, Math.floor(height / 6));
  for (let x = 0; x < width; x += 6) {
    const u = x / width;
    const pulse = Math.max(0, 1 - 4 * Math.abs(u - progress));
    const phase = u * 7 - time / 72;
    for (let i = 0; i < rows; i++) {
      const v = i / rows - .5;
      const y = .52 + .15 * Math.sin(phase + v * 3) + v * (.52 + .19 * Math.cos(phase));
      ctx.fillStyle = `rgba(${110 + 130 * pulse},${160 + 80 * v + 60 * pulse},255,${.68 + .3 * pulse - Math.abs(v) * .78})`;
      ctx.beginPath();
      ctx.arc(x, height * y, 1.5 + pulse * .9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function renderProtocol() {
  const panel = $(".protocol-panel");
  const video = $("#protocol-video");
  const toggle = $("#protocol-toggle");
  const buttons = [...panel.querySelectorAll("[data-case]")];
  const scores = panel.querySelectorAll(".score");
  const keys = panel.querySelectorAll("kbd");
  const mouse = $("#mouse-button");
  const outputs = panel.querySelectorAll(".chunk i");
  const packets = Array.from({ length: 3 }, () => el("i"));
  $("#states").append(...packets);
  const reply = $("#reply");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const vertical = matchMedia("(max-width: 620px)");
  const clock = $("#protocol-timeline").getContext("2d");
  const wave = $("#model-wave").getContext("2d");
  const clockFrame = clock.canvas.parentElement;
  const waveFrame = wave.canvas.parentElement;
  let clockWidth = 0, waveWidth = 0, waveHeight = 0;
  let test = conditions.default;
  let time = 1035;
  let paused = motion.matches;
  let visible = false;
  let videoVisible = false;
  let frameId, previous;

  function move(packet, fraction) {
    packet.hidden = fraction < 0 || fraction >= 1;
    if (packet.hidden) return;
    packet.style.left = vertical.matches ? "" : `${fraction * 100}%`;
    packet.style.top = vertical.matches ? `${fraction * 100}%` : "";
  }

  function draw() {
    const index = Math.floor(time / 100);
    const { infer, send, arrival } = prediction(test, index);
    const progress = (time - infer) / (send - infer);
    const interval = 1000 / test.fps;
    const frame = Math.floor(time / interval);
    const transit = arrival - send;
    packets.forEach((packet, i) => {
      const lost = lostState(test, frame - i);
      const fraction = (time - (frame - i) * interval) / transit;
      packet.classList.toggle("lost", lost);
      move(packet, lost && fraction >= .55 ? -1 : fraction);
    });
    const current = prediction(test, index - 1);
    move(reply, (time - (time < send ? current.send : send)) / transit);
    outputs.forEach((output, i) => output.classList.toggle("active", progress * 6 >= i));
    // A lost trigger can delay the current chunk by one frame.
    const inputFrame = time < current.arrival ? frame - 1 : frame;
    const held = ["W", "WD", "D", "SD", "A", "WA", "W", "D"][Math.floor(inputFrame / 4) % 8];
    keys.forEach(key => key.classList.toggle("active", held.includes(key.textContent)));
    mouse.classList.toggle("active", inputFrame % 7 < 2);
    if (waveWidth) drawModel(wave, waveWidth, waveHeight, time, progress);
    if (clockWidth > 76) drawClock(clock, clockWidth, time, test);
  }

  function select(button) {
    test = conditions[button.dataset.case];
    for (const item of buttons) item.setAttribute("aria-pressed", item === button);
    $("#client-rate").textContent = `${test.fps} FPS`;
    $("#protocol-note").textContent = test.note;
    scores.forEach((score, i) => {
      const value = `${test.wins[i]}%`;
      score.querySelector("b").textContent = value;
      score.querySelector("i").style.width = value;
    });
    // Include one lost trigger in the initial still for reduced-motion viewers.
    time = test.loss ? 1155 : 1035;
    draw();
  }

  function tick(timestamp) {
    if (previous !== undefined) time += (timestamp - previous) / 10;
    previous = timestamp;
    draw();
    frameId = requestAnimationFrame(tick);
  }
  function syncVideo() {
    if (paused || !videoVisible || document.hidden) {
      video.pause();
      return;
    }
    if (!video.hasAttribute("src")) video.src = video.dataset.src;
    video.play().catch(() => {});
  }
  function sync() {
    syncVideo();
    cancelAnimationFrame(frameId);
    previous = undefined;
    toggle.setAttribute("aria-label", paused ? "Play animation" : "Pause animation");
    toggle.querySelector("path").setAttribute("d", paused ? "M3 1l11 7-11 7z" : "M3 2h4v12H3zm6 0h4v12H9z");
    if (paused || !visible || document.hidden) return;
    frameId = requestAnimationFrame(tick);
  }
  for (const button of buttons) button.addEventListener("click", () => select(button));
  toggle.addEventListener("click", () => { paused = !paused; sync(); });
  motion.addEventListener("change", () => { paused = motion.matches; sync(); });
  document.addEventListener("visibilitychange", sync);
  // Only the frames participate in layout. A Retina bitmap must never size its own frame.
  const resize = new ResizeObserver(entries => {
    const ratio = Math.min(devicePixelRatio, 2);
    for (const { target, contentRect } of entries) {
      const ctx = target === clockFrame ? clock : wave;
      const { width, height } = contentRect;
      if (ctx === clock) clockWidth = width;
      else {
        waveWidth = width;
        waveHeight = height;
      }
      const pixelWidth = Math.round(width * ratio);
      const pixelHeight = Math.round(height * ratio);
      if (ctx.canvas.width !== pixelWidth) ctx.canvas.width = pixelWidth;
      if (ctx.canvas.height !== pixelHeight) ctx.canvas.height = pixelHeight;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    draw();
  });
  resize.observe(clockFrame);
  resize.observe(waveFrame);
  new IntersectionObserver(([entry]) => {
    videoVisible = entry.isIntersecting;
    syncVideo();
  }).observe(video);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(panel);
  select(buttons[0]);
  sync();
}

renderHero();
for (const video of document.querySelectorAll(".player video[data-src]")) watchPlayer(video, 0.5);
renderExplorer();
renderScalingChart("human");
renderScalingChart("competency");
renderCompetencyBreakdown();
renderProtocol();
