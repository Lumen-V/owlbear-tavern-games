import { Translations } from "../i18n";
import { BotDifficulty, OpponentMode, SeatRole } from "../types";

type Suit = "♠" | "♥" | "♦" | "♣";
interface Card {
  suit: Suit;
  rank: number; // 6..14 (14 = Ace)
}
interface TablePair {
  attack: Card;
  defense: Card | null;
}

export interface DurakState {
  deck: Card[];
  trumpSuit: Suit;
  trumpCard: Card | null;
  hands: [Card[], Card[]]; // 0 = host, 1 = bot/guest
  table: TablePair[];
  attacker: 0 | 1;
  turn: 0 | 1;
  winner: 0 | 1 | "draw" | null;
  isFirstBout: boolean;
}

const SUITS: Suit[] = ["♠", "♥", "♦", "♣"];
const SUIT_TEXT: Record<Suit, string> = {
  "♠": "\u2660\uFE0E",
  "♥": "\u2665\uFE0E",
  "♦": "\u2666\uFE0E",
  "♣": "\u2663\uFE0E",
};
const RANK_NAMES: Record<number, string> = {
  6: "6",
  7: "7",
  8: "8",
  9: "9",
  10: "10",
  11: "J",
  12: "Q",
  13: "K",
  14: "A",
};

function isRed(s: Suit): boolean {
  return s === "♥" || s === "♦";
}

