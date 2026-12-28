import { BotDifficulty, GameId, OpponentMode } from "./types";

export type Lang = "ru" | "en";

const LANG_KEY = "owlbear-tavern-games:lang";

export interface Translations {
  appTitle: string;
  subtitle: string;
  modeBot: string;
  modePvp: string;
  difficultyLabel: string;
  difficulties: Record<BotDifficulty, string>;
  games: Record<GameId, { name: string; desc: string }>;
  playBtn: string;
  inviteBtn: string;
  activeMatchesTitle: string;
  noActiveMatches: string;
  watchBtn: string;
  joinBtn: string;
  spectatorBadge: string;
  invitePrompt: (host: string, game: string) => string;
  acceptBtn: string;
  declineBtn: string;
  changeDiffTitle: string;
  youLabel: string;
  hostLabel: string;
  guestLabel: string;
  botLabel: string;
  triggerSectionTitle: string;
  triggerClickAuto: string;
  triggerNoneSelected: string;
  triggerSelected: (name: string) => string;
  triggerBoundTo: (gameName: string, modeLabel: string) => string;
  triggerBindBtn: string;
  triggerUnbindBtn: string;
  contextBind: string;
  contextPlay: string;
  backToMenu: string;
  newGame: string;
  yourTurn: string;
  botTurn: string;
  opponentTurn: string;
  youWin: string;
  botWins: string;
  opponentWins: string;
  draw: string;
  check: string;
  rollDice: string;
  takeCards: string;
  passTurn: string;
  beatDone: string;
  trump: string;
  deckLeft: string;
  score: string;
  bankPoints: string;
  farkle: string;
  yourFleet: string;
  enemyWaters: string;
  hit: string;
  miss: string;
}

const RU: Translations = {
  appTitle: "Игры Таверны",
  subtitle: "10 средневековых мини-игр",
  modeBot: "Против Бота",
  modePvp: "С игроком (PvP)",
  difficultyLabel: "Сложность бота:",
  difficulties: {
    easy: "Новичок",
    medium: "Трактирщик",
    sharp: "Шуллер",
    hard: "Гроссмейстер",
  },
  games: {
    gwent: { name: "Гвинт", desc: "Дуэль фракций: 3 ряда, шпионы, погода и герои" },
    chess: { name: "Шахматы", desc: "Королевская партия с альфа-бета ИИ" },
    checkers: { name: "Шашки", desc: "Обязательный бой, дамки и умный бот" },
    backgammon: { name: "Нарды", desc: "Короткие нарды на дубовой доске (2d6)" },
    durak: { name: "Дурак", desc: "Подкидной дурак (36 карт) с козырем" },
    solitaire: { name: "Пасьянс «Косынка»", desc: "Одиночный средневековый пасьянс" },
    dice: { name: "Кости Таверны", desc: "Азартная игра в 5 костей до 2000 очков" },
    naval: { name: "Морской бой", desc: "Сражение флотов 8×8 с метким ИИ" },
    gomoku: { name: "Пять в ряд", desc: "Гомоку 11×11 — выстройте 5 рун в линию" },
    connect4: { name: "Четыре в ряд", desc: "Бросайте золотые и алые монеты (7×6)" },
  },
  playBtn: "Играть",
  inviteBtn: "Позвать всех за стол",
  activeMatchesTitle: "Идущие партии (просмотр)",
  noActiveMatches: "Сейчас никто не играет.",
  watchBtn: "Смотреть",
  joinBtn: "Войти игроком",
  spectatorBadge: "Зритель",
  invitePrompt: (host, game) => `${host} зовёт за стол: ${game}`,
  acceptBtn: "Принять",
  declineBtn: "Отклонить",
  changeDiffTitle: "Сменить сложность бота",
  youLabel: "Вы",
  hostLabel: "Хост",
  guestLabel: "Гость",
  botLabel: "Бот",
  triggerSectionTitle: "Триггер на объекте карты",
  triggerClickAuto: "Открывать при клике",
  triggerNoneSelected: "Выделите токен/стол на карте, чтобы привязать игру",
  triggerSelected: (name) => `Объект: ${name}`,
  triggerBoundTo: (g, m) => `Привязано: ${g} (${m})`,
  triggerBindBtn: "Привязать игру",
  triggerUnbindBtn: "Снять триггер",
  contextBind: "Привязать игру таверны",
  contextPlay: "Открыть игру таверны",
  backToMenu: "Закрыть стол",
  newGame: "Новая партия",
  yourTurn: "Ваш ход",
  botTurn: "Думает Бот…",
  opponentTurn: "Ход соперника…",
  youWin: "Победа за вами!",
  botWins: "Бот одержал победу!",
  opponentWins: "Соперник победил!",
  draw: "Ничья!",
  check: "Шах!",
  rollDice: "Бросить кости",
  takeCards: "Взять карты",
  passTurn: "Бито",
  beatDone: "Пас / Конец хода",
  trump: "Козырь",
  deckLeft: "Колода",
  score: "Очки",
  bankPoints: "Забрать очки",
  farkle: "Промах! Очки хода сгорели",
  yourFleet: "Ваш флот",
  enemyWaters: "Воды врага",
  hit: "Попадание!",
  miss: "Мимо!",
};

