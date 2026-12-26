import { Translations } from "../i18n";

type Suit = "♠" | "♥" | "♦" | "♣";
interface Card {
  suit: Suit;
  rank: number; // 1..13
  faceUp: boolean;
}

export interface SolitaireState {
  stock: Card[];
  waste: Card[];
  foundations: Card[][];
  tableau: Card[][];
  won: boolean;
}

const SUITS: Suit[] = ["♠", "♥", "♦", "♣"];
const SUIT_TEXT: Record<Suit, string> = {
  "♠": "\u2660\uFE0E",
  "♥": "\u2665\uFE0E",
  "♦": "\u2666\uFE0E",
  "♣": "\u2663\uFE0E",
};
const RANK_LABELS = ["", "A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];

function isRed(suit: Suit): boolean {
  return suit === "♥" || suit === "♦";
}

function createInitialSolitaire(): SolitaireState {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (let rank = 1; rank <= 13; rank++) {
      deck.push({ suit, rank, faceUp: false });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }

  const tableau: Card[][] = [];
  let idx = 0;
  for (let col = 0; col < 7; col++) {
    const pile: Card[] = [];
    for (let row = 0; row <= col; row++) {
      const card = { ...deck[idx++], faceUp: row === col };
      pile.push(card);
    }
    tableau.push(pile);
  }

  return {
    stock: deck.slice(idx),
    waste: [],
    foundations: [[], [], [], []],
    tableau,
    won: false,
  };
}

export function mountSolitaire(params: {
  container: HTMLElement;
  statusEl: HTMLElement;
  tr: Translations;
}): { reset: () => void } {
  let state = createInitialSolitaire();
  let selected:
    | { source: "waste" }
    | { source: "tableau"; col: number; index: number }
    | null = null;

  const checkWin = () => {
    state.won = state.foundations.every((f) => f.length === 13);
  };

  const tryMoveToFoundation = (card: Card): number => {
    for (let f = 0; f < 4; f++) {
      const pile = state.foundations[f];
      if (pile.length === 0 && card.rank === 1) return f;
      if (
        pile.length > 0 &&
        pile[pile.length - 1].suit === card.suit &&
        pile[pile.length - 1].rank === card.rank - 1
      ) {
        return f;
      }
    }
    return -1;
  };

  const canPlaceOnTableau = (card: Card, targetCol: number): boolean => {
    const pile = state.tableau[targetCol];
    if (pile.length === 0) return card.rank === 13;
    const top = pile[pile.length - 1];
    return top.faceUp && isRed(top.suit) !== isRed(card.suit) && top.rank === card.rank + 1;
  };

  const renderCardEl = (card: Card, isSelected: boolean): HTMLDivElement => {
    const el = document.createElement("div");
    el.className = `playing-card ${card.faceUp ? "face-up" : "face-down"} ${
      isRed(card.suit) ? "red" : "black"
    } ${isSelected ? "selected" : ""}`;
    if (card.faceUp) {
      const rankSpan = document.createElement("span");
      rankSpan.className = "c-rank";
      rankSpan.textContent = RANK_LABELS[card.rank];
      const suitSpan = document.createElement("span");
      suitSpan.className = "c-suit";
      suitSpan.textContent = SUIT_TEXT[card.suit];
      el.append(rankSpan, suitSpan);
    } else {
      const back = document.createElement("span");
      back.className = "c-back";
      el.appendChild(back);
    }
    return el;
  };

  const render = () => {
    checkWin();
    params.statusEl.textContent = state.won ? params.tr.youWin : params.tr.games.solitaire.name;

    const board = document.createElement("div");
    board.className = "solitaire-board";

    const topRow = document.createElement("div");
    topRow.className = "sol-top";

    // Stock & Waste
    const stockWaste = document.createElement("div");
    stockWaste.className = "sol-stock-waste";

    const stockBtn = document.createElement("button");
    stockBtn.type = "button";
    stockBtn.className = "sol-slot";
    stockBtn.disabled = state.won;
    stockBtn.textContent = state.stock.length > 0 ? `${state.stock.length}` : "\u21BA\uFE0E";
    stockBtn.addEventListener("click", () => {
      if (state.won) return;
      selected = null;
      if (state.stock.length > 0) {
        const c = state.stock.pop()!;
        c.faceUp = true;
        state.waste.push(c);
      } else {
        state.stock = state.waste.reverse().map((c) => ({ ...c, faceUp: false }));
        state.waste = [];
      }
      render();
    });

    const wasteSlot = document.createElement("div");
    wasteSlot.className = "sol-slot";
    if (state.waste.length > 0) {
      const top = state.waste[state.waste.length - 1];
      const cardEl = renderCardEl(top, selected?.source === "waste");
      cardEl.addEventListener("click", () => {
        if (state.won) return;
        if (selected?.source === "waste") {
          const fIdx = tryMoveToFoundation(top);
          if (fIdx !== -1) {
            state.waste.pop();
            state.foundations[fIdx].push(top);
            selected = null;
            render();
            return;
          }
          selected = null;
        } else {
          selected = { source: "waste" };
        }
        render();
      });
      wasteSlot.appendChild(cardEl);
    }

    stockWaste.append(stockBtn, wasteSlot);

    // Foundations
    const foundationsWrap = document.createElement("div");
    foundationsWrap.className = "sol-foundations";
    state.foundations.forEach((pile, fIdx) => {
      const slot = document.createElement("div");
      slot.className = "sol-slot foundation";
      if (pile.length > 0) {
        slot.appendChild(renderCardEl(pile[pile.length - 1], false));
      } else {
        slot.textContent = "A";
      }
      slot.addEventListener("click", () => {
        if (state.won || !selected) return;
        let moving: Card | undefined;
        if (selected.source === "waste") {
          moving = state.waste[state.waste.length - 1];
        } else {
          const col = state.tableau[selected.col];
          if (selected.index === col.length - 1) moving = col[col.length - 1];
        }
        if (!moving) return;
        const canPlace =
          (pile.length === 0 && moving.rank === 1) ||
          (pile.length > 0 &&
            pile[pile.length - 1].suit === moving.suit &&
            pile[pile.length - 1].rank === moving.rank - 1);
        if (canPlace) {
          if (selected.source === "waste") state.waste.pop();
          else {
            const col = state.tableau[selected.col];
            col.pop();
            if (col.length > 0) col[col.length - 1].faceUp = true;
          }
          state.foundations[fIdx].push(moving);
          selected = null;
          render();
        }
      });
      foundationsWrap.appendChild(slot);
    });

    topRow.append(stockWaste, foundationsWrap);

    // Tableau
    const tabRow = document.createElement("div");
    tabRow.className = "sol-tableau";
    state.tableau.forEach((col, colIdx) => {
      const colEl = document.createElement("div");
      colEl.className = "sol-col";
      colEl.style.minHeight = `${Math.max(300, Math.max(0, col.length - 1) * 20 + 100)}px`;

      if (col.length === 0) {
        const empty = document.createElement("div");
        empty.className = "sol-slot";
        empty.textContent = "K";
        empty.addEventListener("click", () => {
          if (state.won || !selected) return;
          if (selected.source === "waste") {
            const card = state.waste[state.waste.length - 1];
            if (card && canPlaceOnTableau(card, colIdx)) {
              state.waste.pop();
              state.tableau[colIdx].push(card);
              selected = null;
              render();
            }
          } else {
            const srcCol = state.tableau[selected.col];
            const card = srcCol[selected.index];
            if (card && canPlaceOnTableau(card, colIdx)) {
              const moved = srcCol.splice(selected.index);
              if (srcCol.length > 0) srcCol[srcCol.length - 1].faceUp = true;
              state.tableau[colIdx].push(...moved);
              selected = null;
              render();
            }
          }
        });
        colEl.appendChild(empty);
      } else {
        col.forEach((card, cardIdx) => {
          const isSel =
            selected?.source === "tableau" &&
            selected.col === colIdx &&
            cardIdx >= selected.index;
          const cardEl = renderCardEl(card, isSel);
          cardEl.style.top = `${cardIdx * 20}px`;
          cardEl.addEventListener("click", () => {
            if (state.won || !card.faceUp) return;
            if (!selected) {
              selected = { source: "tableau", col: colIdx, index: cardIdx };
              render();
              return;
            }
            if (
              selected.source === "tableau" &&
              selected.col === colIdx &&
              selected.index === cardIdx
            ) {
              // Double-click/second-click on top card -> auto-foundation
              if (cardIdx === col.length - 1) {
                const fIdx = tryMoveToFoundation(card);
                if (fIdx !== -1) {
                  col.pop();
                  if (col.length > 0) col[col.length - 1].faceUp = true;
                  state.foundations[fIdx].push(card);
                }
              }
              selected = null;
              render();
              return;
            }

            // Attempt move onto this column
            if (selected.source === "waste") {
              const moving = state.waste[state.waste.length - 1];
              if (moving && canPlaceOnTableau(moving, colIdx)) {
                state.waste.pop();
                state.tableau[colIdx].push(moving);
                selected = null;
                render();
                return;
              }
            } else if (selected.col !== colIdx) {
              const srcCol = state.tableau[selected.col];
              const moving = srcCol[selected.index];
              if (moving && canPlaceOnTableau(moving, colIdx)) {
                const moved = srcCol.splice(selected.index);
                if (srcCol.length > 0) srcCol[srcCol.length - 1].faceUp = true;
                state.tableau[colIdx].push(...moved);
                selected = null;
                render();
                return;
              }
            }

            selected = { source: "tableau", col: colIdx, index: cardIdx };
            render();
          });
          colEl.appendChild(cardEl);
        });
      }
      tabRow.appendChild(colEl);
    });

    board.append(topRow, tabRow);
    params.container.innerHTML = "";
    params.container.appendChild(board);
  };

  render();

  return {
    reset() {
      selected = null;
      state = createInitialSolitaire();
      render();
    },
  };
}
