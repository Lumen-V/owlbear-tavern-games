import "./style.css";
import OBR, { Item } from "@owlbear-rodeo/sdk";
import {
  getInitialLang,
  getOpponentLabel,
  Lang,
  saveLang,
  TRANSLATIONS,
} from "./i18n";
import {
  ActiveMatchInfo,
  BotDifficulty,
  CHANNEL_INVITE,
  CHANNEL_MATCH_CLOSE,
  CHANNEL_MATCH_UPDATE,
  EXTENSION_ID,
  GameId,
  isValidDifficulty,
  isValidGameId,
  isValidMode,
  MODAL_ID,
  ObjectTriggerConfig,
  OpponentMode,
  SeatRole,
  TRIGGER_META_KEY,
} from "./types";

const appTitleEl = document.getElementById("app-title") as HTMLDivElement;
const appSubtitleEl = document.getElementById("app-subtitle") as HTMLDivElement;
const langBtn = document.getElementById("lang-btn") as HTMLButtonElement;
const modeSwitch = document.getElementById("mode-switch") as HTMLDivElement;
const diffRow = document.getElementById("diff-row") as HTMLDivElement;
const diffLabel = document.getElementById("diff-label") as HTMLSpanElement;
const diffPills = document.getElementById("diff-pills") as HTMLDivElement;
const gamesGrid = document.getElementById("games-grid") as HTMLDivElement;
const playBtn = document.getElementById("play-btn") as HTMLButtonElement;
const inviteBtn = document.getElementById("invite-btn") as HTMLButtonElement;
const inviteBanner = document.getElementById("invite-banner") as HTMLElement;
const inviteText = document.getElementById("invite-text") as HTMLDivElement;
const inviteAcceptBtn = document.getElementById("invite-accept-btn") as HTMLButtonElement;
const inviteDeclineBtn = document.getElementById("invite-decline-btn") as HTMLButtonElement;
const matchesTitle = document.getElementById("matches-title") as HTMLSpanElement;
const matchesList = document.getElementById("matches-list") as HTMLDivElement;
const triggerTitle = document.getElementById("trigger-title") as HTMLSpanElement;
const triggerAutoCheckbox = document.getElementById("trigger-auto") as HTMLInputElement;
const triggerAutoText = document.getElementById("trigger-auto-text") as HTMLSpanElement;
const triggerStatus = document.getElementById("trigger-status") as HTMLDivElement;
const bindBtn = document.getElementById("bind-btn") as HTMLButtonElement;
const unbindBtn = document.getElementById("unbind-btn") as HTMLButtonElement;

let currentLang: Lang = getInitialLang();
let selectedGame: GameId = "chess";
let selectedMode: OpponentMode = "bot";
let selectedDiff: BotDifficulty = "hard";
let currentSelectedItem: Item | null = null;
let lastSelectionId: string | null = null;
let pendingInvite: { game: GameId; roomKey: string; hostName: string } | null = null;
const MATCH_TTL_MS = 5 * 60 * 1000;
const activeMatches = new Map<string, ActiveMatchInfo>();

function t() {
  return TRANSLATIONS[currentLang];
}

function getTriggerConfig(item: Item): ObjectTriggerConfig | null {
  const raw = item.metadata?.[TRIGGER_META_KEY];
  if (raw && typeof raw === "object" && "game" in raw && "mode" in raw) {
    const candidate = raw as { game: unknown; mode: unknown; difficulty?: unknown };
    if (isValidGameId(candidate.game) && isValidMode(candidate.mode)) {
      return {
        game: candidate.game,
        mode: candidate.mode,
        difficulty: isValidDifficulty(candidate.difficulty) ? candidate.difficulty : undefined,
      };
    }
  }
  return null;
}

function renderInviteBanner(): void {
  const tr = t();
  if (!pendingInvite) {
    inviteBanner.classList.add("hidden");
    return;
  }
  const gameName = tr.games[pendingInvite.game]?.name ?? pendingInvite.game;
  inviteText.textContent = tr.invitePrompt(pendingInvite.hostName, gameName);
  inviteAcceptBtn.textContent = tr.acceptBtn;
  inviteDeclineBtn.textContent = tr.declineBtn;
  inviteBanner.classList.remove("hidden");
}

function pruneStaleMatches(): boolean {
  const now = Date.now();
  let removed = false;
  for (const [k, m] of activeMatches.entries()) {
    if (now - m.updatedAt > MATCH_TTL_MS) {
      activeMatches.delete(k);
      removed = true;
    }
  }
  return removed;
}

