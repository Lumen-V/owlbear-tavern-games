import "./table.css";
import OBR from "@owlbear-rodeo/sdk";
import { mountBackgammon } from "./games/backgammon";
import { mountCheckers } from "./games/checkers";
import { mountChess } from "./games/chess";
import { mountConnect4 } from "./games/connect4";
import { mountDice } from "./games/dice";
import { mountDurak } from "./games/durak";
import { mountGomoku } from "./games/gomoku";
import { mountGwent } from "./games/gwent";
import { mountNaval } from "./games/naval";
import { mountSolitaire } from "./games/solitaire";
import { Lang, TRANSLATIONS } from "./i18n";
import {
  ActiveMatchInfo,
  BotDifficulty,
  CHANNEL_DIFF,
  CHANNEL_MATCH_CLOSE,
  CHANNEL_MATCH_UPDATE,
  CHANNEL_REQUEST_STATE,
  CHANNEL_SYNC,
  GameId,
  isValidDifficulty,
  isValidGameId,
  isValidMode,
  isValidSeat,
  MODAL_ID,
  OpponentMode,
  SeatRole,
} from "./types";

const gameTitleEl = document.getElementById("game-title") as HTMLHeadingElement;
const statusBanner = document.getElementById("status-banner") as HTMLDivElement;
const liveDiffSelect = document.getElementById("live-diff-select") as HTMLSelectElement;
const newGameBtn = document.getElementById("new-game-btn") as HTMLButtonElement;
const closeBtn = document.getElementById("close-btn") as HTMLButtonElement;
const boardRoot = document.getElementById("board-root") as HTMLElement;

const params = new URLSearchParams(window.location.search);
const rawGame = params.get("game");
const game: GameId = isValidGameId(rawGame) ? rawGame : "chess";
const rawMode = params.get("mode");
const mode: OpponentMode =
  game === "solitaire" ? "bot" : isValidMode(rawMode) ? rawMode : "bot";
const rawDiff = params.get("diff");
let currentDiff: BotDifficulty = isValidDifficulty(rawDiff) ? rawDiff : "hard";
const roomKey = (params.get("room") || "default").slice(0, 128);
const rawSeat = params.get("seat");
const seat: SeatRole = isValidSeat(rawSeat) ? rawSeat : "host";
const rawLang = params.get("lang");
const lang: Lang = rawLang === "en" ? "en" : "ru";

const tr = TRANSLATIONS[lang];
document.documentElement.lang = lang;
newGameBtn.textContent = tr.newGame;
closeBtn.textContent = tr.backToMenu;
if (seat === "spectator") {
  newGameBtn.classList.add("hidden");
}

function updateHeaderTitle(): void {
  const baseName = tr.games[game]?.name ?? tr.appTitle;
  const seatTag = seat === "spectator" ? ` · ${tr.spectatorBadge}` : "";
  const diffTag =
    mode === "bot" && game !== "solitaire"
      ? ` · ${tr.difficulties[currentDiff]}`
      : "";
  gameTitleEl.textContent = `${baseName}${diffTag}${seatTag}`;
}

updateHeaderTitle();

(["easy", "medium", "sharp", "hard"] as BotDifficulty[]).forEach((d) => {
  const opt = document.createElement("option");
  opt.value = d;
  opt.textContent = tr.difficulties[d];
  liveDiffSelect.appendChild(opt);
});
liveDiffSelect.value = currentDiff;
liveDiffSelect.title = tr.changeDiffTitle;

let hostName = "Player";
let myRole: "GM" | "PLAYER" = "PLAYER";
let myConnectionId = "";
let boundGuestId: string | null = null;
let boundHostId: string | null = null;
const knownSpectators = new Set<string>();
const seatedPvpIds = new Set<string>();

const announceMatch = () => {
  if (!OBR.isAvailable || seat !== "host" || game === "solitaire") return;
  const info: ActiveMatchInfo = {
    roomKey,
    game,
    mode,
    difficulty: currentDiff,
    hostName,
    updatedAt: Date.now(),
  };
  void OBR.broadcast.sendMessage(CHANNEL_MATCH_UPDATE, info, {
    destination: "REMOTE",
  });
};

const sendMatchClose = () => {
  if (OBR.isAvailable && seat === "host" && game !== "solitaire") {
    void OBR.broadcast.sendMessage(
      CHANNEL_MATCH_CLOSE,
      { roomKey },
      { destination: "REMOTE" }
    );
  }
};

window.addEventListener("pagehide", sendMatchClose);

closeBtn.addEventListener("click", () => {
  sendMatchClose();
  if (OBR.isAvailable) {
    void OBR.modal.close(MODAL_ID);
  } else {
    window.close();
  }
});

