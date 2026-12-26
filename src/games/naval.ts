import { Translations } from "../i18n";
import { BotDifficulty, OpponentMode, SeatRole } from "../types";

// 0 = water, 1 = ship, 2 = miss, 3 = hit
export interface NavalState {
  grids: [number[][], number[][]]; // 0 = host fleet, 1 = bot/guest fleet
  shipIds: [number[][], number[][]]; // -1 = water, 0..FLEET_SIZES.length-1 = ship ID
  turn: 0 | 1;
  winner: 0 | 1 | null;
  lastMsg: "hit" | "miss" | "";
}

const SIZE = 8;
const FLEET_SIZES = [4, 3, 3, 2, 2, 1, 1];

function generateFleet(): { grid: number[][]; shipIds: number[][] } {
  for (let retry = 0; retry < 100; retry++) {
    const grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
    const shipIds = Array.from({ length: SIZE }, () => Array(SIZE).fill(-1));
    let allPlaced = true;

    for (let id = 0; id < FLEET_SIZES.length; id++) {
      const len = FLEET_SIZES[id];
      let placed = false;
      for (let guard = 0; guard < 200; guard++) {
        const horiz = Math.random() < 0.5;
        const r = Math.floor(Math.random() * (horiz ? SIZE : SIZE - len + 1));
        const c = Math.floor(Math.random() * (horiz ? SIZE - len + 1 : SIZE));
        let ok = true;
        for (let i = 0; i < len && ok; i++) {
          const nr = r + (horiz ? 0 : i);
          const nc = c + (horiz ? i : 0);
          // Enforce 1-cell non-touching buffer in all 8 directions
          for (let dr = -1; dr <= 1 && ok; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              const ar = nr + dr;
              const ac = nc + dc;
              if (ar >= 0 && ar < SIZE && ac >= 0 && ac < SIZE && grid[ar][ac] !== 0) {
                ok = false;
                break;
              }
            }
          }
        }
        if (ok) {
          for (let i = 0; i < len; i++) {
            const nr = r + (horiz ? 0 : i);
            const nc = c + (horiz ? i : 0);
            grid[nr][nc] = 1;
            shipIds[nr][nc] = id;
          }
          placed = true;
          break;
        }
      }
      if (!placed) {
        allPlaced = false;
        break;
      }
    }

    if (allPlaced) return { grid, shipIds };
  }

  // Deterministic valid fallback layout with 1-cell buffers
  const grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
  const shipIds = Array.from({ length: SIZE }, () => Array(SIZE).fill(-1));
  const fallback: Array<Array<[number, number]>> = [
    [[0, 0], [0, 1], [0, 2], [0, 3]],
    [[2, 0], [2, 1], [2, 2]],
    [[4, 0], [4, 1], [4, 2]],
    [[0, 5], [0, 6]],
    [[2, 5], [2, 6]],
    [[6, 0]],
    [[6, 2]],
  ];
  fallback.forEach((cells, id) => {
    for (const [r, c] of cells) {
      grid[r][c] = 1;
      shipIds[r][c] = id;
    }
  });
  return { grid, shipIds };
}

export function createInitialNaval(): NavalState {
  const f0 = generateFleet();
  const f1 = generateFleet();
  return {
    grids: [f0.grid, f1.grid],
    shipIds: [f0.shipIds, f1.shipIds],
    turn: 0,
    winner: null,
    lastMsg: "",
  };
}

function getSunkShipIds(grid: number[][], shipIds: number[][]): Set<number> {
  const total = new Map<number, number>();
  const hits = new Map<number, number>();
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const id = shipIds[r][c];
      if (id < 0) continue;
      total.set(id, (total.get(id) ?? 0) + 1);
      if (grid[r][c] === 3) hits.set(id, (hits.get(id) ?? 0) + 1);
    }
  }
  const sunk = new Set<number>();
  for (const [id, count] of total.entries()) {
    if ((hits.get(id) ?? 0) >= count) sunk.add(id);
  }
  return sunk;
}

function isAdjacentToSunk(
  r: number,
  c: number,
  shipIds: number[][],
  sunk: Set<number>
): boolean {
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const ar = r + dr;
      const ac = c + dc;
      if (ar >= 0 && ar < SIZE && ac >= 0 && ac < SIZE && sunk.has(shipIds[ar][ac])) {
        return true;
      }
    }
  }
  return false;
}