function applyLanguage(): void {
  const tr = t();
  document.documentElement.lang = currentLang;
  appTitleEl.textContent = tr.appTitle;
  appSubtitleEl.textContent = tr.subtitle;
  langBtn.textContent = currentLang === "ru" ? "EN" : "RU";
  playBtn.textContent = tr.playBtn;
  inviteBtn.textContent = tr.inviteBtn;
  matchesTitle.textContent = tr.activeMatchesTitle;
  triggerTitle.textContent = tr.triggerSectionTitle;
  triggerAutoText.textContent = tr.triggerClickAuto;
  bindBtn.textContent = tr.triggerBindBtn;
  unbindBtn.textContent = tr.triggerUnbindBtn;

  modeSwitch.querySelectorAll<HTMLButtonElement>(".mode-btn").forEach((btn) => {
    const m = btn.dataset.mode as OpponentMode;
    btn.textContent = m === "bot" ? tr.modeBot : tr.modePvp;
  });

  diffLabel.textContent = tr.difficultyLabel;
  diffPills.querySelectorAll<HTMLButtonElement>(".diff-btn").forEach((btn) => {
    const d = btn.dataset.diff as BotDifficulty;
    btn.textContent = tr.difficulties[d];
  });

  (Object.keys(tr.games) as GameId[]).forEach((g) => {
    const nameEl = document.querySelector(`[data-game-name="${g}"]`);
    const descEl = document.querySelector(`[data-game-desc="${g}"]`);
    if (nameEl) nameEl.textContent = tr.games[g].name;
    if (descEl) descEl.textContent = tr.games[g].desc;
  });

  updateTriggerStatus();
  renderInviteBanner();
  renderActiveMatches();
}

function renderActiveMatches(): void {
  const tr = t();
  matchesList.innerHTML = "";
  pruneStaleMatches();

  if (activeMatches.size === 0) {
    const empty = document.createElement("div");
    empty.className = "trigger-status";
    empty.textContent = tr.noActiveMatches;
    matchesList.appendChild(empty);
    return;
  }

  for (const match of activeMatches.values()) {
    const row = document.createElement("div");
    row.className = "match-row";

    const info = document.createElement("span");
    info.className = "match-info";
    const gameName = tr.games[match.game]?.name ?? match.game;
    const diffLabel =
      match.mode === "bot" ? ` (${tr.difficulties[match.difficulty]})` : " (PvP)";
    info.textContent = `${match.hostName}: ${gameName}${diffLabel}`;

    const actions = document.createElement("div");
    actions.className = "match-actions";

    if (match.mode === "pvp") {
      const joinBtn = document.createElement("button");
      joinBtn.type = "button";
      joinBtn.className = "wax-btn match-btn";
      joinBtn.textContent = tr.joinBtn;
      joinBtn.addEventListener("click", () => {
        openGameModal(
          match.game,
          match.mode,
          match.roomKey,
          "guest",
          match.difficulty
        );
      });
      actions.appendChild(joinBtn);
    }

    const watchBtn = document.createElement("button");
    watchBtn.type = "button";
    watchBtn.className = "oak-btn match-btn";
    watchBtn.textContent = tr.watchBtn;
    watchBtn.addEventListener("click", () => {
      openGameModal(
        match.game,
        match.mode,
        match.roomKey,
        "spectator",
        match.difficulty
      );
    });

    actions.appendChild(watchBtn);
    row.append(info, actions);
    matchesList.appendChild(row);
  }
}

function updateTriggerStatus(): void {
  const tr = t();
  if (!currentSelectedItem) {
    triggerStatus.textContent = tr.triggerNoneSelected;
    bindBtn.disabled = true;
    unbindBtn.classList.add("hidden");
    return;
  }

  bindBtn.disabled = false;
  const itemName = currentSelectedItem.name || "Token";
  const cfg = getTriggerConfig(currentSelectedItem);
  if (cfg) {
    const gameName = tr.games[cfg.game]?.name ?? cfg.game;
    const modeLabel = getOpponentLabel(tr, cfg.mode);
    triggerStatus.textContent = `${tr.triggerSelected(itemName)} — ${tr.triggerBoundTo(
      gameName,
      modeLabel
    )}`;
    unbindBtn.classList.remove("hidden");
  } else {
    triggerStatus.textContent = tr.triggerSelected(itemName);
    unbindBtn.classList.add("hidden");
  }
}

function openGameModal(
  game: GameId,
  mode: OpponentMode,
  roomKey: string,
  seat: SeatRole = "host",
  difficulty: BotDifficulty = selectedDiff
): void {
  const tableUrl = new URL("table.html", window.location.href);
  tableUrl.searchParams.set("game", game);
  tableUrl.searchParams.set("mode", mode);
  tableUrl.searchParams.set("diff", difficulty);
  tableUrl.searchParams.set("room", roomKey);
  tableUrl.searchParams.set("seat", seat);
  tableUrl.searchParams.set("lang", currentLang);

  void OBR.modal.open({
    id: MODAL_ID,
    url: tableUrl.toString(),
    width: 840,
    height: 660,
  });
}

