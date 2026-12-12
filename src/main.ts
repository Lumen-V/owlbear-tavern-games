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
let lastAutoTriggeredId: string | null = null;
let lastAutoTriggeredAt = 0;
const activeMatches = new Map<string, ActiveMatchInfo>();

function t() {
  return TRANSLATIONS[currentLang];
}

function getTriggerConfig(item: Item): ObjectTriggerConfig | null {
  const raw = item.metadata?.[TRIGGER_META_KEY];
  if (raw && typeof raw === "object" && "game" in raw && "mode" in raw) {
    return raw as ObjectTriggerConfig;
  }
  return null;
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
  renderActiveMatches();
}

function renderActiveMatches(): void {
  const tr = t();
  matchesList.innerHTML = "";
  const now = Date.now();
  for (const [k, m] of activeMatches.entries()) {
    if (now - m.updatedAt > 10 * 60 * 1000) activeMatches.delete(k);
  }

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

    const watchBtn = document.createElement("button");
    watchBtn.type = "button";
    watchBtn.className = "oak-btn";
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

    row.append(info, watchBtn);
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

async function refreshSelection(selection?: string[]): Promise<void> {
  if (!selection || selection.length === 0) {
    currentSelectedItem = null;
    lastAutoTriggeredId = null;
    updateTriggerStatus();
    return;
  }

  const items = await OBR.scene.items.getItems((item) => item.id === selection[0]);
  currentSelectedItem = items[0] ?? null;
  updateTriggerStatus();

  if (currentSelectedItem && triggerAutoCheckbox.checked) {
    const cfg = getTriggerConfig(currentSelectedItem);
    const now = Date.now();
    if (
      cfg &&
      (lastAutoTriggeredId !== currentSelectedItem.id ||
        now - lastAutoTriggeredAt > 2500)
    ) {
      lastAutoTriggeredId = currentSelectedItem.id;
      lastAutoTriggeredAt = now;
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
    mode: selectedMode,
    difficulty: selectedDiff,
  };
  await OBR.scene.items.updateItems([targetId], (draft) => {
    for (const item of draft) {
      item.metadata[TRIGGER_META_KEY] = cfg;
    }
  });
  await refreshSelection([targetId]);
}

async function unbindSelectedGame(): Promise<void> {
  if (!currentSelectedItem) return;
  const targetId = currentSelectedItem.id;
  await OBR.scene.items.updateItems([targetId], (draft) => {
    for (const item of draft) {
      delete item.metadata[TRIGGER_META_KEY];
    }
  });
  await refreshSelection([targetId]);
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
        openGameModal(cfg.game, cfg.mode, `obj-${item.id}`, "host");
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
    const roomKey = `pvp-${selectedGame}`;
    void OBR.broadcast.sendMessage(
      CHANNEL_INVITE,
      { game: selectedGame, roomKey },
      { destination: "REMOTE" }
    );
    openGameModal(selectedGame, "pvp", roomKey, "host");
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

    OBR.broadcast.onMessage(CHANNEL_INVITE, (event) => {
      const data = event.data as { game: GameId; roomKey: string };
      if (data?.game && data?.roomKey) {
        openGameModal(data.game, "pvp", data.roomKey, "guest");
      }
    });

    OBR.broadcast.onMessage(CHANNEL_MATCH_UPDATE, (event) => {
      const info = event.data as ActiveMatchInfo;
      if (info?.roomKey) {
        activeMatches.set(info.roomKey, info);
        renderActiveMatches();
      }
    });

    OBR.broadcast.onMessage(CHANNEL_MATCH_CLOSE, (event) => {
      const data = event.data as { roomKey?: string };
      if (data?.roomKey) {
        activeMatches.delete(data.roomKey);
        renderActiveMatches();
      }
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
