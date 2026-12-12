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
const DIE_FACES = ["", "⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];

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

function hasAnyScoring(values: number[]): boolean {
  return scoreSelection(values) > 0;
}

function rollCount(n: number): number[] {
  return Array.from({ length: n }, () => 1 + Math.floor(Math.random() * 6));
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
  updateState: (state: DiceState) => void;
  setDifficulty: (diff: BotDifficulty) => void;
  reset: () => void;
} {
  let state = createInitialDice();
  let rolledThisStep = false;
  let picked = new Set<number>();
  let currentDiff: BotDifficulty = params.difficulty;
  const isSpectator = params.mySeat === "spectator";
  const myTurn: 0 | 1 = params.mode === "bot" ? 0 : params.mySeat === "guest" ? 1 : 0;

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
        ? 300
        : currentDiff === "medium"
        ? 350
        : currentDiff === "sharp"
        ? 400
        : 450;

    const step = () => {
      if (state.winner !== null || state.turn !== 1) return;
      const rolled = rollCount(diceLeft);
      const pts = scoreSelection(rolled);
      if (pts === 0) {
        state = { ...state, dice: rolled, turnScore: 0, busted: true };
        params.onSync(state);
        render();
        window.setTimeout(() => {
          state = nextTurn(state);
          params.onSync(state);
          render();
        }, 850);
        return;
      }

      pot += pts;
      const newTotal = state.scores[1] + pot;
      const behind = state.scores[0] - state.scores[1];
      const keepGoing =
        (currentDiff === "hard" || currentDiff === "sharp") &&
        newTotal < TARGET_SCORE &&
        (pot < bankThreshold || (behind > 300 && diceLeft >= 3));

      if (keepGoing && diceLeft >= 4) {
        diceLeft = 3;
        state = { ...state, dice: rolled, turnScore: pot, busted: false };
        params.onSync(state);
        render();
        window.setTimeout(step, 620);
        return;
      }

      state = {
        ...state,
        dice: rolled,
        turnScore: 0,
        scores: [state.scores[0], newTotal],
        winner: newTotal >= TARGET_SCORE ? 1 : null,
      };
      params.onSync(state);
      render();
      if (state.winner === null) {
        window.setTimeout(() => {
          state = nextTurn(state);
          params.onSync(state);
          render();
        }, 850);
      }
    };

    window.setTimeout(step, 600);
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

    const scoreboard = document.createElement("div");
    scoreboard.className = "dice-scoreboard";
    scoreboard.innerHTML = `
      <div class="dice-player ${state.turn === 0 ? "active" : ""}">
        <span>${myTurn === 0 ? tr.yourTurn : "P1"}</span>
        <strong>${state.scores[0]} / ${TARGET_SCORE}</strong>
      </div>
      <div class="dice-turn-pot">+${state.turnScore + scoreSelection(Array.from(picked).map((i) => state.dice[i]))}</div>
      <div class="dice-player ${state.turn === 1 ? "active" : ""}">
        <span>${params.mode === "bot" ? "Bot" : myTurn === 1 ? tr.yourTurn : "P2"}</span>
        <strong>${state.scores[1]} / ${TARGET_SCORE}</strong>
      </div>
    `;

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
    const pickedVals = Array.from(picked).map((i) => state.dice[i]);
    const pickedPts = scoreSelection(pickedVals);
    rollBtn.disabled =
      isSpectator ||
      state.winner !== null ||
      state.turn !== myTurn ||
      (rolledThisStep && pickedPts === 0);

    rollBtn.addEventListener("click", () => {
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
        state = { ...state, dice: rolled, turnScore: 0, busted: true };
        params.onSync(state);
        render();
        window.setTimeout(() => {
          state = nextTurn(state);
          params.onSync(state);
          render();
          runBotTurn();
        }, 1000);
        return;
      }

      state = { ...state, dice: rolled, turnScore: nextTurnScore, busted: false };
      params.onSync(state);
      render();
    });

    const bankBtn = document.createElement("button");
    bankBtn.type = "button";
    bankBtn.className = "oak-btn";
    bankBtn.textContent = tr.bankPoints;
    const totalToBank = state.turnScore + pickedPts;
    bankBtn.disabled =
      isSpectator ||
      state.winner !== null ||
      state.turn !== myTurn ||
      !rolledThisStep ||
      totalToBank <= 0;

    bankBtn.addEventListener("click", () => {
      const nextScores: [number, number] = [...state.scores] as [number, number];
      nextScores[myTurn] += totalToBank;
      const won = nextScores[myTurn] >= TARGET_SCORE ? myTurn : null;
      if (won !== null) {
        state = { ...state, scores: nextScores, turnScore: 0, winner: won };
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
    updateState(next) {
      state = next;
      rolledThisStep = false;
      picked.clear();
      render();
    },
    setDifficulty(diff) {
      currentDiff = diff;
    },
    reset() {
      rolledThisStep = false;
      picked.clear();
      state = createInitialDice();
      params.onSync(state);
      render();
    },
  };
}