let controller: {
  getState?: () => unknown;
  updateState?: (state: unknown) => void;
  setDifficulty?: (diff: BotDifficulty) => void;
  reset: () => void;
} | null = null;

// Broadcast EVERY move to remote clients so both PvP opponents AND spectators stay in sync!
const sendSync = (state: unknown) => {
  if (!OBR.isAvailable || seat === "spectator") return;
  announceMatch();
  void OBR.broadcast.sendMessage(
    CHANNEL_SYNC,
    { roomKey, game, state },
    { destination: "REMOTE" }
  );
};

if (game === "gwent") {
  const c = mountGwent({ container: boardRoot, statusEl: statusBanner, tr, mode, difficulty: currentDiff, mySeat: seat, onSync: sendSync });
  controller = { getState: c.getState, updateState: (s) => c.updateState(s as Parameters<typeof c.updateState>[0]), setDifficulty: c.setDifficulty, reset: c.reset };
} else if (game === "chess") {
  const c = mountChess({ container: boardRoot, statusEl: statusBanner, tr, mode, difficulty: currentDiff, mySeat: seat, onSync: sendSync });
  controller = { getState: c.getState, updateState: (s) => c.updateState(s as Parameters<typeof c.updateState>[0]), setDifficulty: c.setDifficulty, reset: c.reset };
} else if (game === "checkers") {
  const c = mountCheckers({ container: boardRoot, statusEl: statusBanner, tr, mode, difficulty: currentDiff, mySeat: seat, onSync: sendSync });
  controller = { getState: c.getState, updateState: (s) => c.updateState(s as Parameters<typeof c.updateState>[0]), setDifficulty: c.setDifficulty, reset: c.reset };
} else if (game === "backgammon") {
  const c = mountBackgammon({ container: boardRoot, statusEl: statusBanner, tr, mode, difficulty: currentDiff, mySeat: seat, onSync: sendSync });
  controller = { getState: c.getState, updateState: (s) => c.updateState(s as Parameters<typeof c.updateState>[0]), setDifficulty: c.setDifficulty, reset: c.reset };
} else if (game === "durak") {
  const c = mountDurak({ container: boardRoot, statusEl: statusBanner, tr, mode, difficulty: currentDiff, mySeat: seat, onSync: sendSync });
  controller = { getState: c.getState, updateState: (s) => c.updateState(s as Parameters<typeof c.updateState>[0]), setDifficulty: c.setDifficulty, reset: c.reset };
} else if (game === "solitaire") {
  controller = mountSolitaire({ container: boardRoot, statusEl: statusBanner, tr });
} else if (game === "dice") {
  const c = mountDice({ container: boardRoot, statusEl: statusBanner, tr, mode, difficulty: currentDiff, mySeat: seat, onSync: sendSync });
  controller = { getState: c.getState, updateState: (s) => c.updateState(s as Parameters<typeof c.updateState>[0]), setDifficulty: c.setDifficulty, reset: c.reset };
} else if (game === "naval") {
  const c = mountNaval({ container: boardRoot, statusEl: statusBanner, tr, mode, difficulty: currentDiff, mySeat: seat, onSync: sendSync });
  controller = { getState: c.getState, updateState: (s) => c.updateState(s as Parameters<typeof c.updateState>[0]), setDifficulty: c.setDifficulty, reset: c.reset };
} else if (game === "gomoku") {
  const c = mountGomoku({ container: boardRoot, statusEl: statusBanner, tr, mode, difficulty: currentDiff, mySeat: seat, onSync: sendSync });
  controller = { getState: c.getState, updateState: (s) => c.updateState(s as Parameters<typeof c.updateState>[0]), setDifficulty: c.setDifficulty, reset: c.reset };
} else if (game === "connect4") {
  const c = mountConnect4({ container: boardRoot, statusEl: statusBanner, tr, mode, difficulty: currentDiff, mySeat: seat, onSync: sendSync });
  controller = { getState: c.getState, updateState: (s) => c.updateState(s as Parameters<typeof c.updateState>[0]), setDifficulty: c.setDifficulty, reset: c.reset };
}

newGameBtn.addEventListener("click", () => {
  controller?.reset();
});

liveDiffSelect.addEventListener("change", () => {
  if (OBR.isAvailable && myRole !== "GM") return;
  const nextDiff = liveDiffSelect.value;
  if (!isValidDifficulty(nextDiff)) return;
  currentDiff = nextDiff;
  controller?.setDifficulty?.(nextDiff);
  updateHeaderTitle();
  announceMatch();
  if (OBR.isAvailable) {
    void OBR.broadcast.sendMessage(
      CHANNEL_DIFF,
      { roomKey, difficulty: nextDiff },
      { destination: "REMOTE" }
    );
  }
});

