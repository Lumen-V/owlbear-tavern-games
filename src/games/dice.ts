import { Translations } from "../i18n";
import { BotDifficulty, OpponentMode, SeatRole } from "../types";

export interface DiceState {
  scores: [number, number];
  turnScore: number;
  dice: number[];
  keptIndices: number[];
  turn: 0 | 1; // 0 = host/player, 1 = bot/guest
  busted: boolean;
  winner: 0 | 1 | null;
}

const TARGET_SCORE = 2000;
const DIE_FACES = ["", "\u2680\uFE0E", "\u2681\uFE0E", "\u2682\uFE0E", "\u2683\uFE0E", "\u2684\uFE0E", "\u2685\uFE0E"];

export function createInitialDice(): DiceState {
  return {
    scores: [0, 0],
    turnScore: 0,
    dice: [1, 2, 3, 4, 5],
    keptIndices: [],
    turn: 0,
    busted: false,
    winner: null,
  };
}

function scoreSelection(values: number[]): number {
  if (values.length === 0) return 0;
  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (const v of values) counts[v]++;
  let total = 0;

  for (let face = 1; face <= 6; face++) {
    while (counts[face] >= 3) {
      total += face === 1 ? 1000 : face * 100;
      counts[face] -= 3;
    }
  }
  total += counts[1] * 100;
  total += counts[5] * 50;
  return total;
}

function isAllScoring(values: number[]): boolean {
  if (values.length === 0) return false;
  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (const v of values) {
    if (!Number.isInteger(v) || v < 1 || v > 6) return false;
    counts[v]++;
  }
  for (const face of [2, 3, 4, 6]) {
    if (counts[face] % 3 !== 0) return false;
  }
  return true;
}

function pickScoringIndices(values: number[]): { indices: number[]; score: number } {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (const v of values) counts[v]++;
  const keepCount = [0, 0, 0, 0, 0, 0, 0];
  for (let face = 1; face <= 6; face++) {
    keepCount[face] =
      face === 1 || face === 5 ? counts[face] : Math.floor(counts[face] / 3) * 3;
  }
  const indices: number[] = [];
  const remaining = [...keepCount];
  const pickedVals: number[] = [];
  for (let i = 0; i < values.length; i++) {
    const face = values[i];
    if (remaining[face] > 0) {
      remaining[face]--;
      indices.push(i);
      pickedVals.push(face);
    }
  }
  return { indices, score: scoreSelection(pickedVals) };
}

function hasAnyScoring(values: number[]): boolean {
  return scoreSelection(values) > 0;
}

function rollCount(n: number): number[] {
  return Array.from({ length: n }, () => 1 + Math.floor(Math.random() * 6));
}

function isValidDiceState(s: unknown): s is DiceState {
  if (!s || typeof s !== "object") return false;
  const x = s as Record<string, unknown>;
  if (
    !Array.isArray(x.scores) ||
    x.scores.length !== 2 ||
    !x.scores.every((v) => typeof v === "number" && Number.isFinite(v) && v >= 0)
  ) {
    return false;
  }
  if (typeof x.turnScore !== "number" || !Number.isFinite(x.turnScore) || x.turnScore < 0) {
    return false;
  }
  if (
    !Array.isArray(x.dice) ||
    x.dice.length < 1 ||
    x.dice.length > 5 ||
    !x.dice.every((v) => typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 6)
  ) {
    return false;
  }
  const diceLen = x.dice.length;
  if (
    !Array.isArray(x.keptIndices) ||
    !x.keptIndices.every(
      (v) => typeof v === "number" && Number.isInteger(v) && v >= 0 && v < diceLen
    )
  ) {
    return false;
  }
  if (x.turn !== 0 && x.turn !== 1) return false;
  if (typeof x.busted !== "boolean") return false;
  if (x.winner !== null && x.winner !== 0 && x.winner !== 1) return false;
  return true;
}