function shipsRemaining(g: number[][]): number {
  let n = 0;
  for (const row of g) for (const v of row) if (v === 1) n++;
  return n;
}

function pickBotTarget(
  grid: number[][],
  shipIds: number[][],
  diff: BotDifficulty
): [number, number] {
  const sunk = getSunkShipIds(grid, shipIds);
  const unknowns: Array<[number, number]> = [];
  const activeHits: Array<[number, number]> = [];
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (grid[r][c] === 0 || grid[r][c] === 1) unknowns.push([r, c]);
      if (grid[r][c] === 3 && !sunk.has(shipIds[r][c])) activeHits.push([r, c]);
    }
  }

  const shouldHunt =
    activeHits.length > 0 && (diff !== "easy" || Math.random() < 0.65);

  if (shouldHunt) {
    const candidates: Array<[number, number]> = [];
    for (const [hr, hc] of activeHits) {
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
      const smartCandidates =
        diff === "hard" || diff === "sharp"
          ? candidates.filter(([r, c]) => !isAdjacentToSunk(r, c, shipIds, sunk))
          : candidates;
      const pool = smartCandidates.length > 0 ? smartCandidates : candidates;

      if (diff === "hard" || diff === "sharp") {
        const isActiveHit = (r: number, c: number) =>
          r >= 0 &&
          r < SIZE &&
          c >= 0 &&
          c < SIZE &&
          grid[r][c] === 3 &&
          !sunk.has(shipIds[r][c]);
        const aligned = pool.filter(([r, c]) => {
          const hasH = isActiveHit(r, c - 1) || isActiveHit(r, c + 1);
          const hasV = isActiveHit(r - 1, c) || isActiveHit(r + 1, c);
          const farH =
            (isActiveHit(r, c - 1) && isActiveHit(r, c - 2)) ||
            (isActiveHit(r, c + 1) && isActiveHit(r, c + 2));
          const farV =
            (isActiveHit(r - 1, c) && isActiveHit(r - 2, c)) ||
            (isActiveHit(r + 1, c) && isActiveHit(r + 2, c));
          return farH || farV || (hasH && !hasV) || (hasV && !hasH);
        });
        if (aligned.length > 0) {
          return aligned[Math.floor(Math.random() * aligned.length)];
        }
      }
      return pool[Math.floor(Math.random() * pool.length)];
    }
  }

  const openPool =
    diff === "hard" || diff === "sharp"
      ? unknowns.filter(([r, c]) => !isAdjacentToSunk(r, c, shipIds, sunk))
      : unknowns;
  const searchPool = openPool.length > 0 ? openPool : unknowns;

  if (diff === "hard" || (diff === "sharp" && Math.random() < 0.75)) {
    const parity = searchPool.filter(([r, c]) => (r + c) % 2 === 0);
    if (parity.length > 0) {
      return parity[Math.floor(Math.random() * parity.length)];
    }
  }

  return searchPool[Math.floor(Math.random() * searchPool.length)];
}

