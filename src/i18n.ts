import { GameId, OpponentMode } from "./types";

export type Lang = "ru" | "en";

const LANG_KEY = "owlbear-tavern-games:lang";

export interface Translations {
  appTitle: string;
  subtitle: string;
  modeBot: string;
  modePvp: string;
  games: Record<GameId, { name: string; desc: string }>;
  playBtn: string;
  inviteBtn: string;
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
}

const RU: Translations = {
  appTitle: "Игры Таверны",
  subtitle: "Средневековый игровой стол",
  modeBot: "Против Бота",
  modePvp: "С игроком (PvP)",
  games: {
    chess: { name: "Шахматы", desc: "Классическая королевская партия с ИИ-ботом или PvP" },
    backgammon: { name: "Нарды", desc: "Короткие нарды на дубовой доске с броском костей" },
    durak: { name: "Дурак", desc: "Подкидной дурак (36 карт) против хитрого трактирщика" },
    solitaire: { name: "Пасьянс «Косынка»", desc: "Одиночный средневековый карточный пасьянс" },
    dice: { name: "Кости Таверны", desc: "Азартная игра в 5 костей (набор очков до 2000)" },
  },
  playBtn: "Играть",
  inviteBtn: "Позвать всех за стол",
  triggerSectionTitle: "Триггер на объекте карты",
  triggerClickAuto: "Открывать игру при клике на объект",
  triggerNoneSelected: "Выделите токен/стол на карте, чтобы привязать игру",
  triggerSelected: (name) => `Объект: ${name}`,
  triggerBoundTo: (g, m) => `Привязано: ${g} (${m})`,
  triggerBindBtn: "Привязать выбранную игру",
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
};

const EN: Translations = {
  appTitle: "Tavern Games",
  subtitle: "Medieval Gaming Table",
  modeBot: "Vs Bot (AI)",
  modePvp: "Vs Player (PvP)",
  games: {
    chess: { name: "Chess", desc: "Royal strategy board with AI bot or room PvP" },
    backgammon: { name: "Backgammon", desc: "Classic oak board with 2d6 dice and bearing off" },
    durak: { name: "Durak", desc: "36-card Slavic tavern classic against a cunning bot" },
    solitaire: { name: "Klondike Solitaire", desc: "Solo medieval card patience" },
    dice: { name: "Tavern Dice", desc: "Push-your-luck 5d6 tavern dice to 2000 points" },
  },
  playBtn: "Play",
  inviteBtn: "Invite Room to Table",
  triggerSectionTitle: "Map Object Trigger",
  triggerClickAuto: "Auto-open game when clicking bound object",
  triggerNoneSelected: "Select a token/prop on the map to bind a game",
  triggerSelected: (name) => `Object: ${name}`,
  triggerBoundTo: (g, m) => `Bound: ${g} (${m})`,
  triggerBindBtn: "Bind Selected Game",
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
