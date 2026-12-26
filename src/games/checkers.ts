import { Translations } from "../i18n";
import { BotDifficulty, OpponentMode, SeatRole } from "../types";

type Color = "w" | "b";
interface Piece {
  color: Color;
  king: boolean;
}
interface Move {
  fr: number;
  fc: number;
  tr: number;
  tc: number;
  cap?: { r: number; c: number };
}

export interface CheckersState {
  board: (Piece | null)[][];
  turn: Color;
  winner: Color | null;
  mustContinueFrom: { r: number; c: number } | null;
}

export function createInitialCheckers(): CheckersState {
  const board: (Piece | null)[][] = Array.from({ length: 8 }, () =>
    Array(8).fill(null)
  );
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 1) {
        if (r < 3) board[r][c] = { color: "b", king: false };
        else if (r > 4) board[r][c] = { color: "w", king: false };
      }
    }
  }
  return { board, turn: "w", winner: null, mustContinueFrom: null };
}

function cloneState(s: CheckersState): CheckersState {
  return {
    board: s.board.map((row) => row.map((p) => (p ? { ...p } : null))),
    turn: s.turn,
    winner: s.winner,
    mustContinueFrom: s.mustContinueFrom ? { ...s.mustContinueFrom } : null,
  };
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function getCapturesFrom(s: CheckersState, r: number, c: number): Move[] {
  const p = s.board[r][c];
  if (!p) return [];
  const moves: Move[] = [];
  const dirs: Array<[number, number]> = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ];
  if (p.king) {
    // Russian flying king captures
    for (const [dr, dc] of dirs) {
      let nr = r + dr;
      let nc = c + dc;
      while (inBounds(nr, nc) && !s.board[nr][nc]) {
        nr += dr;
        nc += dc;
      }
      if (!inBounds(nr, nc)) continue;
      const target = s.board[nr][nc];
      if (!target || target.color === p.color) continue;
      const capR = nr;
      const capC = nc;
      let lr = capR + dr;
      let lc = capC + dc;
      while (inBounds(lr, lc) && !s.board[lr][lc]) {
        moves.push({ fr: r, fc: c, tr: lr, tc: lc, cap: { r: capR, c: capC } });
        lr += dr;
        lc += dc;
      }
    }
  } else {
    // Regular man captures forward and backward
    for (const [dr, dc] of dirs) {
      const mr = r + dr;
      const mc = c + dc;
      const lr = r + 2 * dr;
      const lc = c + 2 * dc;
      if (
        inBounds(lr, lc) &&
        s.board[mr][mc] &&
        s.board[mr][mc]!.color !== p.color &&
        !s.board[lr][lc]
      ) {
        moves.push({ fr: r, fc: c, tr: lr, tc: lc, cap: { r: mr, c: mc } });
      }
    }
  }
  return moves;
}

function getMoves(s: CheckersState, color: Color): Move[] {
  if (s.mustContinueFrom && s.turn === color) {
    return getCapturesFrom(s, s.mustContinueFrom.r, s.mustContinueFrom.c);
  }

  const captures: Move[] = [];
  const normals: Move[] = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = s.board[r][c];
      if (!p || p.color !== color) continue;
      captures.push(...getCapturesFrom(s, r, c));

      if (p.king) {
        // Russian flying king slides along empty diagonals
        for (const [dr, dc] of [
          [-1, -1],
          [-1, 1],
          [1, -1],
          [1, 1],
        ] as Array<[number, number]>) {
          let nr = r + dr;
          let nc = c + dc;
          while (inBounds(nr, nc) && !s.board[nr][nc]) {
            normals.push({ fr: r, fc: c, tr: nr, tc: nc });
            nr += dr;
            nc += dc;
          }
        }
      } else {
        const dirs: Array<[number, number]> =
          p.color === "w"
            ? [
                [-1, -1],
                [-1, 1],
              ]
            : [
                [1, -1],
                [1, 1],
              ];
        for (const [dr, dc] of dirs) {
          const nr = r + dr;
          const nc = c + dc;
          if (inBounds(nr, nc) && !s.board[nr][nc]) {
            normals.push({ fr: r, fc: c, tr: nr, tc: nc });
          }
        }
      }
    }
  }

  return captures.length > 0 ? captures : normals;
}

