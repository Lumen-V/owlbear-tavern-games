import "./table.css";
import OBR from "@owlbear-rodeo/sdk";
import { mountBackgammon } from "./games/backgammon";
import { mountCheckers } from "./games/checkers";
import { mountChess } from "./games/chess";
import { mountConnect4 } from "./games/connect4";
import { mountDice } from "./games/dice";
import { mountDurak } from "./games/durak";
import { mountGomoku } from "./games/gomoku";
import { mountNaval } from "./games/naval";
import { mountSolitaire } from "./games/solitaire";
import { Lang, TRANSLATIONS } from "./i18n";
import {
  BotDifficulty,
  CHANNEL_SYNC,
  GameId,
  MODAL_ID,
  OpponentMode,
} from "./types";

const gameTitleEl = document.getElementById("game-title") as HTMLHeadingElement;
const statusBanner = document.getElementById("status-banner") as HTMLDivElement;
const newGameBtn = document.getElementById("new-game-btn") as HTMLButtonElement;
const closeBtn = document.getElementById("close-btn") as HTMLButtonElement;
const boardRoot = document.getElementById("board-root") as HTMLElement;

const params = new URLSearchParams(window.location.search);
const game = (params.get("game") as GameId) || "chess";
const mode = (params.get("mode") as OpponentMode) || "bot";
const difficulty = (params.get("diff") as BotDifficulty) || "hard";
const roomKey = params.get("room") || "default";
const seat = (params.get("seat") as "host" | "guest") || "host";
const lang = (params.get("lang") as Lang) || "ru";

const tr = TRANSLATIONS[lang];
document.documentElement.lang = lang;
const diffSuffix = mode === "bot" && game !== "solitaire" ? ` · ${tr.difficulties[difficulty]}` : "";
gameTitleEl.textContent = (tr.games[game]?.name ?? tr.appTitle) + diffSuffix;
newGameBtn.textContent = tr.newGame;
closeBtn.textContent = tr.backToMenu;

closeBtn.addEventListener("click", () => {
  if (OBR.isAvailable) {
    void OBR.modal.close(MODAL_ID);
  } else {
    window.close();
  }
});

let controller: {
  updateState?: (state: unknown) => void;
  reset: () => void;
} | null = null;

const sendSync = (state: unknown) => {
  if (mode !== "pvp" || !OBR.isAvailable) return;
  void OBR.broadcast.sendMessage(
    CHANNEL_SYNC,
    { roomKey, game, state },
    { destination: "REMOTE" }
  );
};

if (game === "chess") {
  const c = mountChess({ container: boardRoot, statusEl: statusBanner, tr, mode, difficulty, mySeat: seat, onSync: sendSync });
  controller = { updateState: (s) => c.updateState(s as Parameters<typeof c.updateState>[0]), reset: c.reset };
} else if (game === "checkers") {
  const c = mountCheckers({ container: boardRoot, statusEl: statusBanner, tr, mode, difficulty, mySeat: seat, onSync: sendSync });
  controller = { updateState: (s) => c.updateState(s as Parameters<typeof c.updateState>[0]), reset: c.reset };
} else if (game === "backgammon") {
  const c = mountBackgammon({ container: boardRoot, statusEl: statusBanner, tr, mode, difficulty, mySeat: seat, onSync: sendSync });
  controller = { updateState: (s) => c.updateState(s as Parameters<typeof c.updateState>[0]), reset: c.reset };
} else if (game === "durak") {
  const c = mountDurak({ container: boardRoot, statusEl: statusBanner, tr, mode, difficulty, mySeat: seat, onSync: sendSync });
  controller = { updateState: (s) => c.updateState(s as Parameters<typeof c.updateState>[0]), reset: c.reset };
} else if (game === "solitaire") {
  controller = mountSolitaire({ container: boardRoot, statusEl: statusBanner, tr });
} else if (game === "dice") {
  const c = mountDice({ container: boardRoot, statusEl: statusBanner, tr, mode, difficulty, mySeat: seat, onSync: sendSync });
  controller = { updateState: (s) => c.updateState(s as Parameters<typeof c.updateState>[0]), reset: c.reset };
} else if (game === "naval") {
  const c = mountNaval({ container: boardRoot, statusEl: statusBanner, tr, mode, difficulty, mySeat: seat, onSync: sendSync });
  controller = { updateState: (s) => c.updateState(s as Parameters<typeof c.updateState>[0]), reset: c.reset };
} else if (game === "gomoku") {
  const c = mountGomoku({ container: boardRoot, statusEl: statusBanner, tr, mode, difficulty, mySeat: seat, onSync: sendSync });
  controller = { updateState: (s) => c.updateState(s as Parameters<typeof c.updateState>[0]), reset: c.reset };
} else if (game === "connect4") {
  const c = mountConnect4({ container: boardRoot, statusEl: statusBanner, tr, mode, difficulty, mySeat: seat, onSync: sendSync });
  controller = { updateState: (s) => c.updateState(s as Parameters<typeof c.updateState>[0]), reset: c.reset };
}

newGameBtn.addEventListener("click", () => {
  controller?.reset();
});

if (OBR.isAvailable && mode === "pvp") {
  OBR.onReady(() => {
    OBR.broadcast.onMessage(CHANNEL_SYNC, (event) => {
      const msg = event.data as { roomKey: string; game: GameId; state: unknown };
      if (msg?.roomKey === roomKey && msg?.game === game && controller?.updateState) {
        controller.updateState(msg.state);
      }
    });
  });
}
