import { Translations } from "../i18n";
import { BotDifficulty, OpponentMode, SeatRole } from "../types";

export interface Connect4State {
  board: number[][]; // 6 rows x 7 cols: 0 = empty, 1 = player 0 (gold), 2 = player 1 / bot (crimson)
  turn: 0 | 1;
  winner: 0 | 1 | "draw" | null;
}

const ROWS = 6;
const COLS = 7;

export function createInitialConnect4(): Connect4State {
  return {
    board: Array.from({ length: ROWS }, () => Array(COLS).fill(0)),
    turn: 0,
    winner: null,
  };
}

function getDropRow(board: number[][], col: number): number {
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r][col] === 0) return r;
  }
  return -1;
}

function checkWin(board: number[][], p: number): boolean {
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (board[r][c] !== p) continue;
      for (const [dr, dc] of dirs) {
        let count = 1;
        for (let k = 1; k < 4; k++) {
          const nr = r + dr * k;
          const nc = c + dc * k;
          if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS || board[nr][nc] !== p) {
            break;
          }
          count++;
        }
        if (count === 4) return true;
      }
    }
  }
  return false;
}

function scoreWindow(w: number[], piece: number): number {
  const opp = piece === 2 ? 1 : 2;
  const mine = w.filter((x) => x === piece).length;
  const theirs = w.filter((x) => x === opp).length;
  const empty = w.filter((x) => x === 0).length;

  if (mine === 4) return 10000;
  if (mine === 3 && empty === 1) return 120;
  if (mine === 2 && empty === 2) return 16;
  if (theirs === 3 && empty === 1) return -140;
  if (theirs === 2 && empty === 2) return -12;
  return 0;
}

function evaluate(board: number[][]): number {
  let score = 0;
  // Center column dominance
  for (let r = 0; r < ROWS; r++) {
    if (board[r][3] === 2) score += 18;
    else if (board[r][3] === 1) score -= 18;
  }

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS - 3; c++) {
      score += scoreWindow([board[r][c], board[r][c + 1], board[r][c + 2], board[r][c + 3]], 2);
    }
  }
  for (let r = 0; r < ROWS - 3; r++) {
    for (let c = 0; c < COLS; c++) {
      score += scoreWindow([board[r][c], board[r + 1][c], board[r + 2][c], board[r + 3][c]], 2);
    }
  }
  for (let r = 0; r < ROWS - 3; r++) {
    for (let c = 0; c < COLS - 3; c++) {
      score += scoreWindow([board[r][c], board[r + 1][c + 1], board[r + 2][c + 2], board[r + 3][c + 3]], 2);
      score += scoreWindow([board[r + 3][c], board[r + 2][c + 1], board[r + 1][c + 2], board[r][c + 3]], 2);
    }
  }
  return score;
}

function getValidCols(board: number[][]): number[] {
  const cols: number[] = [];
  for (const c of [3, 2, 4, 1, 5, 0, 6]) {
    if (board[0][c] === 0) cols.push(c);
  }
  return cols;
}

function minimax(
  board: number[][],
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean
): number {
  if (checkWin(board, 2)) return 100000 + depth;
  if (checkWin(board, 1)) return -100000 - depth;
  const cols = getValidCols(board);
  if (cols.length === 0) return 0;
  if (depth === 0) return evaluate(board);

  if (maximizing) {
    let best = -Infinity;
    for (const c of cols) {
      const r = getDropRow(board, c);
      board[r][c] = 2;
      const val = minimax(board, depth - 1, alpha, beta, false);
      board[r][c] = 0;
      if (val > best) best = val;
      if (val > alpha) alpha = val;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const c of cols) {
      const r = getDropRow(board, c);
      board[r][c] = 1;
      const val = minimax(board, depth - 1, alpha, beta, true);
      board[r][c] = 0;
      if (val < best) best = val;
      if (val < beta) beta = val;
      if (beta <= alpha) break;
    }
    return best;
  }
}

