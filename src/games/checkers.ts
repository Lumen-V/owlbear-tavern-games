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
  return { board, turn: "w", winner: null };
}

function cloneState(s: CheckersState): CheckersState {
  return {
    board: s.board.map((row) => row.map((p) => (p ? { ...p } : null))),
    turn: s.turn,
    winner: s.winner,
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
  return moves;
}

function getMoves(s: CheckersState, color: Color): Move[] {
  const captures: Move[] = [];
  const normals: Move[] = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = s.board[r][c];
      if (!p || p.color !== color) continue;
      captures.push(...getCapturesFrom(s, r, c));

      const dirs: Array<[number, number]> = p.king
        ? [
            [-1, -1],
            [-1, 1],
            [1, -1],
            [1, 1],
          ]
        : p.color === "w"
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

  if (m.cap && getCapturesFrom(next, m.tr, m.tc).length > 0) {
    next.turn = p.color; // multi-jump!
  } else {
    next.turn = p.color === "w" ? "b" : "w";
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

  const depth = diff === "easy" ? 2 : diff === "medium" ? 3 : diff === "sharp" ? 4 : 5;
  const jitterAmt = diff === "easy" ? 35 : diff === "medium" ? 15 : diff === "sharp" ? 6 : 0;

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

export function mountCheckers(params: {
  container: HTMLElement;
  statusEl: HTMLElement;
  tr: Translations;
  mode: OpponentMode;
  difficulty: BotDifficulty;
  mySeat: SeatRole;
  onSync: (state: CheckersState) => void;
}): {
  updateState: (state: CheckersState) => void;
  setDifficulty: (diff: BotDifficulty) => void;
  reset: () => void;
} {
  let state = createInitialCheckers();
  let selected: { r: number; c: number } | null = null;
  let currentDiff: BotDifficulty = params.difficulty;
  const isSpectator = params.mySeat === "spectator";
  const myColor: Color = params.mode === "bot" ? "w" : params.mySeat === "guest" ? "b" : "w";

  const maybeBot = () => {
    if (isSpectator || params.mode !== "bot" || state.winner || state.turn !== "b") return;
    window.setTimeout(() => {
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
          if (p.king) disc.textContent = "♛";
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
    updateState(next) {
      state = next;
      selected = null;
      render();
    },
    setDifficulty(diff) {
      currentDiff = diff;
    },
    reset() {
      selected = null;
      state = createInitialCheckers();
      params.onSync(state);
      render();
    },
  };
}
