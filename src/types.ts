export const EXTENSION_ID = "com.owlbear.tavern-games";
export const MODAL_ID = `${EXTENSION_ID}/table-modal`;
export const TRIGGER_META_KEY = `${EXTENSION_ID}/trigger`;
export const CHANNEL_SYNC = `${EXTENSION_ID}/sync`;
export const CHANNEL_INVITE = `${EXTENSION_ID}/invite`;

export type GameId =
  | "chess"
  | "backgammon"
  | "durak"
  | "solitaire"
  | "dice"
  | "checkers"
  | "naval"
  | "gomoku"
  | "connect4";

export type OpponentMode = "bot" | "pvp";
export type BotDifficulty = "easy" | "medium" | "hard";

export interface ObjectTriggerConfig {
  game: GameId;
  mode: OpponentMode;
  difficulty?: BotDifficulty;
}

export interface TableOpenParams {
  game: GameId;
  mode: OpponentMode;
  difficulty: BotDifficulty;
  roomKey: string;
  seat?: "host" | "guest";
}
