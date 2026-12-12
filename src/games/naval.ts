import { Translations } from "../i18n";
import { BotDifficulty, OpponentMode, SeatRole } from "../types";

// 0 = water, 1 = ship, 2 = miss, 3 = hit
export interface NavalState {
  grids: [number[][], number[][]]; // 0 = host fleet, 1 = bot/guest fleet
  turn: 0 | 1;
  winner: 0 | 1 | null;
  lastMsg: string;
}

const SIZE = 8;
const FLEET_SIZES = [4, 3, 3, 2, 2, 1, 1];

function generateFleet(): number[][] {
  const g = Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
  for (const len of FLEET_SIZES) {
    let placed = false;
    let guard = 0;
    while (!placed && guard < 400) {
      guard++;
      const horiz = Math.random() < 0.5;
      const r = Math.floor(Math.random() * (horiz ? SIZE : SIZE - len + 1));
      const c = Math.floor(Math.random() * (horiz ? SIZE - len + 1 : SIZE));
      let ok = true;
      for (let i = 0; i < len; i++) {
        const nr = r + (horiz ? 0 : i);
        const nc = c + (horiz ? i : 0);
        if (g[nr][nc] !== 0) ok = false;
      }
      if (ok) {
        for (let i = 0; i < len; i++) {
          g[r + (horiz ? 0 : i)][c + (horiz ? i : 0)] = 1;
        }
        placed = true;
      }
    }
  }
  return g;
}

export function createInitialNaval(): NavalState {
  return {
    grids: [generateFleet(), generateFleet()],
    turn: 0,
    winner: null,
    lastMsg: "",
  };
}

function shipsRemaining(g: number[][]): number {
  let n = 0;
  for (const row of g) for (const v of row) if (v === 1) n++;
  return n;
}

function pickBotTarget(grid: number[][], diff: BotDifficulty): [number, number] {
  const unknowns: Array<[number, number]> = [];
  const hits: Array<[number, number]> = [];
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (grid[r][c] === 0 || grid[r][c] === 1) unknowns.push([r, c]);
      if (grid[r][c] === 3) hits.push([r, c]);
    }
  }

  // Hunt adjacent to any wounded ship on ALL difficulties (Novice is smart too!)
  if (hits.length > 0) {
    const candidates: Array<[number, number]> = [];
    for (const [hr, hc] of hits) {
      for (const [dr, dc] of [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ]) {
        const nr = hr + dr;
        const nc = hc + dc;
        if (
          nr >= 0 &&
          nr < SIZE &&
          nc >= 0 &&
          nc < SIZE &&
          (grid[nr][nc] === 0 || grid[nr][nc] === 1)
        ) {
          candidates.push([nr, nc]);
        }
      }
    }
    if (candidates.length > 0) {
      if (diff === "hard" || diff === "sharp") {
        const aligned = candidates.filter(([r, c]) => {
          const hasH =
            (c > 0 && grid[r][c - 1] === 3) || (c < SIZE - 1 && grid[r][c + 1] === 3);
          const hasV =
            (r > 0 && grid[r - 1][c] === 3) || (r < SIZE - 1 && grid[r + 1][c] === 3);
          const farH =
            (c > 1 && grid[r][c - 1] === 3 && grid[r][c - 2] === 3) ||
            (c < SIZE - 2 && grid[r][c + 1] === 3 && grid[r][c + 2] === 3);
          const farV =
            (r > 1 && grid[r - 1][c] === 3 && grid[r - 2][c] === 3) ||
            (r < SIZE - 2 && grid[r + 1][c] === 3 && grid[r + 2][c] === 3);
          return farH || farV || (hasH && !hasV) || (hasV && !hasH);
        });
        if (aligned.length > 0) {
          return aligned[Math.floor(Math.random() * aligned.length)];
        }
      }
      return candidates[Math.floor(Math.random() * candidates.length)];
    }
  }

  if (diff === "hard" || (diff === "sharp" && Math.random() < 0.75)) {
    const parity = unknowns.filter(([r, c]) => (r + c) % 2 === 0);
    if (parity.length > 0) {
      return parity[Math.floor(Math.random() * parity.length)];
    }
  }

  return unknowns[Math.floor(Math.random() * unknowns.length)];
}

