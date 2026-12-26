import { Translations } from "../i18n";
import { BotDifficulty, OpponentMode, SeatRole } from "../types";

// points[0..23]: positive = Player 0 (White/Ivory, moves 0 -> 23 -> off),
// negative = Player 1 (Black/Ebony, moves 23 -> 0 -> off)
export interface BackgammonState {
  points: number[];
  bar: [number, number];
  off: [number, number];
  turn: 0 | 1;
  dice: number[];
  rolled: boolean;
  winner: 0 | 1 | null;
}

export function createInitialBackgammon(): BackgammonState {
  const points = Array(24).fill(0);
  // Standard backgammon setup
  points[0] = 2;
  points[11] = 5;
  points[16] = 3;
  points[18] = 5;

  points[23] = -2;
  points[12] = -5;
  points[7] = -3;
  points[5] = -5;

  return {
    points,
    bar: [0, 0],
    off: [0, 0],
    turn: 0,
    dice: [],
    rolled: false,
    winner: null,
  };
}

function canBearOff(s: BackgammonState, player: 0 | 1): boolean {
  if (s.bar[player] > 0) return false;
  if (player === 0) {
    for (let i = 0; i < 18; i++) {
      if (s.points[i] > 0) return false;
    }
    return true;
  } else {
    for (let i = 6; i < 24; i++) {
      if (s.points[i] < 0) return false;
    }
    return true;
  }
}

interface BgMove {
  from: number; // -1 = bar
  to: number; // 24 = bear off
  die: number;
}

function getLegalMoves(s: BackgammonState, player: 0 | 1): BgMove[] {
  if (s.dice.length === 0) return [];
  const moves: BgMove[] = [];
  const uniqueDice = Array.from(new Set(s.dice));
  const dir = player === 0 ? 1 : -1;
  const bearAllowed = canBearOff(s, player);

  const isOpen = (pt: number): boolean => {
    const val = s.points[pt];
    return player === 0 ? val >= -1 : val <= 1;
  };

  if (s.bar[player] > 0) {
    for (const die of uniqueDice) {
      const target = player === 0 ? die - 1 : 24 - die;
      if (isOpen(target)) {
        moves.push({ from: -1, to: target, die });
      }
    }
    return moves;
  }

  for (let pt = 0; pt < 24; pt++) {
    const cnt = s.points[pt];
    if ((player === 0 && cnt <= 0) || (player === 1 && cnt >= 0)) continue;
    for (const die of uniqueDice) {
      const target = pt + dir * die;
      if (target >= 0 && target < 24) {
        if (isOpen(target)) moves.push({ from: pt, to: target, die });
      } else if (bearAllowed) {
        // Exact or highest checker bear-off
        const exact = (player === 0 && target === 24) || (player === 1 && target === -1);
        let furthest = true;
        if (player === 0) {
          for (let i = 18; i < pt; i++) if (s.points[i] > 0) furthest = false;
        } else {
          for (let i = 5; i > pt; i--) if (s.points[i] < 0) furthest = false;
        }
        if (exact || furthest) {
          moves.push({ from: pt, to: 24, die });
        }
      }
    }
  }

  return moves;
}

function applyBgMove(s: BackgammonState, m: BgMove, player: 0 | 1): BackgammonState {
  const next: BackgammonState = {
    points: [...s.points],
    bar: [...s.bar] as [number, number],
    off: [...s.off] as [number, number],
    turn: s.turn,
    dice: [...s.dice],
    rolled: s.rolled,
    winner: s.winner,
  };

  const dieIdx = next.dice.indexOf(m.die);
  if (dieIdx !== -1) next.dice.splice(dieIdx, 1);

  if (m.from === -1) next.bar[player]--;
  else next.points[m.from] += player === 0 ? -1 : 1;

  if (m.to === 24) {
    next.off[player]++;
    if (next.off[player] >= 15) next.winner = player;
  } else {
    const targetVal = next.points[m.to];
    if (player === 0 && targetVal === -1) {
      next.points[m.to] = 1;
      next.bar[1]++;
    } else if (player === 1 && targetVal === 1) {
      next.points[m.to] = -1;
      next.bar[0]++;
    } else {
      next.points[m.to] += player === 0 ? 1 : -1;
    }
  }

  return next;
}

function roll2d6(): number[] {
  const d1 = 1 + Math.floor(Math.random() * 6);
  const d2 = 1 + Math.floor(Math.random() * 6);
  return d1 === d2 ? [d1, d1, d1, d1] : [d1, d2];
}

