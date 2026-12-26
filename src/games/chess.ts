import { Translations } from "../i18n";
import { BotDifficulty, OpponentMode, SeatRole } from "../types";

type Color = "w" | "b";
type PieceType = "K" | "Q" | "R" | "B" | "N" | "P";
interface Piece {
  color: Color;
  type: PieceType;
}
interface Move {
  fr: number;
  fc: number;
  tr: number;
  tc: number;
  castle?: "K" | "Q";
  promote?: PieceType;
}

export interface ChessState {
  board: (Piece | null)[][];
  turn: Color;
  castling: { wK: boolean; wQ: boolean; bK: boolean; bQ: boolean };
  winner: Color | "draw" | null;
}

const GLYPHS: Record<Color, Record<PieceType, string>> = {
  w: {
    K: "\u2654\uFE0E",
    Q: "\u2655\uFE0E",
    R: "\u2656\uFE0E",
    B: "\u2657\uFE0E",
    N: "\u2658\uFE0E",
    P: "\u2659\uFE0E",
  },
  b: {
    K: "\u265A\uFE0E",
    Q: "\u265B\uFE0E",
    R: "\u265C\uFE0E",
    B: "\u265D\uFE0E",
    N: "\u265E\uFE0E",
    P: "\u265F\uFE0E",
  },
};

const PIECE_VALUE: Record<PieceType, number> = {
  P: 100,
  N: 320,
  B: 330,
  R: 500,
  Q: 900,
  K: 20000,
};

export function createInitialChess(): ChessState {
  const back: PieceType[] = ["R", "N", "B", "Q", "K", "B", "N", "R"];
  const board: (Piece | null)[][] = Array.from({ length: 8 }, () =>
    Array(8).fill(null)
  );
  for (let c = 0; c < 8; c++) {
    board[0][c] = { color: "b", type: back[c] };
    board[1][c] = { color: "b", type: "P" };
    board[6][c] = { color: "w", type: "P" };
    board[7][c] = { color: "w", type: back[c] };
  }
  return {
    board,
    turn: "w",
    castling: { wK: true, wQ: true, bK: true, bQ: true },
    winner: null,
  };
}

