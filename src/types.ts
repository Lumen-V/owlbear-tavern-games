export const EXTENSION_ID = "com.owlbear.tavern-games";
export const MODAL_ID = `${EXTENSION_ID}/table-modal`;
export const TRIGGER_META_KEY = `${EXTENSION_ID}/trigger`;
export const CHANNEL_SYNC = `${EXTENSION_ID}/sync`;
export const CHANNEL_REQUEST_STATE = `${EXTENSION_ID}/request-state`;
export const CHANNEL_INVITE = `${EXTENSION_ID}/invite`;
export const CHANNEL_DIFF = `${EXTENSION_ID}/difficulty`;
export const CHANNEL_MATCH_UPDATE = `${EXTENSION_ID}/match-update`;
export const CHANNEL_MATCH_CLOSE = `${EXTENSION_ID}/match-close`;

export type GameId =
  | "gwent"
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

export const VALID_GAMES: readonly GameId[] = [
  "gwent",
  "chess",
  "backgammon",
  "durak",
  "solitaire",
  "dice",
  "checkers",
  "naval",
  "gomoku",
  "connect4",
];
export const VALID_MODES: readonly OpponentMode[] = ["bot", "pvp"];
export const VALID_DIFFS: readonly BotDifficulty[] = ["easy", "medium", "sharp", "hard"];
export const VALID_SEATS: readonly SeatRole[] = ["host", "guest", "spectator"];

export function isValidGameId(v: unknown): v is GameId {
  return typeof v === "string" && (VALID_GAMES as readonly string[]).includes(v);
}

export function isValidMode(v: unknown): v is OpponentMode {
  return typeof v === "string" && (VALID_MODES as readonly string[]).includes(v);
}

export function isValidDifficulty(v: unknown): v is BotDifficulty {
  return typeof v === "string" && (VALID_DIFFS as readonly string[]).includes(v);
}

export function isValidSeat(v: unknown): v is SeatRole {
  return typeof v === "string" && (VALID_SEATS as readonly string[]).includes(v);
}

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