export function mountNaval(params: {
  container: HTMLElement;
  statusEl: HTMLElement;
  tr: Translations;
  mode: OpponentMode;
  difficulty: BotDifficulty;
  mySeat: SeatRole;
  onSync: (state: NavalState) => void;
}): {
  updateState: (state: NavalState) => void;
  setDifficulty: (diff: BotDifficulty) => void;
  reset: () => void;
} {
  let state = createInitialNaval();
  let currentDiff: BotDifficulty = params.difficulty;
  const isSpectator = params.mySeat === "spectator";
  const myIdx: 0 | 1 = params.mode === "bot" ? 0 : params.mySeat === "guest" ? 1 : 0;
  const oppIdx: 0 | 1 = myIdx === 0 ? 1 : 0;

  const fireAt = (targetGridIdx: 0 | 1, r: number, c: number, shooter: 0 | 1) => {
    const g = state.grids[targetGridIdx];
    const v = g[r][c];
    if (v === 2 || v === 3 || state.winner !== null) return;

    const hit = v === 1;
    g[r][c] = hit ? 3 : 2;
    state.lastMsg = hit ? params.tr.hit : params.tr.miss;

    if (shipsRemaining(g) === 0) {
      state.winner = shooter;
    } else if (!hit) {
      state.turn = shooter === 0 ? 1 : 0;
    }

    params.onSync(state);
    render();

    if (!isSpectator && params.mode === "bot" && state.winner === null && state.turn === 1) {
      window.setTimeout(() => {
        const [br, bc] = pickBotTarget(state.grids[0], currentDiff);
        fireAt(0, br, bc, 1);
      }, 420);
    }
  };

  const renderGrid = (grid: number[][], isEnemy: boolean): HTMLDivElement => {
    const el = document.createElement("div");
    el.className = "naval-grid";
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "naval-cell";
        const v = grid[r][c];
        if (v === 2) {
          btn.textContent = "•";
          btn.classList.add("miss");
        } else if (v === 3) {
          btn.textContent = "✖";
          btn.classList.add("hit");
        } else if (v === 1 && !isEnemy) {
          btn.textContent = "■";
          btn.classList.add("ship");
        }
        btn.disabled =
          isSpectator ||
          !isEnemy ||
          v === 2 ||
          v === 3 ||
          state.winner !== null ||
          state.turn !== myIdx;
        if (isEnemy) {
          btn.addEventListener("click", () => {
            fireAt(oppIdx, r, c, myIdx);
          });
        }
        el.appendChild(btn);
      }
    }
    return el;
  };

  const render = () => {
    const { tr } = params;
    const prefix = state.lastMsg ? `${state.lastMsg} — ` : "";
    if (state.winner !== null) {
      params.statusEl.textContent =
        state.winner === myIdx
          ? tr.youWin
          : params.mode === "bot"
          ? tr.botWins
          : tr.opponentWins;
    } else {
      params.statusEl.textContent =
        prefix +
        (state.turn === myIdx
          ? tr.yourTurn
          : params.mode === "bot"
          ? tr.botTurn
          : tr.opponentTurn);
    }

    const wrap = document.createElement("div");
    wrap.className = "naval-arena";

    const mine = document.createElement("div");
    mine.className = "naval-side";
    mine.innerHTML = `<div class="naval-title">${tr.yourFleet} (${shipsRemaining(state.grids[myIdx])})</div>`;
    mine.appendChild(renderGrid(state.grids[myIdx], false));

    const enemy = document.createElement("div");
    enemy.className = "naval-side";
    enemy.innerHTML = `<div class="naval-title">${tr.enemyWaters} (${shipsRemaining(state.grids[oppIdx])})</div>`;
    enemy.appendChild(renderGrid(state.grids[oppIdx], true));

    wrap.append(mine, enemy);
    params.container.innerHTML = "";
    params.container.appendChild(wrap);
  };

  render();

  return {
    updateState(next) {
      state = next;
      render();
    },
    setDifficulty(diff) {
      currentDiff = diff;
    },
    reset() {
      state = createInitialNaval();
      params.onSync(state);
      render();
    },
  };
}