function cloneState(s: ChessState): ChessState {
  return {
    board: s.board.map((row) => row.map((p) => (p ? { ...p } : null))),
    turn: s.turn,
    castling: { ...s.castling },
    winner: s.winner,
  };
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function pseudoMovesForSquare(
  s: ChessState,
  r: number,
  c: number,
  includeCastle = true
): Move[] {
  const p = s.board[r][c];
  if (!p) return [];
  const moves: Move[] = [];
  const opp: Color = p.color === "w" ? "b" : "w";

  if (p.type === "P") {
    const dir = p.color === "w" ? -1 : 1;
    const startRow = p.color === "w" ? 6 : 1;
    const promoRow = p.color === "w" ? 0 : 7;
    if (inBounds(r + dir, c) && !s.board[r + dir][c]) {
      moves.push({
        fr: r,
        fc: c,
        tr: r + dir,
        tc: c,
        promote: r + dir === promoRow ? "Q" : undefined,
      });
      if (r === startRow && !s.board[r + 2 * dir][c]) {
        moves.push({ fr: r, fc: c, tr: r + 2 * dir, tc: c });
      }
    }
    for (const dc of [-1, 1]) {
      const nr = r + dir;
      const nc = c + dc;
      if (inBounds(nr, nc) && s.board[nr][nc]?.color === opp) {
        moves.push({
          fr: r,
          fc: c,
          tr: nr,
          tc: nc,
          promote: nr === promoRow ? "Q" : undefined,
        });
      }
    }
  } else if (p.type === "N") {
    for (const [dr, dc] of [
      [-2, -1],
      [-2, 1],
      [-1, -2],
      [-1, 2],
      [1, -2],
      [1, 2],
      [2, -1],
      [2, 1],
    ]) {
      const nr = r + dr;
      const nc = c + dc;
      if (inBounds(nr, nc) && s.board[nr][nc]?.color !== p.color) {
        moves.push({ fr: r, fc: c, tr: nr, tc: nc });
      }
    }
  } else if (p.type === "B" || p.type === "R" || p.type === "Q") {
    const dirs: Array<[number, number]> = [];
    if (p.type === "B" || p.type === "Q") dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
    if (p.type === "R" || p.type === "Q") dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
    for (const [dr, dc] of dirs) {
      let nr = r + dr;
      let nc = c + dc;
      while (inBounds(nr, nc)) {
        const target = s.board[nr][nc];
        if (!target) {
          moves.push({ fr: r, fc: c, tr: nr, tc: nc });
        } else {
          if (target.color === opp) moves.push({ fr: r, fc: c, tr: nr, tc: nc });
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  } else if (p.type === "K") {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (inBounds(nr, nc) && s.board[nr][nc]?.color !== p.color) {
          moves.push({ fr: r, fc: c, tr: nr, tc: nc });
        }
      }
    }
    if (includeCastle) {
      const row = p.color === "w" ? 7 : 0;
      if (r === row && c === 4 && !isInCheck(s, p.color)) {
        const canK = p.color === "w" ? s.castling.wK : s.castling.bK;
        const canQ = p.color === "w" ? s.castling.wQ : s.castling.bQ;
        if (
          canK &&
          s.board[row][7]?.color === p.color &&
          s.board[row][7]?.type === "R" &&
          !s.board[row][5] &&
          !s.board[row][6] &&
          !isSquareAttacked(s, row, 5, opp) &&
          !isSquareAttacked(s, row, 6, opp)
        ) {
          moves.push({ fr: row, fc: 4, tr: row, tc: 6, castle: "K" });
        }
        if (
          canQ &&
          s.board[row][0]?.color === p.color &&
          s.board[row][0]?.type === "R" &&
          !s.board[row][3] &&
          !s.board[row][2] &&
          !s.board[row][1] &&
          !isSquareAttacked(s, row, 3, opp) &&
          !isSquareAttacked(s, row, 2, opp)
        ) {
          moves.push({ fr: row, fc: 4, tr: row, tc: 2, castle: "Q" });
        }
      }
    }
  }

  return moves;
}

function isSquareAttacked(
  s: ChessState,
  tr: number,
  tc: number,
  byColor: Color
): boolean {
  // Pawn attacks directly (even onto empty squares for castling legality)
  const pawnRow = byColor === "w" ? tr + 1 : tr - 1;
  if (pawnRow >= 0 && pawnRow < 8) {
    for (const dc of [-1, 1]) {
      const pc = tc + dc;
      if (pc >= 0 && pc < 8) {
        const p = s.board[pawnRow][pc];
        if (p && p.color === byColor && p.type === "P") return true;
      }
    }
  }

  // Knight attacks
  for (const [dr, dc] of [
    [-2, -1],
    [-2, 1],
    [-1, -2],
    [-1, 2],
    [1, -2],
    [1, 2],
    [2, -1],
    [2, 1],
  ]) {
    const nr = tr + dr;
    const nc = tc + dc;
    if (inBounds(nr, nc)) {
      const p = s.board[nr][nc];
      if (p && p.color === byColor && p.type === "N") return true;
    }
  }

  // King attacks
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = tr + dr;
      const nc = tc + dc;
      if (inBounds(nr, nc)) {
        const p = s.board[nr][nc];
        if (p && p.color === byColor && p.type === "K") return true;
      }
    }
  }

  // Diagonal sliders (Bishop / Queen)
  for (const [dr, dc] of [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ]) {
    let nr = tr + dr;
    let nc = tc + dc;
    while (inBounds(nr, nc)) {
      const p = s.board[nr][nc];
      if (p) {
        if (p.color === byColor && (p.type === "B" || p.type === "Q")) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  // Orthogonal sliders (Rook / Queen)
  for (const [dr, dc] of [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ]) {
    let nr = tr + dr;
    let nc = tc + dc;
    while (inBounds(nr, nc)) {
      const p = s.board[nr][nc];
      if (p) {
        if (p.color === byColor && (p.type === "R" || p.type === "Q")) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  return false;
}

function isInCheck(s: ChessState, color: Color): boolean {
  let kr = -1;
  let kc = -1;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = s.board[r][c];
      if (p?.color === color && p.type === "K") {
        kr = r;
        kc = c;
      }
    }
  }
  if (kr === -1) return false;
  return isSquareAttacked(s, kr, kc, color === "w" ? "b" : "w");
}

function applyMove(s: ChessState, m: Move): ChessState {
  const next = cloneState(s);
  const piece = next.board[m.fr][m.fc]!;
  next.board[m.fr][m.fc] = null;
  next.board[m.tr][m.tc] = m.promote
    ? { color: piece.color, type: m.promote }
    : piece;

  if (m.castle === "K") {
    next.board[m.tr][5] = next.board[m.tr][7];
    next.board[m.tr][7] = null;
  } else if (m.castle === "Q") {
    next.board[m.tr][3] = next.board[m.tr][0];
    next.board[m.tr][0] = null;
  }

  if (piece.type === "K") {
    if (piece.color === "w") {
      next.castling.wK = false;
      next.castling.wQ = false;
    } else {
      next.castling.bK = false;
      next.castling.bQ = false;
    }
  }
  if ((m.fr === 7 && m.fc === 0) || (m.tr === 7 && m.tc === 0)) next.castling.wQ = false;
  if ((m.fr === 7 && m.fc === 7) || (m.tr === 7 && m.tc === 7)) next.castling.wK = false;
  if ((m.fr === 0 && m.fc === 0) || (m.tr === 0 && m.tc === 0)) next.castling.bQ = false;
  if ((m.fr === 0 && m.fc === 7) || (m.tr === 0 && m.tc === 7)) next.castling.bK = false;

  next.turn = s.turn === "w" ? "b" : "w";
  return next;
}

function getAllLegalMoves(s: ChessState, color: Color): Move[] {
  const legal: Move[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = s.board[r][c];
      if (!p || p.color !== color) continue;
      for (const m of pseudoMovesForSquare(s, r, c, true)) {
        const after = applyMove(s, m);
        if (!isInCheck(after, color)) legal.push(m);
      }
    }
  }
  return legal;
}

const PST_PAWN = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [50, 50, 50, 50, 50, 50, 50, 50],
  [10, 10, 20, 30, 30, 20, 10, 10],
  [5, 5, 10, 28, 28, 10, 5, 5],
  [0, 0, 0, 24, 24, 0, 0, 0],
  [5, -5, -10, 0, 0, -10, -5, 5],
  [5, 10, 10, -20, -20, 10, 10, 5],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

const PST_KNIGHT = [
  [-50, -40, -30, -30, -30, -30, -40, -50],
  [-40, -20, 0, 5, 5, 0, -20, -40],
  [-30, 5, 12, 18, 18, 12, 5, -30],
  [-30, 5, 18, 24, 24, 18, 5, -30],
  [-30, 5, 18, 24, 24, 18, 5, -30],
  [-30, 5, 12, 18, 18, 12, 5, -30],
  [-40, -20, 0, 0, 0, 0, -20, -40],
  [-50, -40, -30, -30, -30, -30, -40, -50],
];

function evaluateBoard(s: ChessState, usePositional: boolean, advancedEval: boolean): number {
  let score = 0;
  let bBishops = 0;
  let wBishops = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = s.board[r][c];
      if (!p) continue;
      let bonus = (3.5 - Math.abs(3.5 - r) + (3.5 - Math.abs(3.5 - c))) * (usePositional ? 5 : 2);
      if (usePositional) {
        const pr = p.color === "w" ? r : 7 - r;
        if (p.type === "P") bonus = PST_PAWN[pr][c];
        else if (p.type === "N") bonus = PST_KNIGHT[pr][c];
        else if (p.type === "B") bonus *= 1.4;
        else if (p.type === "R" && pr === 1) bonus += 18;
        else if (p.type === "K") bonus = pr === 7 ? (c <= 2 || c >= 6 ? 24 : -12) : -30;
      }
      if (advancedEval && p.type === "B") {
        if (p.color === "b") bBishops++;
        else wBishops++;
      }
      const val = PIECE_VALUE[p.type] + bonus;
      score += p.color === "b" ? val : -val;
    }
  }
  if (advancedEval) {
    if (bBishops >= 2) score += 30;
    if (wBishops >= 2) score -= 30;
  }
  return score;
}

function moveOrderScore(s: ChessState, m: Move): number {
  const victim = s.board[m.tr][m.tc];
  const attacker = s.board[m.fr][m.fc];
  let sc = m.promote ? 900 : m.castle ? 80 : 0;
  if (victim && attacker) {
    sc += PIECE_VALUE[victim.type] * 10 - PIECE_VALUE[attacker.type];
  }
  return sc;
}

function alphaBeta(
  s: ChessState,
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  usePositional: boolean,
  advancedEval: boolean
): number {
  const color: Color = maximizing ? "b" : "w";
  const moves = getAllLegalMoves(s, color);
  if (moves.length === 0) {
    if (isInCheck(s, color)) {
      return maximizing ? -99999 - depth * 10 : 99999 + depth * 10;
    }
    return 0;
  }
  if (depth === 0) return evaluateBoard(s, usePositional, advancedEval);

  moves.sort((a, b) => moveOrderScore(s, b) - moveOrderScore(s, a));

  if (maximizing) {
    let best = -Infinity;
    for (const m of moves) {
      const val = alphaBeta(
        applyMove(s, m),
        depth - 1,
        alpha,
        beta,
        false,
        usePositional,
        advancedEval
      );
      if (val > best) best = val;
      if (val > alpha) alpha = val;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const m of moves) {
      const val = alphaBeta(
        applyMove(s, m),
        depth - 1,
        alpha,
        beta,
        true,
        usePositional,
        advancedEval
      );
      if (val < best) best = val;
      if (val < beta) beta = val;
      if (beta <= alpha) break;
    }
    return best;
  }
}

function pickBotMove(s: ChessState, difficulty: BotDifficulty): Move | null {
  const moves = getAllLegalMoves(s, "b");
  if (moves.length === 0) return null;

  const cfg =
    difficulty === "easy"
      ? { depth: 1, usePositional: false, advancedEval: false, safeWindow: 90 }
      : difficulty === "medium"
      ? { depth: 2, usePositional: false, advancedEval: false, safeWindow: 35 }
      : difficulty === "sharp"
      ? { depth: 3, usePositional: true, advancedEval: false, safeWindow: 15 }
      : { depth: 3, usePositional: true, advancedEval: true, safeWindow: 0 };

  moves.sort((a, b) => moveOrderScore(s, b) - moveOrderScore(s, a));

  // Search every root move with full window so exact minimax scores are compared
  const scored = moves.map((move) => ({
    move,
    score: alphaBeta(
      applyMove(s, move),
      cfg.depth - 1,
      -Infinity,
      Infinity,
      false,
      cfg.usePositional,
      cfg.advancedEval
    ),
  }));

  let bestScore = -Infinity;
  for (const item of scored) {
    if (item.score > bestScore) bestScore = item.score;
  }

  if (cfg.safeWindow <= 0) {
    return scored.find((item) => item.score === bestScore)!.move;
  }

  const nearBest = scored.filter((item) => item.score >= bestScore - cfg.safeWindow);
  return nearBest[Math.floor(Math.random() * nearBest.length)].move;
}

const VALID_PIECE_TYPES = new Set<string>(["K", "Q", "R", "B", "N", "P"]);

function isValidChessState(s: unknown): s is ChessState {
  if (!s || typeof s !== "object") return false;
  const x = s as Record<string, unknown>;
  if (!Array.isArray(x.board) || x.board.length !== 8) return false;
  for (const row of x.board) {
    if (!Array.isArray(row) || row.length !== 8) return false;
    for (const cell of row) {
      if (cell === null) continue;
      if (!cell || typeof cell !== "object") return false;
      const p = cell as Record<string, unknown>;
      if (
        (p.color !== "w" && p.color !== "b") ||
        typeof p.type !== "string" ||
        !VALID_PIECE_TYPES.has(p.type)
      ) {
        return false;
      }
    }
  }
  if (x.turn !== "w" && x.turn !== "b") return false;
  if (!x.castling || typeof x.castling !== "object") return false;
  const cas = x.castling as Record<string, unknown>;
  if (
    typeof cas.wK !== "boolean" ||
    typeof cas.wQ !== "boolean" ||
    typeof cas.bK !== "boolean" ||
    typeof cas.bQ !== "boolean"
  ) {
    return false;
  }
  if (x.winner !== null && x.winner !== "w" && x.winner !== "b" && x.winner !== "draw") {
    return false;
  }
  return true;
}

export function mountChess(params: {
  container: HTMLElement;
  statusEl: HTMLElement;
  tr: Translations;
  mode: OpponentMode;
  difficulty: BotDifficulty;
  mySeat: SeatRole;
  onSync: (state: ChessState) => void;
}): {
  getState: () => ChessState;
  updateState: (state: ChessState) => void;
  setDifficulty: (diff: BotDifficulty) => void;
  reset: () => void;
} {
  let state = createInitialChess();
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

  const finalizeTurn = (next: ChessState) => {
    const legal = getAllLegalMoves(next, next.turn);
    if (legal.length === 0) {
      next.winner = isInCheck(next, next.turn)
        ? next.turn === "w"
          ? "b"
          : "w"
        : "draw";
    }
    state = next;
    params.onSync(state);
    render();

    if (!isSpectator && params.mode === "bot" && !state.winner && state.turn === "b") {
      schedule(() => {
        if (isSpectator || params.mode !== "bot" || state.winner || state.turn !== "b") return;
        const bm = pickBotMove(state, currentDiff);
        if (!bm) return;
        const after = applyMove(state, bm);
        const oppLegal = getAllLegalMoves(after, after.turn);
        if (oppLegal.length === 0) {
          after.winner = isInCheck(after, after.turn)
            ? after.turn === "w"
              ? "b"
              : "w"
            : "draw";
        }
        state = after;
        params.onSync(state);
        render();
      }, 360);
    }
  };

  const render = () => {
    const { tr } = params;
    if (state.winner === "draw") {
      params.statusEl.textContent = tr.draw;
    } else if (state.winner) {
      params.statusEl.textContent =
        state.winner === myColor
          ? tr.youWin
          : params.mode === "bot"
          ? tr.botWins
          : tr.opponentWins;
    } else {
      const checkTxt = isInCheck(state, state.turn) ? ` (${tr.check})` : "";
      if (state.turn === myColor) {
        params.statusEl.textContent = `${tr.yourTurn}${checkTxt}`;
      } else {
        params.statusEl.textContent =
          (params.mode === "bot" ? tr.botTurn : tr.opponentTurn) + checkTxt;
      }
    }

    const legal =
      !isSpectator && !state.winner && state.turn === myColor
        ? getAllLegalMoves(state, myColor)
        : [];
    const highlights = selected
      ? legal.filter((m) => m.fr === selected!.r && m.fc === selected!.c)
      : [];

    const boardEl = document.createElement("div");
    boardEl.className = "chess-board";

    const rows = myColor === "w" ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
    const cols = myColor === "w" ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];

    for (const r of rows) {
      for (const c of cols) {
        const cell = document.createElement("button");
        cell.type = "button";
        const isDark = (r + c) % 2 === 1;
        cell.className = `chess-cell ${isDark ? "dark" : "light"}`;
        if (selected?.r === r && selected?.c === c) cell.classList.add("selected");
        const targetMove = highlights.find((m) => m.tr === r && m.tc === c);
        if (targetMove) cell.classList.add("legal");

        const p = state.board[r][c];
        if (p) {
          const span = document.createElement("span");
          span.className = `chess-piece ${p.color === "w" ? "white" : "black"}`;
          span.textContent = GLYPHS[p.color][p.type];
          cell.appendChild(span);
        }

        cell.addEventListener("click", () => {
          if (isSpectator || state.winner || state.turn !== myColor) return;
          if (targetMove) {
            selected = null;
            finalizeTurn(applyMove(state, targetMove));
            return;
          }
          if (p && p.color === myColor) {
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
      if (!isValidChessState(next)) return;
      clearTimer();
      state = next;
      selected = null;
      render();
    },
    setDifficulty(diff) {
      currentDiff = diff;
    },
    reset() {
      clearTimer();
      selected = null;
      state = createInitialChess();
      params.onSync(state);
      render();
    },
  };
}