function isValidBackgammonState(s: unknown): s is BackgammonState {
  if (!s || typeof s !== "object") return false;
  const x = s as Record<string, unknown>;
  if (
    !Array.isArray(x.points) ||
    x.points.length !== 24 ||
    !x.points.every((v) => typeof v === "number" && Number.isFinite(v))
  ) {
    return false;
  }
  if (
    !Array.isArray(x.bar) ||
    x.bar.length !== 2 ||
    !x.bar.every((v) => typeof v === "number" && Number.isFinite(v) && v >= 0)
  ) {
    return false;
  }
  if (
    !Array.isArray(x.off) ||
    x.off.length !== 2 ||
    !x.off.every((v) => typeof v === "number" && Number.isFinite(v) && v >= 0)
  ) {
    return false;
  }
  if (x.turn !== 0 && x.turn !== 1) return false;
  if (
    !Array.isArray(x.dice) ||
    x.dice.length > 4 ||
    !x.dice.every((v) => typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 6)
  ) {
    return false;
  }
  if (typeof x.rolled !== "boolean") return false;
  if (x.winner !== null && x.winner !== 0 && x.winner !== 1) return false;
  return true;
}

export function mountBackgammon(params: {
  container: HTMLElement;
  statusEl: HTMLElement;
  tr: Translations;
  mode: OpponentMode;
  difficulty: BotDifficulty;
  mySeat: SeatRole;
  onSync: (state: BackgammonState) => void;
}): {
  getState: () => BackgammonState;
  updateState: (state: BackgammonState) => void;
  setDifficulty: (diff: BotDifficulty) => void;
  reset: () => void;
} {
  let state = createInitialBackgammon();
  let selectedFrom: number | null = null;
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

  const endTurn = () => {
    if (state.winner !== null) return;
    selectedFrom = null;
    state.turn = state.turn === 0 ? 1 : 0;
    state.dice = [];
    state.rolled = false;
    params.onSync(state);
    render();
    maybeBotPlay();
  };

  const maybeBotPlay = () => {
    if (isSpectator || params.mode !== "bot" || state.winner !== null || state.turn !== 1) return;
    schedule(() => {
      if (isSpectator || params.mode !== "bot" || state.winner !== null || state.turn !== 1) return;
      state.dice = roll2d6();
      state.rolled = true;
      params.onSync(state);
      render();

      const scoreBotBoard = (b: BackgammonState): number => {
        let sc = b.off[1] * 140 - b.bar[1] * 120 + b.bar[0] * 110;
        let primes = 0;
        for (let i = 0; i < 24; i++) {
          const val = b.points[i];
          if (val <= -2) {
            sc += 18 + (i < 6 ? 12 : 0); // Safe anchor / home point!
            primes++;
            if (i > 0 && b.points[i - 1] <= -2) sc += 14; // Prime wall bonus
          } else if (val === -1) {
            sc -= i < 6 ? 8 : 34; // Avoid exposed blots!
          }
          if (val < 0) sc += (24 - i) * (-val) * 1.6; // Race progress
        }
        return sc + primes * 4;
      };

      const stepBot = () => {
        if (isSpectator || params.mode !== "bot" || state.winner !== null || state.turn !== 1) return;
        const moves = getLegalMoves(state, 1);
        if (moves.length === 0) {
          endTurn();
          return;
        }
        if (currentDiff === "hard" || currentDiff === "sharp") {
          const jitter = currentDiff === "sharp" ? 18 : 0;
          let best = moves[0];
          let bestSc = -Infinity;
          for (const m of moves) {
            const sc =
              scoreBotBoard(applyBgMove(state, m, 1)) +
              (jitter > 0 ? (Math.random() - 0.5) * jitter : 0);
            if (sc > bestSc) {
              bestSc = sc;
              best = m;
            }
          }
          state = applyBgMove(state, best, 1);
        } else {
          const jitter = currentDiff === "easy" ? 28 : 10;
          const scored = moves.map((move) => ({
            move,
            score:
              (move.to === 24 ? 100 : 0) +
              (move.to < 24 && state.points[move.to] === 1 ? 55 : 0) +
              (move.from === -1 ? 35 : 0) +
              move.die +
              (Math.random() - 0.5) * jitter,
          }));
          scored.sort((a, b) => b.score - a.score);
          state = applyBgMove(state, scored[0].move, 1);
        }
        params.onSync(state);
        render();
        if (state.winner === null && state.dice.length > 0) {
          schedule(stepBot, 320);
        } else if (state.winner === null) {
          schedule(endTurn, 300);
        }
      };

      schedule(stepBot, 450);
    }, 500);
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
    } else {
      params.statusEl.textContent =
        state.turn === myTurn
          ? tr.yourTurn
          : params.mode === "bot"
          ? tr.botTurn
          : tr.opponentTurn;
    }

    const isMyTurn = !isSpectator && state.winner === null && state.turn === myTurn;
    const legal = isMyTurn && state.rolled ? getLegalMoves(state, myTurn) : [];
    const activeMoves =
      selectedFrom !== null ? legal.filter((m) => m.from === selectedFrom) : [];

    const board = document.createElement("div");
    board.className = "bg-board";

    const buildPoint = (ptIdx: number, topHalf: boolean) => {
      const pt = document.createElement("button");
      pt.type = "button";
      pt.className = `bg-point ${ptIdx % 2 === 0 ? "even" : "odd"} ${
        topHalf ? "top" : "bottom"
      }`;
      if (selectedFrom === ptIdx) pt.classList.add("selected");
      const targetMove = activeMoves.find((m) => m.to === ptIdx);
      if (targetMove) pt.classList.add("legal");

      const val = state.points[ptIdx];
      const count = Math.abs(val);
      const shown = Math.min(5, count);
      for (let i = 0; i < shown; i++) {
        const checker = document.createElement("span");
        checker.className = `bg-checker ${val > 0 ? "ivory" : "ebony"}`;
        if (i === shown - 1 && count > 5) checker.textContent = String(count);
        pt.appendChild(checker);
      }

      pt.addEventListener("click", () => {
        if (!isMyTurn || !state.rolled) return;
        if (targetMove) {
          selectedFrom = null;
          state = applyBgMove(state, targetMove, myTurn);
          params.onSync(state);
          render();
          if (state.winner === null && getLegalMoves(state, myTurn).length === 0) {
            schedule(() => {
              if (state.winner === null && state.turn === myTurn) endTurn();
            }, 400);
          }
          return;
        }
        const hasMine = myTurn === 0 ? val > 0 : val < 0;
        if (hasMine && legal.some((m) => m.from === ptIdx)) {
          selectedFrom = ptIdx;
        } else {
          selectedFrom = null;
        }
        render();
      });
      return pt;
    };

    const topRow = document.createElement("div");
    topRow.className = "bg-half";
    for (let i = 12; i <= 23; i++) topRow.appendChild(buildPoint(i, true));

    const midBar = document.createElement("div");
    midBar.className = "bg-midbar";

    const barInfo = document.createElement("button");
    barInfo.type = "button";
    barInfo.className = `oak-btn ${selectedFrom === -1 ? "active" : ""}`;
    barInfo.textContent = `Bar: W:${state.bar[0]} B:${state.bar[1]} | Off: W:${state.off[0]} B:${state.off[1]}`;
    barInfo.addEventListener("click", () => {
      if (isMyTurn && state.rolled && state.bar[myTurn] > 0) {
        selectedFrom = -1;
        render();
      }
    });

    const diceControls = document.createElement("div");
    diceControls.className = "bg-dice-row";
    if (!state.rolled && isMyTurn) {
      const rollBtn = document.createElement("button");
      rollBtn.type = "button";
      rollBtn.className = "wax-btn";
      rollBtn.textContent = tr.rollDice;
      rollBtn.addEventListener("click", () => {
        state.dice = roll2d6();
        state.rolled = true;
        params.onSync(state);
        render();
        if (getLegalMoves(state, myTurn).length === 0) {
          schedule(() => {
            if (state.winner === null && state.turn === myTurn) endTurn();
          }, 800);
        }
      });
      diceControls.appendChild(rollBtn);
    } else {
      const diceSpan = document.createElement("span");
      diceSpan.className = "bg-dice-vals";
      diceSpan.textContent =
        state.dice.length > 0 ? `[ ${state.dice.join(" · ")} ]` : "—";
      diceControls.appendChild(diceSpan);

      const bearMoves = activeMoves.filter((m) => m.to === 24);
      for (const bearMove of bearMoves) {
        const bearBtn = document.createElement("button");
        bearBtn.type = "button";
        bearBtn.className = "wax-btn";
        bearBtn.textContent =
          bearMoves.length > 1 ? `Bear Off (${bearMove.die})` : "Bear Off";
        bearBtn.addEventListener("click", () => {
          selectedFrom = null;
          state = applyBgMove(state, bearMove, myTurn);
          params.onSync(state);
          render();
          if (state.winner === null && getLegalMoves(state, myTurn).length === 0) {
            schedule(() => {
              if (state.winner === null && state.turn === myTurn) endTurn();
            }, 400);
          }
        });
        diceControls.appendChild(bearBtn);
      }
    }

    midBar.append(barInfo, diceControls);

    const botRow = document.createElement("div");
    botRow.className = "bg-half";
    for (let i = 11; i >= 0; i--) botRow.appendChild(buildPoint(i, false));

    board.append(topRow, midBar, botRow);
    params.container.innerHTML = "";
    params.container.appendChild(board);
  };

  render();

  return {
    getState: () => state,
    updateState(next) {
      if (!isValidBackgammonState(next)) return;
      clearTimer();
      state = next;
      selectedFrom = null;
      render();
    },
    setDifficulty(diff) {
      currentDiff = diff;
    },
    reset() {
      clearTimer();
      selectedFrom = null;
      state = createInitialBackgammon();
      params.onSync(state);
      render();
    },
  };
}