function pickBotCol(board: number[][], diff: BotDifficulty): number {
  const cols = getValidCols(board);
  const depth = diff === "easy" ? 3 : diff === "medium" ? 4 : diff === "sharp" ? 5 : 6;
  const jitterAmt = diff === "easy" ? 45 : diff === "medium" ? 18 : diff === "sharp" ? 8 : 0;

  const copy = board.map((row) => [...row]);
  let bestCol = cols[0];
  let bestScore = -Infinity;

  for (const c of cols) {
    const r = getDropRow(copy, c);
    copy[r][c] = 2;
    const sc =
      minimax(copy, depth - 1, -Infinity, Infinity, false) +
      (jitterAmt > 0 ? (Math.random() - 0.5) * jitterAmt : 0);
    copy[r][c] = 0;
    if (sc > bestScore) {
      bestScore = sc;
      bestCol = c;
    }
  }
  return bestCol;
}

function isValidConnect4State(s: unknown): s is Connect4State {
  if (!s || typeof s !== "object") return false;
  const x = s as Record<string, unknown>;
  if (!Array.isArray(x.board) || x.board.length !== ROWS) return false;
  for (const row of x.board) {
    if (!Array.isArray(row) || row.length !== COLS) return false;
    if (!row.every((v) => v === 0 || v === 1 || v === 2)) return false;
  }
  if (x.turn !== 0 && x.turn !== 1) return false;
  if (x.winner !== null && x.winner !== 0 && x.winner !== 1 && x.winner !== "draw") {
    return false;
  }
  return true;
}

export function mountConnect4(params: {
  container: HTMLElement;
  statusEl: HTMLElement;
  tr: Translations;
  mode: OpponentMode;
  difficulty: BotDifficulty;
  mySeat: SeatRole;
  onSync: (state: Connect4State) => void;
}): {
  getState: () => Connect4State;
  updateState: (state: Connect4State) => void;
  setDifficulty: (diff: BotDifficulty) => void;
  reset: () => void;
} {
  let state = createInitialConnect4();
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

  const dropInCol = (col: number, player: 0 | 1) => {
    const r = getDropRow(state.board, col);
    if (r === -1 || state.winner !== null) return;
    state.board[r][col] = player + 1;
    if (checkWin(state.board, player + 1)) {
      state.winner = player;
    } else if (getValidCols(state.board).length === 0) {
      state.winner = "draw";
    } else {
      state.turn = player === 0 ? 1 : 0;
    }
    params.onSync(state);
    render();

    if (!isSpectator && params.mode === "bot" && state.winner === null && state.turn === 1) {
      schedule(() => {
        if (isSpectator || params.mode !== "bot" || state.winner !== null || state.turn !== 1) return;
        const bc = pickBotCol(state.board, currentDiff);
        dropInCol(bc, 1);
      }, 300);
    }
  };

  const render = () => {
    const { tr } = params;
    if (state.winner === "draw") params.statusEl.textContent = tr.draw;
    else if (state.winner !== null) {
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

    const boardEl = document.createElement("div");
    boardEl.className = "c4-board";

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const cell = document.createElement("button");
        cell.type = "button";
        cell.className = "c4-cell";
        const val = state.board[r][c];
        const disc = document.createElement("span");
        disc.className = `c4-disc ${val === 1 ? "gold" : val === 2 ? "crimson" : "empty"}`;
        cell.appendChild(disc);
        cell.disabled = isSpectator || state.winner !== null || state.turn !== myTurn;
        cell.addEventListener("click", () => {
          if (isSpectator || state.winner !== null || state.turn !== myTurn) return;
          dropInCol(c, myTurn);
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
      if (!isValidConnect4State(next)) return;
      clearTimer();
      state = next;
      render();
    },
    setDifficulty(diff) {
      currentDiff = diff;
    },
    reset() {
      clearTimer();
      state = createInitialConnect4();
      params.onSync(state);
      render();
    },
  };
}