export function mountDice(params: {
  container: HTMLElement;
  statusEl: HTMLElement;
  tr: Translations;
  mode: OpponentMode;
  difficulty: BotDifficulty;
  mySeat: SeatRole;
  onSync: (state: DiceState) => void;
}): {
  getState: () => DiceState;
  updateState: (state: DiceState) => void;
  setDifficulty: (diff: BotDifficulty) => void;
  reset: () => void;
} {
  let state = createInitialDice();
  let rolledThisStep = false;
  let picked = new Set<number>();
  let currentDiff: BotDifficulty = params.difficulty;
  let pendingTimer: number | null = null;
  const isSpectator = params.mySeat === "spectator";
  const myTurn: 0 | 1 = params.mode === "bot" ? 0 : params.mySeat === "guest" ? 1 : 0;

  const clearTimer = () => {
    if (pendingTimer !== null) {
      window.clearTimeout(pendingTimer);
      pendingTimer = null;
    }
  };

  const schedule = (fn: () => void, ms: number) => {
    clearTimer();
    pendingTimer = window.setTimeout(() => {
      pendingTimer = null;
      fn();
    }, ms);
  };

  const nextTurn = (s: DiceState): DiceState => {
    rolledThisStep = false;
    picked.clear();
    return {
      ...s,
      turn: s.turn === 0 ? 1 : 0,
      turnScore: 0,
      dice: [1, 2, 3, 4, 5],
      keptIndices: [],
      busted: false,
    };
  };

  const runBotTurn = () => {
    if (isSpectator || params.mode !== "bot" || state.turn !== 1 || state.winner !== null) return;
    let pot = 0;
    let diceLeft = 5;
    const bankThreshold =
      currentDiff === "easy"
        ? 250
        : currentDiff === "medium"
        ? 350
        : currentDiff === "sharp"
        ? 450
        : 500;

    const step = () => {
      if (isSpectator || params.mode !== "bot" || state.winner !== null || state.turn !== 1) return;
      const rolled = rollCount(diceLeft);
      const { indices: scoringIdx, score: pts } = pickScoringIndices(rolled);
      if (pts === 0) {
        picked.clear();
        state = { ...state, dice: rolled, keptIndices: [], turnScore: 0, busted: true };
        params.onSync(state);
        render();
        schedule(() => {
          if (state.winner !== null || state.turn !== 1) return;
          state = nextTurn(state);
          params.onSync(state);
          render();
        }, 850);
        return;
      }

      pot += pts;
      diceLeft -= scoringIdx.length;
      if (diceLeft <= 0) diceLeft = 5; // Hot dice!

      const newTotal = state.scores[1] + pot;
      const behind = state.scores[0] - state.scores[1];
      let keepGoing = false;
      if (newTotal < TARGET_SCORE) {
        if (currentDiff === "easy") {
          keepGoing = pot < bankThreshold && diceLeft >= 3;
        } else if (currentDiff === "medium") {
          keepGoing = pot < bankThreshold && diceLeft >= 2;
        } else if (currentDiff === "sharp") {
          keepGoing =
            (pot < bankThreshold && diceLeft >= 2) || (behind > 250 && diceLeft >= 2);
        } else {
          keepGoing =
            (pot < bankThreshold && diceLeft >= 3) ||
            (diceLeft === 5 && pot < 700) ||
            (behind > 300 && diceLeft >= 2);
        }
      }

      if (keepGoing) {
        picked = new Set(scoringIdx);
        state = { ...state, dice: rolled, keptIndices: scoringIdx, turnScore: pot, busted: false };
        params.onSync(state);
        render();
        schedule(step, 620);
        return;
      }

      picked = new Set(scoringIdx);
      state = {
        ...state,
        dice: rolled,
        keptIndices: scoringIdx,
        turnScore: 0,
        scores: [state.scores[0], newTotal],
        winner: newTotal >= TARGET_SCORE ? 1 : null,
      };
      params.onSync(state);
      render();
      if (state.winner === null) {
        schedule(() => {
          if (state.winner !== null || state.turn !== 1) return;
          state = nextTurn(state);
          params.onSync(state);
          render();
        }, 850);
      }
    };

    schedule(step, 600);
  };

  const render = () => {
    const { tr } = params;
    if (state.winner !== null) {
      params.statusEl.textContent =
        state.winner === myTurn
          ? tr.youWin
          : params.mode === "bot"
          ? tr.botWins
          : tr.opponentWins;
    } else if (state.busted) {
      params.statusEl.textContent = tr.farkle;
    } else if (state.turn === myTurn) {
      params.statusEl.textContent = tr.yourTurn;
    } else {
      params.statusEl.textContent =
        params.mode === "bot" ? tr.botTurn : tr.opponentTurn;
    }

    const wrap = document.createElement("div");
    wrap.className = "dice-arena";

    const pickedVals = Array.from(picked).map((i) => state.dice[i]);
    const pickedValid = isAllScoring(pickedVals);
    const pickedPts = pickedValid ? scoreSelection(pickedVals) : 0;

    const scoreboard = document.createElement("div");
    scoreboard.className = "dice-scoreboard";

    const p0El = document.createElement("div");
    p0El.className = `dice-player${state.turn === 0 ? " active" : ""}`;
    const p0Label = document.createElement("span");
    p0Label.textContent = isSpectator
      ? tr.hostLabel
      : myTurn === 0
      ? tr.youLabel
      : tr.hostLabel;
    const p0Score = document.createElement("strong");
    p0Score.textContent = `${state.scores[0]} / ${TARGET_SCORE}`;
    p0El.append(p0Label, p0Score);

    const potEl = document.createElement("div");
    potEl.className = "dice-turn-pot";
    potEl.textContent = `+${state.turnScore + pickedPts}`;

    const p1El = document.createElement("div");
    p1El.className = `dice-player${state.turn === 1 ? " active" : ""}`;
    const p1Label = document.createElement("span");
    p1Label.textContent =
      params.mode === "bot"
        ? tr.botLabel
        : isSpectator
        ? tr.guestLabel
        : myTurn === 1
        ? tr.youLabel
        : tr.guestLabel;
    const p1Score = document.createElement("strong");
    p1Score.textContent = `${state.scores[1]} / ${TARGET_SCORE}`;
    p1El.append(p1Label, p1Score);

    scoreboard.append(p0El, potEl, p1El);

    const tray = document.createElement("div");
    tray.className = "dice-tray";
    state.dice.forEach((val, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "die-btn";
      if (picked.has(idx)) btn.classList.add("picked");
      btn.textContent = DIE_FACES[val] || String(val);
      btn.disabled = isSpectator || !rolledThisStep || state.turn !== myTurn || state.winner !== null;
      btn.addEventListener("click", () => {
        if (picked.has(idx)) picked.delete(idx);
        else picked.add(idx);
        state = { ...state, keptIndices: Array.from(picked) };
        params.onSync(state);
        render();
      });
      tray.appendChild(btn);
    });

    const controls = document.createElement("div");
    controls.className = "dice-controls";

    const rollBtn = document.createElement("button");
    rollBtn.type = "button";
    rollBtn.className = "wax-btn";
    rollBtn.textContent = tr.rollDice;
    rollBtn.disabled =
      isSpectator ||
      state.winner !== null ||
      state.turn !== myTurn ||
      (rolledThisStep && (!pickedValid || pickedPts === 0));

    rollBtn.addEventListener("click", () => {
      if (rolledThisStep && (!pickedValid || pickedPts === 0)) return;
      let nextTurnScore = state.turnScore;
      let count = 5;
      if (rolledThisStep) {
        nextTurnScore += pickedPts;
        count = state.dice.length - picked.size;
        if (count <= 0) count = 5;
      }
      const rolled = rollCount(count);
      picked.clear();
      rolledThisStep = true;

      if (!hasAnyScoring(rolled)) {
        state = { ...state, dice: rolled, keptIndices: [], turnScore: 0, busted: true };
        params.onSync(state);
        render();
        schedule(() => {
          if (state.winner !== null || state.turn !== myTurn) return;
          state = nextTurn(state);
          params.onSync(state);
          render();
          runBotTurn();
        }, 1000);
        return;
      }

      state = {
        ...state,
        dice: rolled,
        keptIndices: [],
        turnScore: nextTurnScore,
        busted: false,
      };
      params.onSync(state);
      render();
    });

    const bankBtn = document.createElement("button");
    bankBtn.type = "button";
    bankBtn.className = "oak-btn";
    bankBtn.textContent = tr.bankPoints;
    const totalToBank = state.turnScore + pickedPts;
    const invalidHold = picked.size > 0 && !pickedValid;
    bankBtn.disabled =
      isSpectator ||
      state.winner !== null ||
      state.turn !== myTurn ||
      !rolledThisStep ||
      invalidHold ||
      totalToBank <= 0;

    bankBtn.addEventListener("click", () => {
      if (invalidHold || totalToBank <= 0) return;
      const nextScores: [number, number] = [...state.scores] as [number, number];
      nextScores[myTurn] += totalToBank;
      const won = nextScores[myTurn] >= TARGET_SCORE ? myTurn : null;
      if (won !== null) {
        state = { ...state, scores: nextScores, keptIndices: [], turnScore: 0, winner: won };
        params.onSync(state);
        render();
      } else {
        state = nextTurn({ ...state, scores: nextScores });
        params.onSync(state);
        render();
        runBotTurn();
      }
    });

    controls.append(rollBtn, bankBtn);
    wrap.append(scoreboard, tray, controls);
    params.container.innerHTML = "";
    params.container.appendChild(wrap);
  };

  render();

  return {
    getState: () => state,
    updateState(next) {
      if (!isValidDiceState(next)) return;
      clearTimer();
      state = next;
      if (isSpectator || next.turn !== myTurn) {
        picked = new Set(next.keptIndices);
        rolledThisStep = false;
      } else {
        picked.clear();
        rolledThisStep = false;
      }
      render();
    },
    setDifficulty(diff) {
      currentDiff = diff;
    },
    reset() {
      clearTimer();
      rolledThisStep = false;
      picked.clear();
      state = createInitialDice();
      params.onSync(state);
      render();
    },
  };
}