async function refreshSelection(selection?: string[], skipAuto = false): Promise<void> {
  if (!selection || selection.length === 0) {
    currentSelectedItem = null;
    lastSelectionId = null;
    updateTriggerStatus();
    return;
  }

  const nextId = selection[0];
  const selectionChanged = nextId !== lastSelectionId;
  lastSelectionId = nextId;

  const items = await OBR.scene.items.getItems((item) => item.id === nextId);
  currentSelectedItem = items[0] ?? null;
  updateTriggerStatus();

  if (!skipAuto && selectionChanged && currentSelectedItem && triggerAutoCheckbox.checked) {
    const cfg = getTriggerConfig(currentSelectedItem);
    if (cfg) {
      openGameModal(
        cfg.game,
        cfg.mode,
        `obj-${currentSelectedItem.id}`,
        "host",
        cfg.difficulty ?? selectedDiff
      );
    }
  }
}

async function bindSelectedGame(): Promise<void> {
  if (!currentSelectedItem) return;
  const targetId = currentSelectedItem.id;
  const cfg: ObjectTriggerConfig = {
    game: selectedGame,
    mode: selectedGame === "solitaire" ? "bot" : selectedMode,
    difficulty: selectedDiff,
  };
  await OBR.scene.items.updateItems([targetId], (draft) => {
    for (const item of draft) {
      item.metadata[TRIGGER_META_KEY] = cfg;
    }
  });
  await refreshSelection([targetId], true);
}

async function unbindSelectedGame(): Promise<void> {
  if (!currentSelectedItem) return;
  const targetId = currentSelectedItem.id;
  await OBR.scene.items.updateItems([targetId], (draft) => {
    for (const item of draft) {
      delete item.metadata[TRIGGER_META_KEY];
    }
  });
  await refreshSelection([targetId], true);
}

async function registerContextMenus(): Promise<void> {
  const iconUrl = new URL("icon.svg", window.location.href).href;
  await OBR.contextMenu.create({
    id: `${EXTENSION_ID}/play-bound`,
    icons: [
      {
        icon: iconUrl,
        label: t().contextPlay,
        filter: {
          min: 1,
          max: 1,
          every: [{ key: ["metadata", TRIGGER_META_KEY], operator: "!=", value: undefined }],
        },
      },
    ],
    onClick(context) {
      const item = context.items[0];
      if (!item) return;
      const cfg = getTriggerConfig(item);
      if (cfg) {
        openGameModal(
          cfg.game,
          cfg.mode,
          `obj-${item.id}`,
          "host",
          cfg.difficulty ?? selectedDiff
        );
      }
    },
  });

  await OBR.contextMenu.create({
    id: `${EXTENSION_ID}/bind-game`,
    icons: [
      {
        icon: iconUrl,
        label: t().contextBind,
        filter: {
          min: 1,
          max: 1,
          roles: ["GM"],
        },
      },
    ],
    onClick(context) {
      const item = context.items[0];
      if (item) {
        currentSelectedItem = item;
        updateTriggerStatus();
      }
      void OBR.action.open();
    },
  });
}

