const { test } = require("node:test");
const assert = require("node:assert/strict");

require("../js/engine.js");
require("../js/storage.js");

const { createGame, FIELD, adaptiveProfile, reflectedY, WIN_SCORE } = globalThis.NeuralPong.engine;
const { createStore } = globalThis.NeuralPong.storage;
const STEP = 1 / 120;

function newGame(mode = "local", difficulty = "normal") {
  const game = createGame({ mode, difficulty, random: () => 0.4 });
  game.start();
  return game;
}

test("saque, pausa, retomada e reinício", () => {
  const game = newGame();
  const { state } = game;
  const initialX = state.ball.x;
  game.update(STEP);
  assert.equal(state.ball.x, initialX);
  game.togglePause();
  const snapshot = structuredClone(state);
  assert.deepEqual(game.update(STEP, { left: 1 }), []);
  assert.deepEqual(state, snapshot);
  game.togglePause();
  for (let frame = 0; frame < 110; frame++) game.update(STEP);
  assert.notEqual(state.ball.x, initialX);
  state.score.right = 7;
  game.start();
  assert.deepEqual(state.score, { left: 0, right: 0 });
  assert.equal(state.ball.x, initialX);
  assert.equal(state.elapsed, 0);
});

test("as duas raquetes respondem ao teclado e ao toque dentro dos limites", () => {
  const game = newGame();
  const { state } = game;
  for (let frame = 0; frame < 60; frame++) game.update(STEP, { left: -1, rightY: 1000 });
  assert.equal(state.left.y, FIELD.paddleHeight / 2);
  assert.equal(state.right.y, FIELD.height - FIELD.paddleHeight / 2);
  game.update(STEP, { leftY: 100, right: -1 });
  assert.ok(state.left.y > FIELD.paddleHeight / 2);
  assert.ok(state.right.y < FIELD.height - FIELD.paddleHeight / 2);
});

test("a bola rebate nas duas paredes e nas duas raquetes em alta velocidade", () => {
  const game = newGame();
  const { state } = game;
  state.serveTime = 0;
  for (const [wallY, direction] of [[FIELD.radius + 1, -1], [FIELD.height - FIELD.radius - 1, 1]]) {
    Object.assign(state.ball, { x: 400, y: wallY, vx: 200, vy: direction * 700 });
    assert.equal(game.update(STEP).find((event) => event.type === "wall").type, "wall");
    assert.ok(state.ball.vy * direction < 0);
  }
  for (const [side, direction, x] of [["left", -1, 50], ["right", 1, 910]]) {
    Object.assign(state.ball, { x, y: state[side].y + 33, vx: direction * 1050, vy: 0 });
    assert.equal(game.update(STEP).find((event) => event.type === "paddle").side, side);
    assert.ok(state.ball.vx * direction < 0);
    assert.ok(Math.hypot(state.ball.vx, state.ball.vy) <= 1060.000001);
  }
});

test("cada lado pode marcar, e só há um evento de vitória ao atingir 10", () => {
  for (const [winner, x, vx] of [["left", FIELD.width + 6, 600], ["right", -6, -600]]) {
    const game = newGame();
    for (let score = 1; score <= WIN_SCORE; score++) {
      game.state.serveTime = 0;
      Object.assign(game.state.ball, { x, y: 100, vx, vy: 0 });
      const types = game.update(STEP).map((event) => event.type);
      assert.equal(game.state.score[winner], score);
      assert.deepEqual(types, score === WIN_SCORE ? ["point", "finish"] : ["point"]);
      assert.equal(game.state.phase, score === WIN_SCORE ? "finished" : "playing");
      if (score < WIN_SCORE) assert.ok(game.state.serveTime > 0);
    }
    assert.equal(game.state.winner, winner);
    assert.deepEqual(game.update(STEP), []);
  }
});

test("os perfis fixos controlam a velocidade; a adaptação responde ao placar e às devoluções", () => {
  const movement = ["easy", "normal", "hard"].map((level) => {
    const game = newGame("solo", level);
    game.state.serveTime = 0;
    Object.assign(game.state.ball, { x: 600, y: 100, vx: 400, vy: 0 });
    game.update(STEP, { right: 1 });
    return game.state.right.velocity;
  });
  assert.deepEqual(movement.map((velocity) => Math.round(velocity)), [-285, -355, -450]);
  const { state } = newGame("solo", "adaptive");
  const base = adaptiveProfile(state);
  state.rallyReturns = 10;
  assert.ok(adaptiveProfile(state).speed > base.speed);
  state.score.right = 8;
  assert.ok(adaptiveProfile(state).speed < base.speed);
  state.score.left = 9;
  assert.ok(adaptiveProfile(state).reaction < base.reaction);
  assert.equal(reflectedY(-10), 24);
  assert.equal(reflectedY(FIELD.height + 10), FIELD.height - 24);
});

test("preferências, histórico limitado e totais sobrevivem a uma recarga", () => {
  const backing = new Map();
  const getStorage = () => ({
    getItem: (key) => backing.get(key),
    setItem: (key, value) => backing.set(key, value),
  });
  const store = createStore(getStorage);
  store.configure({ difficulty: "adaptive", sound: false });
  const date = new Date(2026, 11, 7).toISOString();
  for (let index = 0; index < 24; index++) {
    store.record({ mode: "solo", difficulty: "adaptive", winner: "left", left: 10, right: index % 10, date });
  }
  store.record({ mode: "local", winner: "right", left: 6, right: 10, date });
  const reloaded = createStore(getStorage);
  assert.deepEqual(reloaded.data.settings, { mode: "solo", difficulty: "adaptive", sound: false });
  assert.deepEqual(reloaded.data.totals, { solo: 24, wins: 24, local: 1 });
  assert.equal(reloaded.data.history.length, 20);
  assert.equal(reloaded.data.history[0].mode, "local");
});

test("armazenamento bloqueado e dados inválidos não impedem novas partidas", () => {
  const blocked = createStore(() => ({ getItem() { throw new Error("Bloqueado"); } }));
  assert.equal(blocked.available, false);
  blocked.configure({ sound: false });
  assert.equal(blocked.data.settings.sound, false);
  assert.equal(blocked.available, false);
  const corrupted = createStore(() => ({ getItem: () => "{", setItem() {} }));
  assert.equal(corrupted.data.settings.difficulty, "normal");
  assert.deepEqual(corrupted.data.history, []);
  corrupted.configure({ difficulty: "easy" });
  assert.equal(corrupted.available, true);
});
