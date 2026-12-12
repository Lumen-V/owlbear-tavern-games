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
}

const SUITS: Suit[] = ["♠", "♥", "♦", "♣"];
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
  };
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
  updateState: (state: DurakState) => void;
  setDifficulty: (diff: BotDifficulty) => void;
  reset: () => void;
} {
  let state = createInitialDurak();
  let currentDiff: BotDifficulty = params.difficulty;
  const isSpectator = params.mySeat === "spectator";
  const mySeatIdx: 0 | 1 = params.mode === "bot" ? 0 : params.mySeat === "guest" ? 1 : 0;
  const oppIdx: 0 | 1 = mySeatIdx === 0 ? 1 : 0;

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
      refillHands(state);
      state.turn = state.attacker;
    } else {
      state.table = [];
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
    window.setTimeout(() => {
      if (state.winner !== null || state.turn !== 1) return;
      const botHand = sortHand(state.hands[1], state.trumpSuit);

      if (state.attacker === 1) {
        // Bot is attacking
        if (state.table.length === 0) {
          let card = botHand[0];
          if (currentDiff === "hard" || currentDiff === "sharp") {
            const nonTrumps = botHand.filter((c) => c.suit !== state.trumpSuit);
            const pool = nonTrumps.length > 0 ? nonTrumps : botHand;
            const paired = pool.find(
              (c) => pool.filter((o) => o.rank === c.rank).length >= 2
            );
            card = paired ?? pool[0];
          } else {
            const nonTrumps = botHand.filter((c) => c.suit !== state.trumpSuit);
            card = nonTrumps[0] ?? botHand[0];
          }
          if (!card) return;
          state.hands[1] = state.hands[1].filter((c) => c !== card);
          state.table.push({ attack: card, defense: null });
          state.turn = 0;
        } else {
          const ranks = tableRanks(state.table);
          const allowTrumpThrow =
            (currentDiff === "hard" || currentDiff === "sharp") &&
            state.deck.length === 0 &&
            state.hands[0].length <= 3;
          const extra = botHand.find(
            (c) =>
              ranks.has(c.rank) &&
              (c.suit !== state.trumpSuit || allowTrumpThrow)
          );
          if (
            extra &&
            state.hands[0].length >
              state.table.filter((p) => !p.defense).length
          ) {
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
          const beater = beaters[0];
          // Hard bot strategically takes early if forced to burn an Ace/King trump
          const saveHighTrump =
            (currentDiff === "hard" || (currentDiff === "sharp" && Math.random() < 0.7)) &&
            state.deck.length > 6 &&
            beater &&
            beater.suit === state.trumpSuit &&
            beater.rank >= 13 &&
            attackCard.suit !== state.trumpSuit &&
            state.table.length === 1;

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
    btn.innerHTML = `<span class="c-rank">${RANK_NAMES[card.rank]}</span><span class="c-suit">${card.suit}</span>`;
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
      back.innerHTML = `<span class="c-back">⚜</span>`;
      oppHandEl.appendChild(back);
    }

    const deckInfo = document.createElement("div");
    deckInfo.className = "durak-deck-info";
    deckInfo.innerHTML = `<span>${tr.trump}: <strong>${state.trumpSuit}</strong></span><span>${tr.deckLeft}: <strong>${state.deck.length}</strong></span>`;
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
            (ranks.has(card.rank) &&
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
    updateState(next) {
      state = next;
      render();
    },
    setDifficulty(diff) {
      currentDiff = diff;
    },
    reset() {
      state = createInitialDurak();
      params.onSync(state);
      render();
    },
  };
}