function setupDomEvents(): void {
  langBtn.addEventListener("click", () => {
    currentLang = currentLang === "ru" ? "en" : "ru";
    saveLang(currentLang);
    applyLanguage();
    if (OBR.isReady) {
      void registerContextMenus();
    }
  });

  modeSwitch.addEventListener("click", (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>(".mode-btn");
    if (!btn?.dataset.mode) return;
    selectedMode = btn.dataset.mode as OpponentMode;
    modeSwitch.querySelectorAll(".mode-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    diffRow.classList.toggle("hidden", selectedMode !== "bot" || selectedGame === "solitaire");
    inviteBtn.classList.toggle(
      "hidden",
      selectedMode !== "pvp" || selectedGame === "solitaire"
    );
  });

  diffPills.addEventListener("click", (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>(".diff-btn");
    if (!btn?.dataset.diff) return;
    selectedDiff = btn.dataset.diff as BotDifficulty;
    diffPills.querySelectorAll(".diff-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
  });

  gamesGrid.addEventListener("click", (e) => {
    const card = (e.target as HTMLElement).closest<HTMLButtonElement>(".game-card");
    if (!card?.dataset.game) return;
    selectedGame = card.dataset.game as GameId;
    gamesGrid.querySelectorAll(".game-card").forEach((c) => c.classList.remove("active"));
    card.classList.add("active");
    diffRow.classList.toggle("hidden", selectedMode !== "bot" || selectedGame === "solitaire");
    inviteBtn.classList.toggle(
      "hidden",
      selectedMode !== "pvp" || selectedGame === "solitaire"
    );
  });

  playBtn.addEventListener("click", () => {
    const mode = selectedGame === "solitaire" ? "bot" : selectedMode;
    const roomKey = `table-${selectedGame}-${Date.now()}`;
    openGameModal(selectedGame, mode, roomKey, "host");
  });

  inviteBtn.addEventListener("click", () => {
    const roomKey = `pvp-${selectedGame}-${Date.now()}`;
    if (OBR.isReady) {
      void OBR.player.getName().then((hostName) => {
        void OBR.broadcast.sendMessage(
          CHANNEL_INVITE,
          { game: selectedGame, roomKey, hostName },
          { destination: "REMOTE" }
        );
      });
    }
    openGameModal(selectedGame, "pvp", roomKey, "host");
  });

  inviteAcceptBtn.addEventListener("click", () => {
    if (!pendingInvite) return;
    const inv = pendingInvite;
    pendingInvite = null;
    renderInviteBanner();
    openGameModal(inv.game, "pvp", inv.roomKey, "guest");
  });

  inviteDeclineBtn.addEventListener("click", () => {
    pendingInvite = null;
    renderInviteBanner();
  });

  bindBtn.addEventListener("click", () => {
    void bindSelectedGame();
  });

  unbindBtn.addEventListener("click", () => {
    void unbindSelectedGame();
  });
}

async function init(): Promise<void> {
  setupDomEvents();
  applyLanguage();

  OBR.onReady(async () => {
    await registerContextMenus();

    window.setInterval(() => {
      if (pruneStaleMatches()) renderActiveMatches();
    }, 30_000);

    OBR.broadcast.onMessage(CHANNEL_INVITE, (event) => {
      void (async () => {
        const players = await OBR.party.getPlayers();
        const sender = players.find((p) => p.connectionId === event.connectionId);
        if (!sender) return;
        const data = event.data as { game?: unknown; roomKey?: unknown; hostName?: unknown };
        if (
          isValidGameId(data?.game) &&
          data.game !== "solitaire" &&
          typeof data?.roomKey === "string" &&
          data.roomKey.length > 0
        ) {
          pendingInvite = {
            game: data.game,
            roomKey: data.roomKey.slice(0, 128),
            hostName: (typeof data.hostName === "string" && data.hostName.trim()
              ? data.hostName.trim()
              : sender.name || "Player"
            ).slice(0, 64),
          };
          renderInviteBanner();
        }
      })();
    });

    OBR.broadcast.onMessage(CHANNEL_MATCH_UPDATE, (event) => {
      void (async () => {
        const players = await OBR.party.getPlayers();
        const sender = players.find((p) => p.connectionId === event.connectionId);
        if (!sender) return;
        const info = event.data as Partial<ActiveMatchInfo>;
        if (
          typeof info?.roomKey === "string" &&
          info.roomKey.length > 0 &&
          isValidGameId(info.game) &&
          info.game !== "solitaire" &&
          isValidMode(info.mode) &&
          isValidDifficulty(info.difficulty)
        ) {
          activeMatches.set(info.roomKey.slice(0, 128), {
            roomKey: info.roomKey.slice(0, 128),
            game: info.game,
            mode: info.mode,
            difficulty: info.difficulty,
            hostName: (typeof info.hostName === "string" && info.hostName.trim()
              ? info.hostName.trim()
              : sender.name || "Player"
            ).slice(0, 64),
            updatedAt: Date.now(),
          });
          renderActiveMatches();
        }
      })();
    });

    OBR.broadcast.onMessage(CHANNEL_MATCH_CLOSE, (event) => {
      void (async () => {
        const players = await OBR.party.getPlayers();
        const sender = players.find((p) => p.connectionId === event.connectionId);
        if (!sender) return;
        const data = event.data as { roomKey?: unknown };
        if (typeof data?.roomKey === "string" && data.roomKey.length > 0) {
          activeMatches.delete(data.roomKey);
          renderActiveMatches();
        }
      })();
    });

    const checkScene = async (ready: boolean) => {
      if (ready) {
        await refreshSelection(await OBR.player.getSelection());
      } else {
        currentSelectedItem = null;
        updateTriggerStatus();
      }
    };

    await checkScene(await OBR.scene.isReady());
    OBR.scene.onReadyChange((ready) => {
      void checkScene(ready);
    });

    OBR.player.onChange((player) => {
      void refreshSelection(player.selection);
    });
  });
}

void init();
