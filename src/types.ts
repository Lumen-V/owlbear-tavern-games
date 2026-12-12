export const EXTENSION_ID = "com.owlbear.tavern-games";
export const MODAL_ID = `${EXTENSION_ID}/table-modal`;
export const TRIGGER_META_KEY = `${EXTENSION_ID}/trigger`;
export const CHANNEL_SYNC = `${EXTENSION_ID}/sync`;
export const CHANNEL_INVITE = `${EXTENSION_ID}/invite`;
export const CHANNEL_DIFF = `${EXTENSION_ID}/difficulty`;
export const CHANNEL_MATCH_UPDATE = `${EXTENSION_ID}/match-update`;
export const CHANNEL_MATCH_CLOSE = `${EXTENSION_ID}/match-close`;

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
export type BotDifficulty = "easy" | "medium" | "sharp" | "hard";
export type SeatRole = "host" | "guest" | "spectator";

export interface ObjectTriggerConfig {
  game: GameId;
  mode: OpponentMode;
  difficulty?: BotDifficulty;
}

export interface ActiveMatchInfo {
  roomKey: string;
  game: GameId;
  mode: OpponentMode;
  difficulty: BotDifficulty;
  hostName: string;
  updatedAt: number;
}