const EN: Translations = {
  appTitle: "Tavern Games",
  subtitle: "10 Medieval Mini-Games",
  modeBot: "Vs Bot (AI)",
  modePvp: "Vs Player (PvP)",
  difficultyLabel: "Bot difficulty:",
  difficulties: {
    easy: "Novice",
    medium: "Innkeeper",
    sharp: "Cardsharp",
    hard: "Grandmaster",
  },
  games: {
    gwent: { name: "Gwent", desc: "3-row faction duel: spies, weather, heroes" },
    chess: { name: "Chess", desc: "Royal strategy with alpha-beta AI" },
    checkers: { name: "Checkers", desc: "Forced captures, kings, deep AI" },
    backgammon: { name: "Backgammon", desc: "Classic oak board with 2d6 dice" },
    durak: { name: "Durak", desc: "36-card Slavic classic with trump suit" },
    solitaire: { name: "Klondike Solitaire", desc: "Solo medieval card patience" },
    dice: { name: "Tavern Dice", desc: "Push-your-luck 5d6 to 2000 points" },
    naval: { name: "Naval Battle", desc: "8×8 fleet duel with hunt/target AI" },
    gomoku: { name: "Gomoku (5-in-a-Row)", desc: "11×11 rune board with tactical AI" },
    connect4: { name: "Connect Four", desc: "7×6 coin rack with depth-6 minimax AI" },
  },
  playBtn: "Play",
  inviteBtn: "Invite Room to Table",
  activeMatchesTitle: "Live Matches (Spectate)",
  noActiveMatches: "No active matches right now.",
  watchBtn: "Watch",
  joinBtn: "Join as Opponent",
  spectatorBadge: "Spectator",
  invitePrompt: (host, game) => `${host} invited you to play ${game}`,
  acceptBtn: "Accept",
  declineBtn: "Decline",
  changeDiffTitle: "Change Bot Difficulty",
  youLabel: "You",
  hostLabel: "Host",
  guestLabel: "Guest",
  botLabel: "Bot",
  triggerSectionTitle: "Map Object Trigger",
  triggerClickAuto: "Auto-open on click",
  triggerNoneSelected: "Select a token/prop on the map to bind a game",
  triggerSelected: (name) => `Object: ${name}`,
  triggerBoundTo: (g, m) => `Bound: ${g} (${m})`,
  triggerBindBtn: "Bind Game",
  triggerUnbindBtn: "Remove Trigger",
  contextBind: "Bind Tavern Game",
  contextPlay: "Play Tavern Game",
  backToMenu: "Close Table",
  newGame: "New Game",
  yourTurn: "Your turn",
  botTurn: "Bot is thinking…",
  opponentTurn: "Opponent's turn…",
  youWin: "Victory is yours!",
  botWins: "The Bot wins!",
  opponentWins: "Opponent wins!",
  draw: "Draw!",
  check: "Check!",
  rollDice: "Roll Dice",
  takeCards: "Take Cards",
  passTurn: "Done / Pass",
  beatDone: "End Attack",
  trump: "Trump",
  deckLeft: "Deck",
  score: "Score",
  bankPoints: "Bank Points",
  farkle: "Bust! Turn points lost",
  yourFleet: "Your Fleet",
  enemyWaters: "Enemy Waters",
  hit: "Direct Hit!",
  miss: "Miss!",
};

export const TRANSLATIONS: Record<Lang, Translations> = { ru: RU, en: EN };

export function getInitialLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === "ru" || saved === "en") return saved;
  } catch {
    // ignore
  }
  return navigator.language.toLowerCase().startsWith("ru") ? "ru" : "en";
}

export function saveLang(lang: Lang): void {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    // ignore
  }
}

export function getOpponentLabel(tr: Translations, mode: OpponentMode): string {
  return mode === "bot" ? tr.modeBot : tr.modePvp;
}