function createInitialDurak(): DurakState {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (let rank = 6; rank <= 14; rank++) {
      deck.push({ suit, rank });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const hands: [Card[], Card[]] = [deck.splice(0, 6), deck.splice(0, 6)];
  const trumpCard = deck[deck.length - 1] ?? null;
  const trumpSuit = trumpCard ? trumpCard.suit : "♠";

  return {
    deck,
    trumpSuit,
    trumpCard,
    hands,
    table: [],
    attacker: 0,
    turn: 0,
    winner: null,
    isFirstBout: true,
  };
}

function maxAttackCards(s: DurakState): number {
  return s.isFirstBout ? 5 : 6;
}

function isValidCard(c: unknown): c is Card {
  if (!c || typeof c !== "object") return false;
  const x = c as Record<string, unknown>;
  return (
    typeof x.suit === "string" &&
    (SUITS as string[]).includes(x.suit) &&
    typeof x.rank === "number" &&
    Number.isInteger(x.rank) &&
    x.rank >= 6 &&
    x.rank <= 14
  );
}

function isValidDurakState(s: unknown): s is DurakState {
  if (!s || typeof s !== "object") return false;
  const x = s as Record<string, unknown>;
  if (!Array.isArray(x.deck) || !x.deck.every(isValidCard)) return false;
  if (typeof x.trumpSuit !== "string" || !(SUITS as string[]).includes(x.trumpSuit)) {
    return false;
  }
  if (x.trumpCard !== null && !isValidCard(x.trumpCard)) return false;
  if (
    !Array.isArray(x.hands) ||
    x.hands.length !== 2 ||
    !Array.isArray(x.hands[0]) ||
    !x.hands[0].every(isValidCard) ||
    !Array.isArray(x.hands[1]) ||
    !x.hands[1].every(isValidCard)
  ) {
    return false;
  }
  if (!Array.isArray(x.table)) return false;
  for (const pair of x.table) {
    if (!pair || typeof pair !== "object") return false;
    const p = pair as Record<string, unknown>;
    if (!isValidCard(p.attack)) return false;
    if (p.defense !== null && !isValidCard(p.defense)) return false;
  }
  if (x.attacker !== 0 && x.attacker !== 1) return false;
  if (x.turn !== 0 && x.turn !== 1) return false;
  if (x.winner !== null && x.winner !== 0 && x.winner !== 1 && x.winner !== "draw") {
    return false;
  }
  if (x.isFirstBout !== undefined && typeof x.isFirstBout !== "boolean") return false;
  return true;
}

function canBeat(attack: Card, defense: Card, trump: Suit): boolean {
  if (defense.suit === attack.suit) return defense.rank > attack.rank;
  return defense.suit === trump && attack.suit !== trump;
}

function tableRanks(table: TablePair[]): Set<number> {
  const ranks = new Set<number>();
  for (const p of table) {
    ranks.add(p.attack.rank);
    if (p.defense) ranks.add(p.defense.rank);
  }
  return ranks;
}

function sortHand(hand: Card[], trump: Suit): Card[] {
  return [...hand].sort((a, b) => {
    const aT = a.suit === trump ? 1 : 0;
    const bT = b.suit === trump ? 1 : 0;
    if (aT !== bT) return aT - bT;
    return a.rank - b.rank;
  });
}

export function mountDurak(params: {
  container: HTMLElement;
  statusEl: HTMLElement;
  tr: Translations;
  mode: OpponentMode;
  difficulty: BotDifficulty;
  mySeat: SeatRole;
  onSync: (state: DurakState) => void;
}): {
  getState: () => DurakState;
  updateState: (state: DurakState) => void;
  setDifficulty: (diff: BotDifficulty) => void;
  reset: () => void;
} {
  let state = createInitialDurak();
  let currentDiff: BotDifficulty = params.difficulty;
  let pendingTimer: number | null = null;
  const isSpectator = params.mySeat === "spectator";
  const mySeatIdx: 0 | 1 = params.mode === "bot" ? 0 : params.mySeat === "guest" ? 1 : 0;
  const oppIdx: 0 | 1 = mySeatIdx === 0 ? 1 : 0;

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

  const refillHands = (s: DurakState) => {
    const first = s.attacker;
    const second: 0 | 1 = first === 0 ? 1 : 0;
    for (const idx of [first, second] as const) {
      while (s.hands[idx].length < 6 && s.deck.length > 0) {
        s.hands[idx].push(s.deck.shift()!);
      }
    }
    if (s.deck.length === 0) s.trumpCard = null;
    if (s.hands[0].length === 0 && s.hands[1].length === 0) s.winner = "draw";
    else if (s.hands[0].length === 0) s.winner = 0;
    else if (s.hands[1].length === 0) s.winner = 1;
  };

  const endBout = (took: boolean) => {
    const defender: 0 | 1 = state.attacker === 0 ? 1 : 0;
    if (took) {
      for (const p of state.table) {
        state.hands[defender].push(p.attack);
        if (p.defense) state.hands[defender].push(p.defense);
      }
      state.table = [];
      state.isFirstBout = false;
      refillHands(state);
      state.turn = state.attacker;
    } else {
      state.table = [];
      state.isFirstBout = false;
      refillHands(state);
      state.attacker = defender;
      state.turn = state.attacker;
    }
    params.onSync(state);
    render();
    maybeBotAct();
  };

  const maybeBotAct = () => {
    if (isSpectator || params.mode !== "bot" || state.winner !== null || state.turn !== 1) return;
    schedule(() => {
      if (isSpectator || params.mode !== "bot" || state.winner !== null || state.turn !== 1) return;
      const botHand = sortHand(state.hands[1], state.trumpSuit);

      if (state.attacker === 1) {
        // Bot is attacking
        if (state.table.length === 0) {
          let card = botHand[0];
          const nonTrumps = botHand.filter((c) => c.suit !== state.trumpSuit);
          const pool = nonTrumps.length > 0 ? nonTrumps : botHand;
          if (currentDiff === "easy") {
            card = pool[Math.floor(Math.random() * pool.length)];
          } else if (currentDiff === "medium") {
            card = pool[0];
          } else {
            const paired = pool.find(
              (c) => pool.filter((o) => o.rank === c.rank).length >= 2
            );
            card = paired ?? pool[0];
          }
          if (!card) return;
          state.hands[1] = state.hands[1].filter((c) => c !== card);
          state.table.push({ attack: card, defense: null });
          state.turn = 0;
        } else {
          const ranks = tableRanks(state.table);
          const canThrowMore =
            state.table.length < maxAttackCards(state) &&
            state.hands[0].length > state.table.filter((p) => !p.defense).length;
          const allowTrumpThrow =
            (currentDiff === "sharp" &&
              state.deck.length === 0 &&
              state.hands[0].length <= 3) ||
            (currentDiff === "hard" &&
              state.deck.length === 0 &&
              state.hands[0].length <= 4);
          const extra =
            currentDiff === "easy" && (state.table.length >= 2 || Math.random() < 0.5)
              ? undefined
              : botHand.find(
                  (c) =>
                    ranks.has(c.rank) &&
                    (c.suit !== state.trumpSuit || allowTrumpThrow)
                );
          if (extra && canThrowMore) {
            state.hands[1] = state.hands[1].filter((c) => c !== extra);
            state.table.push({ attack: extra, defense: null });
            state.turn = 0;
          } else {
            endBout(false);
            return;
          }
        }
      } else {
        // Bot is defending
        const openIdx = state.table.findIndex((p) => !p.defense);
        if (openIdx === -1) {
          state.turn = 0;
        } else {
          const attackCard = state.table[openIdx].attack;
          const beaters = botHand.filter((c) =>
            canBeat(attackCard, c, state.trumpSuit)
          );
          const beater =
            currentDiff === "easy" && beaters.length > 1 && Math.random() < 0.4
              ? beaters[beaters.length - 1]
              : beaters[0];
          const saveHighTrump =
            beater &&
            beater.suit === state.trumpSuit &&
            attackCard.suit !== state.trumpSuit &&
            state.table.length === 1 &&
            ((currentDiff === "hard" &&
              ((beater.rank >= 13 && state.deck.length > 6) ||
                (beater.rank >= 12 && state.deck.length > 10))) ||
              (currentDiff === "sharp" &&
                beater.rank >= 13 &&
                state.deck.length > 6 &&
                Math.random() < 0.7));

          if (beater && !saveHighTrump) {
            state.hands[1] = state.hands[1].filter((c) => c !== beater);
            state.table[openIdx].defense = beater;
            const stillOpen = state.table.some((p) => !p.defense);
            state.turn = stillOpen ? 1 : 0;
          } else {
            endBout(true);
            return;
          }
        }
      }

      params.onSync(state);
      render();
      maybeBotAct();
    }, 550);
  };

  const renderCard = (card: Card, clickable: boolean): HTMLButtonElement => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `playing-card face-up ${isRed(card.suit) ? "red" : "black"} ${
      clickable ? "clickable" : ""
    }`;
    btn.disabled = !clickable;
    const rankSpan = document.createElement("span");
    rankSpan.className = "c-rank";
    rankSpan.textContent = RANK_NAMES[card.rank];
    const suitSpan = document.createElement("span");
    suitSpan.className = "c-suit";
    suitSpan.textContent = SUIT_TEXT[card.suit];
    btn.append(rankSpan, suitSpan);
    return btn;
  };

  const render = () => {
    const { tr } = params;
    if (state.winner === "draw") params.statusEl.textContent = tr.draw;
    else if (state.winner !== null) {
      params.statusEl.textContent =
        state.winner === mySeatIdx
          ? tr.youWin
          : params.mode === "bot"
          ? tr.botWins
          : tr.opponentWins;
    } else {
      params.statusEl.textContent =
        state.turn === mySeatIdx
          ? tr.yourTurn
          : params.mode === "bot"
          ? tr.botTurn
          : tr.opponentTurn;
    }

    const wrap = document.createElement("div");
    wrap.className = "durak-board";

    // Opponent hand (face down) + Deck info
    const topBar = document.createElement("div");
    topBar.className = "durak-top";

    const oppHandEl = document.createElement("div");
    oppHandEl.className = "durak-opp-hand";
    for (let i = 0; i < state.hands[oppIdx].length; i++) {
      const back = document.createElement("div");
      back.className = "playing-card face-down mini";
      const inner = document.createElement("span");
      inner.className = "c-back";
      back.appendChild(inner);
      oppHandEl.appendChild(back);
    }

    const deckInfo = document.createElement("div");
    deckInfo.className = "durak-deck-info";
    if (state.trumpCard) {
      const trumpEl = renderCard(state.trumpCard, false);
      trumpEl.classList.add("mini");
      deckInfo.appendChild(trumpEl);
    }
    const deckStats = document.createElement("div");
    deckStats.className = "durak-deck-stats";

    const trumpRow = document.createElement("span");
    trumpRow.append(`${tr.trump}: `);
    const trumpStrong = document.createElement("strong");
    trumpStrong.textContent = SUIT_TEXT[state.trumpSuit];
    if (isRed(state.trumpSuit)) trumpStrong.style.color = "#f87171";
    trumpRow.appendChild(trumpStrong);

    const deckRow = document.createElement("span");
    deckRow.append(`${tr.deckLeft}: `);
    const deckStrong = document.createElement("strong");
    deckStrong.textContent = String(state.deck.length);
    deckRow.appendChild(deckStrong);

    deckStats.append(trumpRow, deckRow);
    deckInfo.appendChild(deckStats);
    topBar.append(oppHandEl, deckInfo);

    // Table area
    const tableEl = document.createElement("div");
    tableEl.className = "durak-table";
    for (const pair of state.table) {
      const pairEl = document.createElement("div");
      pairEl.className = "durak-pair";
      pairEl.appendChild(renderCard(pair.attack, false));
      if (pair.defense) {
        const defEl = renderCard(pair.defense, false);
        defEl.classList.add("def-card");
        pairEl.appendChild(defEl);
      }
      tableEl.appendChild(pairEl);
    }

    // Action buttons
    const actionsEl = document.createElement("div");
    actionsEl.className = "durak-actions";
    const isMyTurn = !isSpectator && state.winner === null && state.turn === mySeatIdx;
    const amAttacker = state.attacker === mySeatIdx;
    const allBeaten = state.table.length > 0 && state.table.every((p) => p.defense !== null);

    if (isMyTurn && amAttacker && allBeaten) {
      const passBtn = document.createElement("button");
      passBtn.type = "button";
      passBtn.className = "wax-btn";
      passBtn.textContent = tr.passTurn;
      passBtn.addEventListener("click", () => endBout(false));
      actionsEl.appendChild(passBtn);
    }
    if (isMyTurn && !amAttacker && state.table.some((p) => !p.defense)) {
      const takeBtn = document.createElement("button");
      takeBtn.type = "button";
      takeBtn.className = "oak-btn";
      takeBtn.textContent = tr.takeCards;
      takeBtn.addEventListener("click", () => endBout(true));
      actionsEl.appendChild(takeBtn);
    }

    // My hand
    const myHandEl = document.createElement("div");
    myHandEl.className = "durak-my-hand";
    const sorted = sortHand(state.hands[mySeatIdx], state.trumpSuit);
    const ranks = tableRanks(state.table);
    const openPairIdx = state.table.findIndex((p) => !p.defense);

    for (const card of sorted) {
      let playable = false;
      if (isMyTurn) {
        if (amAttacker) {
          playable =
            state.table.length === 0 ||
            (state.table.length < maxAttackCards(state) &&
              ranks.has(card.rank) &&
              state.hands[oppIdx].length > state.table.filter((p) => !p.defense).length);
        } else if (openPairIdx !== -1) {
          playable = canBeat(state.table[openPairIdx].attack, card, state.trumpSuit);
        }
      }

      const cardBtn = renderCard(card, playable);
      cardBtn.addEventListener("click", () => {
        if (!playable) return;
        state.hands[mySeatIdx] = state.hands[mySeatIdx].filter((c) => c !== card);
        if (amAttacker) {
          state.table.push({ attack: card, defense: null });
          state.turn = oppIdx;
        } else if (openPairIdx !== -1) {
          state.table[openPairIdx].defense = card;
          const stillOpen = state.table.some((p) => !p.defense);
          state.turn = stillOpen ? mySeatIdx : oppIdx;
        }
        params.onSync(state);
        render();
        maybeBotAct();
      });
      myHandEl.appendChild(cardBtn);
    }

    wrap.append(topBar, tableEl, actionsEl, myHandEl);
    params.container.innerHTML = "";
    params.container.appendChild(wrap);
  };

  render();

  return {
    getState: () => state,
    updateState(next) {
      if (!isValidDurakState(next)) return;
      clearTimer();
      state = {
        ...next,
        isFirstBout: next.isFirstBout ?? false,
      };
      render();
    },
    setDifficulty(diff) {
      currentDiff = diff;
    },
    reset() {
      clearTimer();
      state = createInitialDurak();
      params.onSync(state);
      render();
    },
  };
}
