import { Translations } from "../i18n";
import { BotDifficulty, OpponentMode, SeatRole } from "../types";

export interface GomokuState {
  board: number[][]; // 11x11: 0 = empty, 1 = player 0 (☉), 2 = player 1 / bot (☾)
  turn: 0 | 1;
  winner: 0 | 1 | "draw" | null;
}

const SIZE = 11;

export function createInitialGomoku(): GomokuState {
  return {
    board: Array.from({ length: SIZE }, () => Array(SIZE).fill(0)),
    turn: 0,
    winner: null,
  };
}

function hasFive(board: number[][], p: number): boolean {
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (board[r][c] !== p) continue;
      for (const [dr, dc] of dirs) {
        let len = 1;
        for (let k = 1; k < 5; k++) {
          const nr = r + dr * k;
          const nc = c + dc * k;
          if (nr < 0 || nr >= SIZE || nc < 0 || nc >= SIZE || board[nr][nc] !== p) break;
          len++;
        }
        if (len >= 5) return true;
      }
    }
  }
  return false;
}

function evaluateCell(board: number[][], r: number, c: number, player: number): number {
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  let total = 0;
  for (const [dr, dc] of dirs) {
    let count = 1;
    let openEnds = 0;
    for (const sign of [-1, 1]) {
      let nr = r + dr * sign;
      let nc = c + dc * sign;
      while (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE && board[nr][nc] === player) {
        count++;
        nr += dr * sign;
        nc += dc * sign;
      }
      if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE && board[nr][nc] === 0) {
        openEnds++;
      }
    }
    if (count >= 5) total += 1000000;
    else if (count === 4 && openEnds === 2) total += 120000;
    else if (count === 4 && openEnds === 1) total += 18000;
    else if (count === 3 && openEnds === 2) total += 12000;
    else if (count === 3 && openEnds === 1) total += 900;
    else if (count === 2 && openEnds === 2) total += 250;
    else if (count === 2 && openEnds === 1) total += 40;
  }
  return total;
}

function pickBotMove(board: number[][], diff: BotDifficulty): [number, number] {
  const empty: Array<[number, number]> = [];
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (board[r][c] === 0) empty.push([r, c]);
    }
  }
  if (empty.length === SIZE * SIZE) return [Math.floor(SIZE / 2), Math.floor(SIZE / 2)];

  let best = empty[0];
  let bestScore = -Infinity;
  const defWeight =
    diff === "easy" ? 0.85 : diff === "medium" ? 0.98 : diff === "sharp" ? 1.08 : 1.18;
  const jitterMax =
    diff === "easy" ? 300 : diff === "medium" ? 110 : diff === "sharp" ? 30 : 0;

  for (const [r, c] of empty) {
    const attack = evaluateCell(board, r, c, 2);
    const defend = evaluateCell(board, r, c, 1) * defWeight;
    const center = (SIZE - Math.abs(r - SIZE / 2) - Math.abs(c - SIZE / 2)) * 2;
    const jitter = jitterMax > 0 ? Math.random() * jitterMax : 0;
    const score = attack + defend + center + jitter;
    if (score > bestScore) {
      bestScore = score;
      best = [r, c];
    }
  }
  return best;
}

export function mountGomoku(params: {
  container: HTMLElement;
  statusEl: HTMLElement;
  tr: Translations;
  mode: OpponentMode;
  difficulty: BotDifficulty;
  mySeat: SeatRole;
  onSync: (state: GomokuState) => void;
}): {
  updateState: (state: GomokuState) => void;
  setDifficulty: (diff: BotDifficulty) => void;
  reset: () => void;
} {
  let state = createInitialGomoku();
  let currentDiff: BotDifficulty = params.difficulty;
  const isSpectator = params.mySeat === "spectator";
  const myTurn: 0 | 1 = params.mode === "bot" ? 0 : params.mySeat === "guest" ? 1 : 0;

  const placeAt = (r: number, c: number, player: 0 | 1) => {
    if (state.board[r][c] !== 0 || state.winner !== null) return;
    state.board[r][c] = player + 1;
    if (hasFive(state.board, player + 1)) {
      state.winner = player;
    } else if (state.board.every((row) => row.every((v) => v !== 0))) {
      state.winner = "draw";
    } else {
      state.turn = player === 0 ? 1 : 0;
    }
    params.onSync(state);
    render();

    if (!isSpectator && params.mode === "bot" && state.winner === null && state.turn === 1) {
      window.setTimeout(() => {
        const [br, bc] = pickBotMove(state.board, currentDiff);
        placeAt(br, bc, 1);
      }, 280);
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
    boardEl.className = "gomoku-board";
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "gomoku-cell";
        const val = state.board[r][c];
        if (val === 1) {
          btn.textContent = "☉";
          btn.classList.add("p1");
        } else if (val === 2) {
          btn.textContent = "☾";
          btn.classList.add("p2");
        }
        btn.disabled = isSpectator || val !== 0 || state.winner !== null || state.turn !== myTurn;
        btn.addEventListener("click", () => {
          if (isSpectator) return;
          placeAt(r, c, myTurn);
        });
        boardEl.appendChild(btn);
      }
    }

    params.container.innerHTML = "";
    params.container.appendChild(boardEl);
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
      state = createInitialGomoku();
      params.onSync(state);
      render();
    },
  };
}