function applyMove(s: CheckersState, m: Move): CheckersState {
  const next = cloneState(s);
  const p = next.board[m.fr][m.fc]!;
  next.board[m.fr][m.fc] = null;
  if (m.cap) next.board[m.cap.r][m.cap.c] = null;
  const becameKing =
    (p.color === "w" && m.tr === 0) || (p.color === "b" && m.tr === 7);
  next.board[m.tr][m.tc] = { color: p.color, king: p.king || becameKing };

  // In Russian checkers, promotion during capture immediately turns into a flying king
  // and continues jumping from the landing square if further captures exist.
  if (m.cap && getCapturesFrom(next, m.tr, m.tc).length > 0) {
    next.turn = p.color;
    next.mustContinueFrom = { r: m.tr, c: m.tc };
  } else {
    next.turn = p.color === "w" ? "b" : "w";
    next.mustContinueFrom = null;
  }

  if (getMoves(next, next.turn).length === 0) {
    next.winner = next.turn === "w" ? "b" : "w";
  }
  return next;
}

function evaluate(s: CheckersState): number {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = s.board[r][c];
      if (!p) continue;
      const base = p.king ? 350 : 100 + (p.color === "b" ? r * 8 : (7 - r) * 8);
      const center = (3.5 - Math.abs(3.5 - c)) * 4;
      score += p.color === "b" ? base + center : -(base + center);
    }
  }
  return score;
}

function alphaBeta(
  s: CheckersState,
  depth: number,
  alpha: number,
  beta: number
): number {
  if (s.winner === "b") return 10000 + depth;
  if (s.winner === "w") return -10000 - depth;
  if (depth === 0) return evaluate(s);

  const max = s.turn === "b";
  const moves = getMoves(s, s.turn);
  if (max) {
    let best = -Infinity;
    for (const m of moves) {
      const v = alphaBeta(applyMove(s, m), depth - 1, alpha, beta);
      if (v > best) best = v;
      if (v > alpha) alpha = v;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const m of moves) {
      const v = alphaBeta(applyMove(s, m), depth - 1, alpha, beta);
      if (v < best) best = v;
      if (v < beta) beta = v;
      if (beta <= alpha) break;
    }
    return best;
  }
}

function pickBotMove(s: CheckersState, diff: BotDifficulty): Move | null {
  const moves = getMoves(s, "b");
  if (moves.length === 0) return null;

  const depth = diff === "easy" ? 2 : diff === "medium" ? 3 : diff === "sharp" ? 3 : 4;
  const jitterAmt = diff === "easy" ? 40 : diff === "medium" ? 18 : diff === "sharp" ? 6 : 0;

  let best = moves[0];
  let bestScore = -Infinity;
  for (const m of moves) {
    const sc =
      alphaBeta(applyMove(s, m), depth - 1, -Infinity, Infinity) +
      (jitterAmt > 0 ? (Math.random() - 0.5) * jitterAmt : 0);
    if (sc > bestScore) {
      bestScore = sc;
      best = m;
    }
  }
  return best;
}

function isValidCheckersState(s: unknown): s is CheckersState {
  if (!s || typeof s !== "object") return false;
  const x = s as Record<string, unknown>;
  if (!Array.isArray(x.board) || x.board.length !== 8) return false;
  for (const row of x.board) {
    if (!Array.isArray(row) || row.length !== 8) return false;
    for (const cell of row) {
      if (cell === null) continue;
      if (!cell || typeof cell !== "object") return false;
      const p = cell as Record<string, unknown>;
      if ((p.color !== "w" && p.color !== "b") || typeof p.king !== "boolean") return false;
    }
  }
  if (x.turn !== "w" && x.turn !== "b") return false;
  if (x.winner !== null && x.winner !== "w" && x.winner !== "b") return false;
  if (x.mustContinueFrom !== null && x.mustContinueFrom !== undefined) {
    if (typeof x.mustContinueFrom !== "object") return false;
    const mc = x.mustContinueFrom as Record<string, unknown>;
    if (
      typeof mc.r !== "number" ||
      !Number.isInteger(mc.r) ||
      mc.r < 0 ||
      mc.r > 7 ||
      typeof mc.c !== "number" ||
      !Number.isInteger(mc.c) ||
      mc.c < 0 ||
      mc.c > 7
    ) {
      return false;
    }
  }
  return true;
}

