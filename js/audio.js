(() => {
  "use strict";

  function createAudio(enabled) {
    let context;
    let output;
    const tunes = {
      start: [[392, 0, 0.12], [588, 0.075, 0.15]],
      paddle: [[340, 0, 0.07]],
      wall: [[190, 0, 0.05]],
      point: [[260, 0, 0.09], [380, 0.07, 0.13]],
      finish: [[392, 0, 0.13], [523, 0.09, 0.14], [659, 0.19, 0.25]],
    };

    function unlock() {
      if (!enabled) return;
      const AudioContext = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      if (!AudioContext) return;
      try {
        if (!context) {
          context = new AudioContext();
          output = context.createGain();
          output.connect(context.destination);
        }
        if (context.state === "suspended") context.resume().catch(() => {});
      } catch {
        // A arena permanece jogável sem Web Audio.
      }
    }

    function play(name) {
      if (!enabled || !context || context.state === "closed") return;
      for (const [frequency, delay, duration] of tunes[name]) {
        const time = context.currentTime + delay;
        const tone = context.createOscillator();
        const gain = context.createGain();
        tone.type = "sine";
        tone.frequency.value = frequency;
        gain.gain.setValueAtTime(0.001, time);
        gain.gain.exponentialRampToValueAtTime(name === "wall" ? 0.035 : 0.09, time + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
        tone.connect(gain).connect(output);
        tone.start(time);
        tone.stop(time + duration);
        tone.onended = () => { tone.disconnect(); gain.disconnect(); };
      }
    }

    function setEnabled(value) {
      enabled = value;
      if (value) unlock();
      if (output) output.gain.value = Number(enabled);
    }

    return { unlock, play, setEnabled };
  }

  (globalThis.NeuralPong ??= {}).audio = { createAudio };
})();
