(() => {
  "use strict";

  const FIELD = Object.freeze({ width: 960, height: 500, radius: 7, paddleWidth: 13, paddleHeight: 91, inset: 25 });
  const WIN_SCORE = 10;
  const SERVE_DELAY = 0.85;
  const HUMAN_SPEED = 565;
  const PROFILES = Object.freeze({
    easy: Object.freeze({ speed: 285, reaction: 0.27, error: 81, prediction: 0.15 }),
    normal: Object.freeze({ speed: 355, reaction: 0.15, error: 43, prediction: 0.65 }),
    hard: Object.freeze({ speed: 450, reaction: 0.075, error: 23, prediction: 0.92 }),
  });

  const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
  const moveToward = (value, target, distance) => value + clamp(target - value, -distance, distance);

  function reflectedY(y) {
    const span = FIELD.height - 2 * FIELD.radius;
    const period = 2 * span;
    const offset = ((y - FIELD.radius) % period + period) % period;
    return FIELD.radius + Math.min(offset, period - offset);
  }

  function adaptiveProfile(state) {
    const lead = state.score.left - state.score.right;
    const performance = Math.min(state.rallyReturns, 12) * 0.016;
    const strength = clamp(0.46 + lead * 0.071 + performance, 0, 1);
    const { easy, hard } = PROFILES;
    return {
      speed: easy.speed + (hard.speed - easy.speed) * strength,
      reaction: easy.reaction + (hard.reaction - easy.reaction) * strength,
      error: easy.error + (hard.error - easy.error) * strength,
      prediction: easy.prediction + (hard.prediction - easy.prediction) * strength,
    };
  }

  function createGame({ mode = "solo", difficulty = "normal", random = Math.random } = {}) {
    const { width, height, inset, paddleWidth } = FIELD;
    const state = {
      mode, difficulty, phase: "menu", elapsed: 0, serveTime: 0, winner: null,
      score: { left: 0, right: 0 }, rallyReturns: 0,
      left: { x: inset, y: height / 2, velocity: 0 },
      right: { x: width - inset - paddleWidth, y: height / 2, velocity: 0 },
      ball: { x: width / 2, y: height / 2, vx: 0, vy: 0 },
    };
    let botTarget = height / 2;
    let botTimer = 0;

    function serve(direction) {
      const angle = (0.16 + 0.23 * random()) * (random() < 0.5 ? -1 : 1);
      Object.assign(state.ball, {
        x: width / 2, y: height / 2,
        vx: direction * 420 * Math.cos(angle), vy: 420 * Math.sin(angle),
      });
      state.serveTime = SERVE_DELAY;
      botTimer = 0;
    }

    function start() {
      state.score.left = 0;
      state.score.right = 0;
      state.left.y = state.right.y = height / 2;
      state.left.velocity = state.right.velocity = 0;
      state.rallyReturns = 0;
      state.winner = null;
      state.elapsed = 0;
      state.phase = "playing";
      serve(random() < 0.5 ? -1 : 1);
    }

    function togglePause() {
      if (state.phase === "playing") state.phase = "paused";
      else if (state.phase === "paused") state.phase = "playing";
    }

    function movePaddle(paddle, target, speed, dt) {
      const half = FIELD.paddleHeight / 2;
      const next = clamp(moveToward(paddle.y, target, speed * dt), half, height - half);
      paddle.velocity = (next - paddle.y) / dt;
      paddle.y = next;
    }

    function moveHuman(paddle, direction, touchTarget, dt) {
      const target = touchTarget ?? (paddle.y + clamp(direction, -1, 1) * HUMAN_SPEED * dt);
      movePaddle(paddle, target, HUMAN_SPEED, dt);
    }

    function moveBot(dt) {
      const profile = difficulty === "adaptive" ? adaptiveProfile(state) : PROFILES[difficulty] ?? PROFILES.normal;
      const { right, ball } = state;
      botTimer -= dt;
      if (botTimer <= 0) {
        botTimer = profile.reaction;
        botTarget = height / 2;
        if (ball.vx > 0 && state.serveTime === 0 && ball.x < right.x) {
          const travel = (right.x - FIELD.radius - ball.x) / ball.vx;
          const projected = reflectedY(ball.y + ball.vy * travel);
          botTarget = ball.y + (projected - ball.y) * profile.prediction + (random() * 2 - 1) * profile.error;
        }
      }
      movePaddle(right, botTarget, profile.speed, dt);
    }

    function point(side, events) {
      state.score[side] += 1;
      events.push({ type: "point", side });
      if (state.score[side] === WIN_SCORE) {
        state.winner = side;
        state.phase = "finished";
        events.push({ type: "finish", side });
      } else {
        serve(side === "left" ? -1 : 1);
      }
    }

    function moveBall(dt, events) {
      const { ball } = state;
      const { radius, paddleHeight } = FIELD;
      let remaining = dt;

      // Resolva o primeiro contato no intervalo, inclusive se parede e raquete
      // forem atingidas no mesmo passo da simulação.
      while (remaining > 1e-8) {
        const toRight = ball.vx > 0;
        const paddle = toRight ? state.right : state.left;
        const paddleFace = toRight ? paddle.x - radius : paddle.x + paddleWidth + radius;
        const paddleTime = (paddleFace - ball.x) / ball.vx;
        const wall = ball.vy > 0 ? height - radius : radius;
        const wallTime = ball.vy === 0 ? Infinity : Math.max(0, (wall - ball.y) / ball.vy);
        const paddleY = ball.y + ball.vy * paddleTime;
        const canHit = paddleTime >= 0 && Math.abs(paddleY - paddle.y) <= paddleHeight / 2 + radius;
        const hitTime = canHit ? paddleTime : Infinity;
        const goal = toRight ? width + radius : -radius;
        const goalTime = Math.max(0, (goal - ball.x) / ball.vx);
        const time = Math.min(remaining, wallTime, hitTime, goalTime);
        ball.x += ball.vx * time;
        ball.y += ball.vy * time;
        remaining -= time;

        if (time === hitTime) {
          const offset = clamp((ball.y - paddle.y) / (paddleHeight / 2), -1, 1);
          const angle = clamp(offset * 0.98 + paddle.velocity / HUMAN_SPEED * 0.19, -1.12, 1.12);
          const speed = Math.min(1060, Math.hypot(ball.vx, ball.vy) * 1.065 + 12);
          ball.vx = (toRight ? -1 : 1) * speed * Math.cos(angle);
          ball.vy = speed * Math.sin(angle);
          if (!toRight) state.rallyReturns += 1;
          events.push({ type: "paddle", side: toRight ? "right" : "left", x: ball.x, y: ball.y });
        }
        if (time === wallTime) {
          ball.y = wall;
          ball.vy = wall === radius ? Math.abs(ball.vy) : -Math.abs(ball.vy);
          events.push({ type: "wall", x: ball.x, y: ball.y });
        }
        if (time === goalTime) {
          point(toRight ? "left" : "right", events);
          return;
        }
      }
    }

    function update(dt, input = {}) {
      const events = [];
      if (state.phase !== "playing" || !Number.isFinite(dt) || dt <= 0) return events;
      state.elapsed += dt;
      moveHuman(state.left, input.left ?? 0, input.leftY, dt);
      if (mode === "local") moveHuman(state.right, input.right ?? 0, input.rightY, dt);
      else moveBot(dt);

      if (state.serveTime > 0) state.serveTime = Math.max(0, state.serveTime - dt);
      else moveBall(dt, events);
      return events;
    }

    return { state, start, togglePause, update };
  }

  (globalThis.NeuralPong ??= {}).engine = { FIELD, WIN_SCORE, createGame, adaptiveProfile, reflectedY };
})();
