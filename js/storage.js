(() => {
  "use strict";

  const KEY = "neural-pong.v1";
  const HISTORY_LIMIT = 20;
  const defaults = () => ({
    settings: { mode: "solo", difficulty: "normal", sound: true },
    history: [],
    totals: { solo: 0, wins: 0, local: 0 },
  });

  function createStore(getStorage = () => globalThis.localStorage) {
    let data = defaults();
    let available = true;
    let storage;
    let saved;
    try {
      storage = getStorage();
      saved = storage.getItem(KEY);
    } catch {
      available = false;
    }
    try {
      if (saved) {
        const parsed = JSON.parse(saved);
        const settings = parsed?.settings;
        if (["solo", "local"].includes(settings?.mode)) data.settings.mode = settings.mode;
        if (["easy", "normal", "hard", "adaptive"].includes(settings?.difficulty)) data.settings.difficulty = settings.difficulty;
        if (typeof settings?.sound === "boolean") data.settings.sound = settings.sound;
        if (Array.isArray(parsed?.history)) {
          const validScore = (score) => Number.isInteger(score) && score >= 0 && score <= 10;
          data.history = parsed.history.filter((match) => match &&
            ["solo", "local"].includes(match.mode) && ["left", "right"].includes(match.winner) &&
            typeof match.date === "string" && Number.isFinite(Date.parse(match.date)) &&
            validScore(match.left) && validScore(match.right)).slice(0, HISTORY_LIMIT);
        }
        const totals = parsed?.totals;
        const count = (value) => Number.isSafeInteger(value) && value >= 0;
        if (count(totals?.solo) && count(totals?.wins) && count(totals?.local) && totals.wins <= totals.solo) {
          data.totals = { solo: totals.solo, wins: totals.wins, local: totals.local };
        } else {
          for (const match of data.history) addTotal(match);
        }
      }
    } catch {
      data = defaults();
    }

    function save() {
      try {
        storage.setItem(KEY, JSON.stringify(data));
        available = true;
      } catch {
        available = false;
      }
    }

    function addTotal(match) {
      data.totals[match.mode] += 1;
      if (match.mode === "solo" && match.winner === "left") data.totals.wins += 1;
    }

    function record(match) {
      data.history.unshift(match);
      data.history.length = Math.min(data.history.length, HISTORY_LIMIT);
      addTotal(match);
      save();
    }

    return {
      get data() { return data; },
      get available() { return available; },
      configure(settings) { Object.assign(data.settings, settings); save(); },
      record,
    };
  }

  (globalThis.NeuralPong ??= {}).storage = { createStore };
})();
