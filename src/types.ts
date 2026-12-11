export const EXTENSION_ID = "com.owlbear.tavern-games";
export const MODAL_ID = `${EXTENSION_ID}/table-modal`;
export const TRIGGER_META_KEY = `${EXTENSION_ID}/trigger`;
export const CHANNEL_SYNC = `${EXTENSION_ID}/sync`;
export const CHANNEL_INVITE = `${EXTENSION_ID}/invite`;

export type GameId = "chess" | "backgammon" | "durak" | "solitaire" | "dice";
export type OpponentMode = "bot" | "pvp";

export interface ObjectTriggerConfig {
  game: GameId;
  mode: OpponentMode;
}

export interface TableOpenParams {
  game: GameId;
  mode: OpponentMode;
  roomKey: string;
  seat?: "host" | "guest";
}
