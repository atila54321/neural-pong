(() => {
  "use strict";

  const { engine, storage, audio, renderer } = globalThis.NeuralPong;
  const get = (id) => document.getElementById(id);
  const canvas = get("game");
  const overlay = get("overlay");
  const overlayTitle = get("overlay-title");
  const overlayAction = get("overlay-action");
  const pause = get("pause");
  const difficulty = get("difficulty");
  const keys = new Set();
  const pointers = new Map();
  const store = storage.createStore();
  const sound = audio.createAudio(store.data.settings.sound);
  const view = renderer.createRenderer(canvas);
  const STEPS_PER_SECOND = 120;
  const STEP = 1 / STEPS_PER_SECOND;
  const dateFormat = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });
  const percentage = new Intl.NumberFormat("pt-BR", { style: "percent" });
  const levels = {
    easy: ["Fácil", "Reação mais lenta e maior margem de erro."],
    normal: ["Normal", "Adversário com reação e velocidade equilibradas."],
    hard: ["Difícil", "Reação rápida e antecipação mais precisa."],
    adaptive: ["Adaptativa", "A reação e a precisão variam conforme o placar e suas devoluções."],
  };
  const status = {
    menu: "Aguardando início", playing: "Partida em andamento", paused: "Partida pausada", finished: "Partida concluída",
  };

  let game;
  let lastFrame;
  let accumulator = 0;

  function winnerName(mode, side) {
    if (mode === "local") return side === "left" ? "Jogador 1" : "Jogador 2";
    return side === "left" ? "Você" : "Computador";
  }

  function updateSettings() {
    const { mode, difficulty: level } = store.data.settings;
    document.querySelectorAll('input[name="mode"]').forEach((radio) => { radio.checked = radio.value === mode; });
    difficulty.value = level;
    difficulty.disabled = mode === "local";
    get("difficulty-field").hidden = mode === "local";
    get("difficulty-description").textContent = levels[level][1];
    get("left-name").textContent = winnerName(mode, "left").toLocaleUpperCase("pt-BR");
    get("right-name").textContent = winnerName(mode, "right").toLocaleUpperCase("pt-BR");
    get("left-control").textContent = mode === "local" ? "Jogador 1" : "Sua raquete";
    get("right-control").hidden = mode !== "local";
  }

  function updateSound() {
    const enabled = store.data.settings.sound;
    get("sound").setAttribute("aria-pressed", String(enabled));
    get("sound-waves").toggleAttribute("hidden", !enabled);
    get("sound-muted").toggleAttribute("hidden", enabled);
    get("sound-label").textContent = enabled ? "Som ligado" : "Som desligado";
  }

  function updateScore() {
    get("left-score").textContent = String(game.state.score.left).padStart(2, "0");
    get("right-score").textContent = String(game.state.score.right).padStart(2, "0");
  }

  function updateHistory() {
    const { history, totals } = store.data;
    get("stats-matches").textContent = totals.solo + totals.local;
    get("stats-wins").textContent = totals.wins;
    get("stats-rate").textContent = totals.solo ? percentage.format(totals.wins / totals.solo) : "—";
    get("stats-local").textContent = totals.local;
    get("history-empty").hidden = history.length > 0;
    get("history-list").hidden = history.length === 0;
    get("history").replaceChildren(...history.map((match) => {
      const row = document.createElement("tr");
      const modeLabel = match.mode === "solo" ? `Individual · ${levels[match.difficulty]?.[0] ?? "—"}` : "Dupla local";
      const fields = [dateFormat.format(new Date(match.date)), modeLabel, winnerName(match.mode, match.winner), `${match.left} × ${match.right}`];
      for (const value of fields) row.insertCell().textContent = value;
      return row;
    }));
    updateStorageNotice();
  }

  function updateStorageNotice() {
    get("storage-notice").hidden = store.available;
  }

  function updateScreen() {
    const { phase, mode, winner, score } = game.state;
    const active = phase === "playing" || phase === "paused";
    const finished = phase === "finished";
    overlay.hidden = phase === "playing";
    get("settings").disabled = active;
    get("exit-match").hidden = phase === "menu" || phase === "playing";
    pause.disabled = !active;
    pause.querySelector("span").textContent = phase === "paused" ? "Continuar" : "Pausar";
    get("restart").disabled = phase === "menu";
    const statusText = get("match-status");
    statusText.textContent = status[phase];
    statusText.parentElement.dataset.state = phase;
    if (phase === "playing") return;

    if (finished) {
      overlayTitle.textContent = mode === "solo" && winner === "left" ? "Você venceu!" : `${winnerName(mode, winner)} venceu!`;
      get("overlay-description").textContent = `Placar final · ${score.left} × ${score.right}`;
    } else {
      overlayTitle.textContent = phase === "paused" ? "Partida pausada" : "Pronto para jogar?";
      get("overlay-description").textContent = phase === "paused" ? "Pressione Esc ou selecione Continuar." : "Escolha o modo e entre na arena.";
    }
    overlayAction.querySelector("span").textContent = finished ? "Jogar novamente" : phase === "paused" ? "Continuar" : "Iniciar partida";
  }

  function clearInput() {
    keys.clear();
    pointers.clear();
  }

  function reset(start = false) {
    game = engine.createGame(store.data.settings);
    view.clearEffects();
    clearInput();
    accumulator = 0;
    if (start) {
      game.start();
      sound.unlock();
      sound.play("start");
    }
    updateScore();
    updateScreen();
    if (start) pause.focus({ preventScroll: true });
  }

  function togglePause() {
    if (!["playing", "paused"].includes(game.state.phase)) return;
    game.togglePause();
    clearInput();
    accumulator = 0;
    updateScreen();
    const target = game.state.phase === "paused" ? overlayAction : pause;
    target.focus({ preventScroll: true });
  }

  function handleEvents(events) {
    for (const event of events) {
      if (event.type === "paddle" || event.type === "wall") view.burst(event);
      if (event.type === "point") {
        view.clearEffects();
        updateScore();
        if (game.state.phase === "finished") continue;
      }
      sound.play(event.type);
      if (event.type !== "finish") continue;
      const { mode, difficulty: level, winner, score } = game.state;
      store.record({ mode, difficulty: mode === "solo" ? level : null, winner, ...score, date: new Date().toISOString() });
      clearInput();
      updateHistory();
      updateScreen();
      overlayTitle.focus({ preventScroll: true });
    }
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - (lastFrame ?? now)) / 1000);
    lastFrame = now;
    if (game.state.phase === "playing") {
      const input = {
        left: Number(keys.has("KeyS")) - Number(keys.has("KeyW")),
        right: Number(keys.has("ArrowDown")) - Number(keys.has("ArrowUp")),
      };
      for (const pointer of pointers.values()) input[`${pointer.side}Y`] = pointer.y;
      accumulator += dt;
      while (accumulator >= STEP && game.state.phase === "playing") {
        handleEvents(game.update(STEP, input));
        view.update(game.state, STEP);
        accumulator -= STEP;
      }
    }
    view.draw(game.state, now / 1000);
    requestAnimationFrame(frame);
  }

  get("settings").addEventListener("change", () => {
    const mode = document.querySelector('input[name="mode"]:checked').value;
    store.configure({ mode, difficulty: difficulty.value });
    updateSettings();
    updateStorageNotice();
    reset();
  });
  get("sound").addEventListener("click", () => {
    const enabled = !store.data.settings.sound;
    store.configure({ sound: enabled });
    sound.setEnabled(enabled);
    updateSound();
    updateStorageNotice();
  });
  overlayAction.addEventListener("click", () => {
    if (game.state.phase === "paused") togglePause();
    else reset(true);
  });
  get("exit-match").addEventListener("click", () => {
    reset();
    overlayAction.focus({ preventScroll: true });
  });
  pause.addEventListener("click", togglePause);
  get("restart").addEventListener("click", () => reset(true));

  const movementKeys = new Set(["KeyW", "KeyS", "ArrowUp", "ArrowDown"]);
  window.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.code === "Escape" && !event.repeat && ["playing", "paused"].includes(game.state.phase)) {
      event.preventDefault();
      togglePause();
      return;
    }
    if (game.state.phase !== "playing" || !movementKeys.has(event.code)) return;
    if (game.state.mode !== "local" && event.code.startsWith("Arrow")) return;
    event.preventDefault();
    keys.add(event.code);
  });
  window.addEventListener("keyup", (event) => { keys.delete(event.code); });
  window.addEventListener("blur", () => {
    clearInput();
    if (game.state.phase === "playing") togglePause();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && game.state.phase === "playing") togglePause();
  });

  const pointerY = (event, rect) => (event.clientY - rect.top) / rect.height * engine.FIELD.height;
  canvas.addEventListener("pointerdown", (event) => {
    if (game.state.phase !== "playing" || event.button !== 0) return;
    const rect = canvas.getBoundingClientRect();
    const side = game.state.mode === "solo" || event.clientX < rect.left + rect.width / 2 ? "left" : "right";
    if ([...pointers.values()].some((pointer) => pointer.side === side)) return;
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { side, y: pointerY(event, rect) });
  });
  canvas.addEventListener("pointermove", (event) => {
    const pointer = pointers.get(event.pointerId);
    if (pointer) pointer.y = pointerY(event, canvas.getBoundingClientRect());
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    canvas.addEventListener(type, (event) => { pointers.delete(event.pointerId); });
  }

  updateSettings();
  updateSound();
  updateHistory();
  reset();
  requestAnimationFrame(frame);
})();