if (OBR.isAvailable) {
  OBR.onReady(async () => {
    const [role, name, connId] = await Promise.all([
      OBR.player.getRole(),
      OBR.player.getName(),
      OBR.player.getConnectionId(),
    ]);
    myRole = role;
    hostName = name;
    myConnectionId = connId;

    // Show live difficulty switcher exclusively to the GM during bot matches
    if (role === "GM" && mode === "bot" && game !== "solitaire") {
      liveDiffSelect.classList.remove("hidden");
    }

    announceMatch();

    if (seat === "host" && mode === "pvp" && controller?.getState) {
      sendSync(controller.getState());
    } else if ((seat === "guest" || seat === "spectator") && game !== "solitaire") {
      void OBR.broadcast.sendMessage(
        CHANNEL_REQUEST_STATE,
        { roomKey, game, seat },
        { destination: "REMOTE" }
      );
    }

    OBR.broadcast.onMessage(CHANNEL_REQUEST_STATE, (event) => {
      void (async () => {
        const msg = event.data as { roomKey?: unknown; game?: unknown; seat?: unknown };
        if (msg?.roomKey !== roomKey || msg?.game !== game) return;
        const players = await OBR.party.getPlayers();
        const sender = players.find((p) => p.connectionId === event.connectionId);
        if (!sender) return;

        if (msg.seat === "spectator") {
          knownSpectators.add(event.connectionId);
        } else if (seat === "host" && mode === "pvp" && msg.seat === "guest") {
          if (boundGuestId && !players.some((p) => p.connectionId === boundGuestId)) {
            boundGuestId = null;
          }
          if (!boundGuestId || boundGuestId === event.connectionId) {
            boundGuestId = event.connectionId;
            knownSpectators.delete(event.connectionId);
          }
        }

        if (seat === "host" && controller?.getState) {
          sendSync(controller.getState());
        }
      })();
    });

    OBR.broadcast.onMessage(CHANNEL_SYNC, (event) => {
      void (async () => {
        const msg = event.data as { roomKey?: unknown; game?: unknown; state?: unknown };
        if (msg?.roomKey !== roomKey || msg?.game !== game || !controller?.updateState) return;
        const players = await OBR.party.getPlayers();
        const sender = players.find((p) => p.connectionId === event.connectionId);
        if (!sender) return;

        if (seat === "host") {
          if (mode !== "pvp" || knownSpectators.has(event.connectionId)) return;
          if (boundGuestId && !players.some((p) => p.connectionId === boundGuestId)) {
            boundGuestId = null;
          }
          if (boundGuestId && boundGuestId !== event.connectionId) return;
          boundGuestId = event.connectionId;
        } else if (seat === "guest") {
          if (knownSpectators.has(event.connectionId)) return;
          if (boundHostId && !players.some((p) => p.connectionId === boundHostId)) {
            boundHostId = null;
          }
          if (boundHostId && boundHostId !== event.connectionId) return;
          boundHostId = event.connectionId;
        } else {
          if (knownSpectators.has(event.connectionId)) return;
          for (const id of Array.from(seatedPvpIds)) {
            if (!players.some((p) => p.connectionId === id)) seatedPvpIds.delete(id);
          }
          if (mode === "bot") {
            if (seatedPvpIds.size > 0 && !seatedPvpIds.has(event.connectionId)) return;
            seatedPvpIds.add(event.connectionId);
          } else {
            if (seatedPvpIds.size >= 2 && !seatedPvpIds.has(event.connectionId)) return;
            seatedPvpIds.add(event.connectionId);
          }
        }

        controller.updateState(msg.state);
      })();
    });

    OBR.broadcast.onMessage(CHANNEL_DIFF, (event) => {
      void (async () => {
        const msg = event.data as { roomKey?: unknown; difficulty?: unknown };
        if (msg?.roomKey !== roomKey || !isValidDifficulty(msg?.difficulty)) return;

        if (event.connectionId === myConnectionId) {
          if (myRole !== "GM") return;
        } else {
          const players = await OBR.party.getPlayers();
          const sender = players.find((p) => p.connectionId === event.connectionId);
          if (!sender || sender.role !== "GM") return;
        }

        currentDiff = msg.difficulty;
        liveDiffSelect.value = msg.difficulty;
        controller?.setDifficulty?.(msg.difficulty);
        updateHeaderTitle();
        announceMatch();
      })();
    });
  });
}