function isValidNavalState(s: unknown): s is NavalState {
  if (!s || typeof s !== "object") return false;
  const x = s as Record<string, unknown>;
  if (!Array.isArray(x.grids) || x.grids.length !== 2) return false;
  for (const g of x.grids) {
    if (!Array.isArray(g) || g.length !== SIZE) return false;
    for (const row of g) {
      if (!Array.isArray(row) || row.length !== SIZE) return false;
      if (!row.every((v) => v === 0 || v === 1 || v === 2 || v === 3)) return false;
    }
  }
  if (!Array.isArray(x.shipIds) || x.shipIds.length !== 2) return false;
  for (const sg of x.shipIds) {
    if (!Array.isArray(sg) || sg.length !== SIZE) return false;
    for (const row of sg) {
      if (!Array.isArray(row) || row.length !== SIZE) return false;
      if (
        !row.every(
          (v) =>
            typeof v === "number" &&
            Number.isInteger(v) &&
            v >= -1 &&
            v < FLEET_SIZES.length
        )
      ) {
        return false;
      }
    }
  }
  if (x.turn !== 0 && x.turn !== 1) return false;
  if (x.winner !== null && x.winner !== 0 && x.winner !== 1) return false;
  if (x.lastMsg !== "" && x.lastMsg !== "hit" && x.lastMsg !== "miss") return false;
  return true;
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
  getState: () => NavalState;
  updateState: (state: NavalState) => void;
  setDifficulty: (diff: BotDifficulty) => void;
  reset: () => void;
} {
  let state = createInitialNaval();
  let currentDiff: BotDifficulty = params.difficulty;
  let pendingTimer: number | null = null;
  const isSpectator = params.mySeat === "spectator";
  const myIdx: 0 | 1 = params.mode === "bot" ? 0 : params.mySeat === "guest" ? 1 : 0;
  const oppIdx: 0 | 1 = myIdx === 0 ? 1 : 0;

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

  const fireAt = (targetGridIdx: 0 | 1, r: number, c: number, shooter: 0 | 1) => {
    const g = state.grids[targetGridIdx];
    const v = g[r][c];
    if (v === 2 || v === 3 || state.winner !== null) return;

    const hit = v === 1;
    g[r][c] = hit ? 3 : 2;
    state.lastMsg = hit ? "hit" : "miss";

    if (shipsRemaining(g) === 0) {
      state.winner = shooter;
    } else if (!hit) {
      state.turn = shooter === 0 ? 1 : 0;
    }

    params.onSync(state);
    render();

    if (!isSpectator && params.mode === "bot" && state.winner === null && state.turn === 1) {
      schedule(() => {
        if (isSpectator || params.mode !== "bot" || state.winner !== null || state.turn !== 1) return;
        const [br, bc] = pickBotTarget(state.grids[0], state.shipIds[0], currentDiff);
        fireAt(0, br, bc, 1);
      }, 420);
    }
  };

  const renderGrid = (
    grid: number[][],
    shipIds: number[][],
    isEnemy: boolean
  ): HTMLDivElement => {
    const sunk = getSunkShipIds(grid, shipIds);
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
          btn.textContent = "X";
          btn.classList.add("hit");
          if (sunk.has(shipIds[r][c])) btn.classList.add("sunk");
        } else if (v === 1 && (!isEnemy || isSpectator)) {
          btn.textContent = "\u25A0\uFE0E";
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
    const msgText =
      state.lastMsg === "hit" ? tr.hit : state.lastMsg === "miss" ? tr.miss : "";
    const prefix = msgText ? `${msgText} — ` : "";
    if (state.winner !== null) {
      if (isSpectator) {
        const winnerName =
          state.winner === 0
            ? tr.hostLabel
            : params.mode === "bot"
            ? tr.botLabel
            : tr.guestLabel;
        params.statusEl.textContent = `${winnerName}!`;
      } else {
        params.statusEl.textContent =
          state.winner === myIdx
            ? tr.youWin
            : params.mode === "bot"
            ? tr.botWins
            : tr.opponentWins;
      }
    } else if (isSpectator) {
      const turnName =
        state.turn === 0
          ? tr.hostLabel
          : params.mode === "bot"
          ? tr.botLabel
          : tr.guestLabel;
      params.statusEl.textContent = `${prefix}${turnName}`;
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
    const mineTitle = document.createElement("div");
    mineTitle.className = "naval-title";
    const leftLabel = isSpectator ? tr.hostLabel : tr.yourFleet;
    mineTitle.textContent = `${leftLabel} (${shipsRemaining(state.grids[myIdx])})`;
    mine.append(mineTitle, renderGrid(state.grids[myIdx], state.shipIds[myIdx], false));

    const enemy = document.createElement("div");
    enemy.className = "naval-side";
    const enemyTitle = document.createElement("div");
    enemyTitle.className = "naval-title";
    const rightLabel = isSpectator
      ? params.mode === "bot"
        ? tr.botLabel
        : tr.guestLabel
      : tr.enemyWaters;
    enemyTitle.textContent = `${rightLabel} (${shipsRemaining(state.grids[oppIdx])})`;
    enemy.append(enemyTitle, renderGrid(state.grids[oppIdx], state.shipIds[oppIdx], true));

    wrap.append(mine, enemy);
    params.container.innerHTML = "";
    params.container.appendChild(wrap);
  };

  render();

  return {
    getState: () => state,
    updateState(next) {
      if (!isValidNavalState(next)) return;
      clearTimer();
      state = next;
      render();
    },
    setDifficulty(diff) {
      currentDiff = diff;
    },
    reset() {
      clearTimer();
      state = createInitialNaval();
      params.onSync(state);
      render();
    },
  };
}