export function mountCheckers(params: {
  container: HTMLElement;
  statusEl: HTMLElement;
  tr: Translations;
  mode: OpponentMode;
  difficulty: BotDifficulty;
  mySeat: SeatRole;
  onSync: (state: CheckersState) => void;
}): {
  getState: () => CheckersState;
  updateState: (state: CheckersState) => void;
  setDifficulty: (diff: BotDifficulty) => void;
  reset: () => void;
} {
  let state = createInitialCheckers();
  let selected: { r: number; c: number } | null = null;
  let currentDiff: BotDifficulty = params.difficulty;
  let pendingTimer: number | null = null;
  const isSpectator = params.mySeat === "spectator";
  const myColor: Color = params.mode === "bot" ? "w" : params.mySeat === "guest" ? "b" : "w";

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

  const maybeBot = () => {
    if (isSpectator || params.mode !== "bot" || state.winner || state.turn !== "b") return;
    schedule(() => {
      if (isSpectator || params.mode !== "bot" || state.winner || state.turn !== "b") return;
      const bm = pickBotMove(state, currentDiff);
      if (!bm) return;
      state = applyMove(state, bm);
      params.onSync(state);
      render();
      maybeBot();
    }, 320);
  };

  const render = () => {
    const { tr } = params;
    if (state.winner) {
      params.statusEl.textContent =
        state.winner === myColor
          ? tr.youWin
          : params.mode === "bot"
          ? tr.botWins
          : tr.opponentWins;
    } else {
      params.statusEl.textContent =
        state.turn === myColor
          ? tr.yourTurn
          : params.mode === "bot"
          ? tr.botTurn
          : tr.opponentTurn;
    }

    const legal =
      !isSpectator && !state.winner && state.turn === myColor
        ? getMoves(state, myColor)
        : [];
    const highlights = selected
      ? legal.filter((m) => m.fr === selected!.r && m.fc === selected!.c)
      : [];

    const boardEl = document.createElement("div");
    boardEl.className = "chess-board";

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const cell = document.createElement("button");
        cell.type = "button";
        cell.className = `chess-cell ${(r + c) % 2 === 1 ? "dark" : "light"}`;
        if (selected?.r === r && selected?.c === c) cell.classList.add("selected");
        const mv = highlights.find((m) => m.tr === r && m.tc === c);
        if (mv) cell.classList.add("legal");

        const p = state.board[r][c];
        if (p) {
          const disc = document.createElement("span");
          disc.className = `checker-disc ${p.color === "w" ? "ivory" : "ebony"} ${
            p.king ? "king" : ""
          }`;
          if (p.king) disc.textContent = "\u265B\uFE0E";
          cell.appendChild(disc);
        }

        cell.addEventListener("click", () => {
          if (isSpectator || state.winner || state.turn !== myColor) return;
          if (mv) {
            selected = null;
            state = applyMove(state, mv);
            params.onSync(state);
            render();
            maybeBot();
            return;
          }
          if (p && p.color === myColor && legal.some((m) => m.fr === r && m.fc === c)) {
            selected = { r, c };
          } else {
            selected = null;
          }
          render();
        });

        boardEl.appendChild(cell);
      }
    }

    params.container.innerHTML = "";
    params.container.appendChild(boardEl);
  };

  render();

  return {
    getState: () => state,
    updateState(next) {
      if (!isValidCheckersState(next)) return;
      clearTimer();
      state = {
        ...next,
        mustContinueFrom: next.mustContinueFrom ?? null,
      };
      selected = state.mustContinueFrom ? { ...state.mustContinueFrom } : null;
      render();
    },
    setDifficulty(diff) {
      currentDiff = diff;
    },
    reset() {
      clearTimer();
      selected = null;
      state = createInitialCheckers();
      params.onSync(state);
      render();
    },
  };
}
