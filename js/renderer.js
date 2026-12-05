(() => {
  "use strict";

  const { FIELD } = globalThis.NeuralPong.engine;
  const { width, height, paddleHeight, paddleWidth, radius } = FIELD;
  const cyan = "#68e9ff";
  const violet = "#c296ff";

  function createRenderer(canvas) {
    const ctx = canvas.getContext("2d");
    const backdrop = document.createElement("canvas");
    backdrop.width = width;
    backdrop.height = height;
    const bg = backdrop.getContext("2d");
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const sparks = [];
    const trail = [];
    let trailTime = 0;
    let scale = 1;

    bg.fillStyle = "#080d19";
    bg.fillRect(0, 0, width, height);
    for (const [x, color] of [[70, "#1141668c"], [890, "#47276d9c"]]) {
      const glow = bg.createRadialGradient(x, 240, 0, x, 240, 475);
      glow.addColorStop(0, color);
      glow.addColorStop(1, "#10172b00");
      bg.fillStyle = glow;
      bg.fillRect(0, 0, width, height);
    }
    bg.beginPath();
    for (let x = 0.5; x < width; x += 24) {
      bg.moveTo(x, 0);
      bg.lineTo(x, height);
    }
    for (let y = 0.5; y < height; y += 24) {
      bg.moveTo(0, y);
      bg.lineTo(width, y);
    }
    bg.strokeStyle = "#8eaee71d";
    bg.stroke();

    bg.strokeStyle = "#91a9e32d";
    bg.strokeRect(15.5, 15.5, width - 31, height - 31);
    bg.beginPath();
    bg.setLineDash([5, 9]);
    bg.moveTo(width / 2, 16);
    bg.lineTo(width / 2, height - 16);
    bg.stroke();
    bg.setLineDash([]);
    for (const size of [66, 110]) {
      bg.beginPath();
      bg.arc(width / 2, height / 2, size, 0, 2 * Math.PI);
      bg.stroke();
    }
    for (const [x, dx, color] of [[15.5, 1, cyan], [width - 15.5, -1, violet]]) {
      bg.strokeStyle = color;
      bg.globalAlpha = 0.62;
      bg.lineWidth = 2;
      for (const y of [15.5, height - 15.5]) {
        bg.beginPath();
        bg.moveTo(x + 22 * dx, y);
        bg.lineTo(x, y);
        bg.lineTo(x, y + (y < height / 2 ? 14 : -14));
        bg.stroke();
      }
    }
    bg.globalAlpha = 1;

    function clearEffects() {
      trail.length = 0;
      sparks.length = 0;
      trailTime = 0;
    }

    function burst(event) {
      if (motion.matches) return;
      const count = event.type === "wall" ? 6 : 15;
      const color = event.side === "right" ? violet : cyan;
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 32 + Math.random() * 115;
        sparks.push({ x: event.x, y: event.y, vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed, life: 0.22 + Math.random() * 0.3, color });
      }
    }

    function update(state, dt) {
      if (motion.matches) {
        clearEffects();
        return;
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const spark = sparks[i];
        spark.life -= dt;
        spark.x += spark.vx * dt;
        spark.y += spark.vy * dt;
        if (spark.life <= 0) sparks.splice(i, 1);
      }
      if (state.phase !== "playing" || state.serveTime > 0) {
        trail.length = 0;
        return;
      }
      trailTime += dt;
      if (trailTime < 0.018) return;
      trailTime = 0;
      trail.push({ x: state.ball.x, y: state.ball.y });
      if (trail.length > 11) trail.shift();
    }

    function paddle(paddle, color) {
      const y = paddle.y - paddleHeight / 2;
      ctx.shadowColor = color;
      ctx.shadowBlur = 18;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(paddle.x, y, paddleWidth, paddleHeight, 5);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#f1faffbd";
      ctx.fillRect(paddle.x + 4, y + 8, 2, paddleHeight - 16);
    }

    function draw(state, time) {
      const nextScale = Math.min(2, Math.max(1, devicePixelRatio || 1));
      if (scale !== nextScale) {
        scale = nextScale;
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);
      }
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.drawImage(backdrop, 0, 0);
      const animationTime = motion.matches || state.phase === "paused" ? state.elapsed : time;
      for (let i = 0; i < 34; i++) {
        const x = ((i * 173 + 65 + animationTime * (5 + i % 4)) % (width - 42)) + 21;
        const y = 21 + (i * 97 + 43) % (height - 42);
        ctx.globalAlpha = 0.17 + (i % 7) * 0.064;
        ctx.fillStyle = i % 2 === 0 ? cyan : violet;
        ctx.fillRect(x, y, i % 3 === 0 ? 2 : 1, i % 3 === 0 ? 2 : 1);
      }
      ctx.globalAlpha = 1;
      paddle(state.left, cyan);
      paddle(state.right, violet);

      for (const [index, mark] of trail.entries()) {
        ctx.globalAlpha = (index + 1) / trail.length * 0.4;
        ctx.fillStyle = state.ball.vx > 0 ? cyan : violet;
        ctx.beginPath();
        ctx.arc(mark.x, mark.y, 1.2 + index / trail.length * 4.4, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const spark of sparks) {
        ctx.fillStyle = spark.color;
        ctx.globalAlpha = Math.min(1, spark.life * 3);
        ctx.fillRect(spark.x, spark.y, 2.5, 2.5);
      }
      ctx.globalAlpha = 1;

      if (state.phase !== "playing" && state.phase !== "paused") return;
      const ball = state.ball;
      if (state.serveTime > 0) {
        ctx.strokeStyle = "#a5cfff";
        ctx.globalAlpha = 0.65;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, 17 + state.serveTime * 16, 0, 2 * Math.PI);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.shadowBlur = 20;
      ctx.shadowColor = "#a7dfff";
      ctx.fillStyle = "#f5fbff";
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, radius, 0, 2 * Math.PI);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    return { clearEffects, burst, update, draw };
  }

  globalThis.NeuralPong.renderer = { createRenderer };
})();
