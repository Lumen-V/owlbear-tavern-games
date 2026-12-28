import { Translations } from "../i18n";
import { BotDifficulty, OpponentMode, SeatRole } from "../types";

export type GwentRow = "melee" | "ranged" | "siege";
export type GwentFaction = "north" | "empire";
export type GwentAbility =
  | "none"
  | "spy"
  | "medic"
  | "bond"
  | "morale"
  | "muster";
export type GwentSpecial =
  | "horn"
  | "scorch"
  | "decoy"
  | "frost"
  | "fog"
  | "rain"
  | "clear";

export interface GwentCard {
  uid: string;
  id: string;
  nameRu: string;
  nameEn: string;
  kind: "unit" | "special";
  row?: GwentRow;
  power: number;
  hero?: boolean;
  ability?: GwentAbility;
  group?: string; // bond / muster group
  special?: GwentSpecial;
}

export interface GwentSideState {
  faction: GwentFaction;
  hand: GwentCard[];
  deck: GwentCard[];
  discard: GwentCard[];
  rows: Record<GwentRow, GwentCard[]>;
  horns: Record<GwentRow, boolean>;
  lives: number;
  passed: boolean;
  leaderUsed: boolean;
  mulliganDone: boolean;
  mulliganLeft: number;
}

export interface GwentState {
  sides: [GwentSideState, GwentSideState];
  weather: { frost: boolean; fog: boolean; rain: boolean };
  round: number;
  turn: 0 | 1;
  phase: "mulligan" | "play" | "over";
  winner: 0 | 1 | "draw" | null;
  roundResults: Array<0 | 1 | "draw">;
  lastAction: { ru: string; en: string } | null;
}

const ROWS: GwentRow[] = ["melee", "ranged", "siege"];

let uidCounter = 1;
function makeUnit(
  id: string,
  nameRu: string,
  nameEn: string,
  row: GwentRow,
  power: number,
  opts: { hero?: boolean; ability?: GwentAbility; group?: string } = {}
): GwentCard {
  return {
    uid: `${id}-${uidCounter++}`,
    id,
    nameRu,
    nameEn,
    kind: "unit",
    row,
    power,
    hero: opts.hero,
    ability: opts.ability ?? "none",
    group: opts.group,
  };
}

function makeSpecial(
  id: string,
  nameRu: string,
  nameEn: string,
  special: GwentSpecial
): GwentCard {
  return {
    uid: `${id}-${uidCounter++}`,
    id,
    nameRu,
    nameEn,
    kind: "special",
    power: 0,
    special,
  };
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function buildNorthDeck(): GwentCard[] {
  return [
    makeUnit("n-wolf", "Белый Волк", "White Wolf", "melee", 10, { hero: true }),
    makeUnit("n-sorc", "Чародейка Севера", "Storm Mage", "ranged", 10, { hero: true }),
    makeUnit("n-vanguard", "Командор Щита", "Shield Lord", "melee", 7, { hero: true }),
    makeUnit("n-spy1", "Лазутчик Крон", "Crown Spy", "melee", 1, { ability: "spy" }),
    makeUnit("n-spy2", "Посол-перебежчик", "Envoy Spy", "siege", 4, { ability: "spy" }),
    makeUnit("n-med1", "Полевой лекарь", "Field Medic", "siege", 5, { ability: "medic" }),
    makeUnit("n-med2", "Монах-целитель", "Abbey Healer", "ranged", 3, { ability: "medic" }),
    makeUnit("n-bs1", "Синие Полосы", "Blue Stripes", "melee", 4, { ability: "bond", group: "stripes" }),
    makeUnit("n-bs2", "Синие Полосы", "Blue Stripes", "melee", 4, { ability: "bond", group: "stripes" }),
    makeUnit("n-bs3", "Синие Полосы", "Blue Stripes", "melee", 4, { ability: "bond", group: "stripes" }),
    makeUnit("n-cat1", "Катапульта", "Catapult", "siege", 8, { ability: "bond", group: "catapult" }),
    makeUnit("n-cat2", "Катапульта", "Catapult", "siege", 8, { ability: "bond", group: "catapult" }),
    makeUnit("n-herald", "Трубач Короны", "Royal Herald", "ranged", 5, { ability: "morale" }),
    makeUnit("n-mil1", "Дозорный", "Watchman", "ranged", 4, { ability: "muster", group: "militia" }),
    makeUnit("n-mil2", "Дозорный", "Watchman", "ranged", 4, { ability: "muster", group: "militia" }),
    makeUnit("n-tower", "Осадная башня", "Siege Tower", "siege", 6),
    makeUnit("n-cross", "Арбалетчик", "Crossbowman", "ranged", 5),
    makeSpecial("n-horn", "Рог Командира", "War Horn", "horn"),
    makeSpecial("n-scorch", "Казнь", "Scorch", "scorch"),
    makeSpecial("n-decoy", "Чучело", "Decoy", "decoy"),
    makeSpecial("n-frost", "Трескучий мороз", "Biting Frost", "frost"),
    makeSpecial("n-clear", "Ясное небо", "Clear Skies", "clear"),
  ];
}

function buildEmpireDeck(): GwentCard[] {
  return [
    makeUnit("e-gen", "Железный Полководец", "Iron General", "melee", 10, { hero: true }),
    makeUnit("e-mage", "Маг Затмения", "Eclipse Mage", "ranged", 10, { hero: true }),
    makeUnit("e-inq", "Инквизитор Солнца", "Sun Inquisitor", "melee", 7, { hero: true }),
    makeUnit("e-spy1", "Тайный посол", "Secret Envoy", "melee", 4, { ability: "spy" }),
    makeUnit("e-spy2", "Шпион двора", "Court Spy", "ranged", 2, { ability: "spy" }),
    makeUnit("e-med1", "Хирург легиона", "Legion Medic", "siege", 5, { ability: "medic" }),
    makeUnit("e-med2", "Травник обоза", "Herbalist", "ranged", 2, { ability: "medic" }),
    makeUnit("e-gd1", "Гвардия Затмения", "Eclipse Guard", "melee", 3, { ability: "bond", group: "guard" }),
    makeUnit("e-gd2", "Гвардия Затмения", "Eclipse Guard", "melee", 3, { ability: "bond", group: "guard" }),
    makeUnit("e-gd3", "Гвардия Затмения", "Eclipse Guard", "melee", 3, { ability: "bond", group: "guard" }),
    makeUnit("e-ar1", "Чёрный лучник", "Black Archer", "ranged", 6, { ability: "bond", group: "archers" }),
    makeUnit("e-ar2", "Чёрный лучник", "Black Archer", "ranged", 6, { ability: "bond", group: "archers" }),
    makeUnit("e-std", "Знаменосец", "Standard Bearer", "melee", 5, { ability: "morale" }),
    makeUnit("e-sap1", "Сапёр осады", "Siege Sapper", "siege", 4, { ability: "muster", group: "sappers" }),
    makeUnit("e-sap2", "Сапёр осады", "Siege Sapper", "siege", 4, { ability: "muster", group: "sappers" }),
    makeUnit("e-treb", "Требушет", "Trebuchet", "siege", 8),
    makeUnit("e-mark", "Снайпер", "Marksman", "ranged", 5),
    makeSpecial("e-horn", "Рог Командира", "War Horn", "horn"),
    makeSpecial("e-scorch", "Казнь", "Scorch", "scorch"),
    makeSpecial("e-decoy", "Чучело", "Decoy", "decoy"),
    makeSpecial("e-fog", "Густая мгла", "Thick Fog", "fog"),
    makeSpecial("e-rain", "Проливной ливень", "Heavy Rain", "rain"),
  ];
}

function makeSide(faction: GwentFaction): GwentSideState {
  const full = shuffle(faction === "north" ? buildNorthDeck() : buildEmpireDeck());
  return {
    faction,
    hand: full.slice(0, 10),
    deck: full.slice(10),
    discard: [],
    rows: { melee: [], ranged: [], siege: [] },
    horns: { melee: false, ranged: false, siege: false },
    lives: 2,
    passed: false,
    leaderUsed: false,
    mulliganDone: false,
    mulliganLeft: 2,
  };
}

export function createInitialGwent(): GwentState {
  return {
    sides: [makeSide("north"), makeSide("empire")],
    weather: { frost: false, fog: false, rain: false },
    round: 1,
    turn: Math.random() < 0.5 ? 0 : 1,
    phase: "mulligan",
    winner: null,
    roundResults: [],
    lastAction: null,
  };
}

function isRowWeathered(row: GwentRow, weather: GwentState["weather"]): boolean {
  if (row === "melee") return weather.frost;
  if (row === "ranged") return weather.fog;
  return weather.rain;
}

function computeUnitPower(
  card: GwentCard,
  row: GwentRow,
  side: GwentSideState,
  weather: GwentState["weather"]
): number {
  if (card.special === "decoy" || card.kind === "special") return 0;
  if (card.hero) return card.power;

  let val = isRowWeathered(row, weather) ? 1 : card.power;
  const rowCards = side.rows[row];

  if (card.ability === "bond" && card.group) {
    const bondCount = rowCards.filter(
      (c) => !c.hero && c.ability === "bond" && c.group === card.group
    ).length;
    if (bondCount > 1) val *= bondCount;
  }

  const moraleCount = rowCards.filter(
    (c) => c.uid !== card.uid && !c.hero && c.ability === "morale"
  ).length;
  val += moraleCount;

  if (side.horns[row]) val *= 2;
  return val;
}

function computeRowScore(
  row: GwentRow,
  side: GwentSideState,
  weather: GwentState["weather"]
): number {
  let sum = 0;
  for (const c of side.rows[row]) {
    sum += computeUnitPower(c, row, side, weather);
  }
  return sum;
}

function computeTotalScore(side: GwentSideState, weather: GwentState["weather"]): number {
  return (
    computeRowScore("melee", side, weather) +
    computeRowScore("ranged", side, weather) +
    computeRowScore("siege", side, weather)
  );
}

function drawCard(side: GwentSideState): GwentCard | null {
  if (side.deck.length === 0) return null;
  const next = side.deck.shift()!;
  side.hand.push(next);
  return next;
}

function getScorchTargets(state: GwentState): Array<{ sideIdx: 0 | 1; row: GwentRow; card: GwentCard }> {
  let maxPower = 0;
  const candidates: Array<{ sideIdx: 0 | 1; row: GwentRow; card: GwentCard; p: number }> = [];
  for (const si of [0, 1] as const) {
    const s = state.sides[si];
    for (const r of ROWS) {
      for (const c of s.rows[r]) {
        if (c.kind !== "unit" || c.hero || c.special === "decoy") continue;
        const p = computeUnitPower(c, r, s, state.weather);
        if (p > maxPower) maxPower = p;
        candidates.push({ sideIdx: si, row: r, card: c, p });
      }
    }
  }
  if (maxPower <= 0) return [];
  return candidates.filter((x) => x.p === maxPower);
}

function applyScorch(state: GwentState): number {
  const targets = getScorchTargets(state);
  if (targets.length === 0) return 0;
  for (const t of targets) {
    const arr = state.sides[t.sideIdx].rows[t.row];
    const idx = arr.findIndex((c) => c.uid === t.card.uid);
    if (idx >= 0) {
      const [removed] = arr.splice(idx, 1);
      state.sides[t.sideIdx].discard.push(removed);
    }
  }
  return targets.length;
}

function cloneState(s: GwentState): GwentState {
  return JSON.parse(JSON.stringify(s)) as GwentState;
}

function getRevivableUnits(side: GwentSideState): GwentCard[] {
  return side.discard.filter((c) => c.kind === "unit" && !c.hero && c.special !== "decoy");
}

function cardName(c: GwentCard, lang: "ru" | "en"): string {
  return lang === "ru" ? c.nameRu : c.nameEn;
}

function isValidCard(v: unknown): v is GwentCard {
  if (!v || typeof v !== "object") return false;
  const c = v as Record<string, unknown>;
  return (
    typeof c.uid === "string" &&
    typeof c.id === "string" &&
    typeof c.nameRu === "string" &&
    typeof c.nameEn === "string" &&
    (c.kind === "unit" || c.kind === "special") &&
    typeof c.power === "number" &&
    Number.isFinite(c.power)
  );
}

function isValidSide(v: unknown): v is GwentSideState {
  if (!v || typeof v !== "object") return false;
  const s = v as Record<string, unknown>;
  if (s.faction !== "north" && s.faction !== "empire") return false;
  if (!Array.isArray(s.hand) || !s.hand.every(isValidCard)) return false;
  if (!Array.isArray(s.deck) || !s.deck.every(isValidCard)) return false;
  if (!Array.isArray(s.discard) || !s.discard.every(isValidCard)) return false;
  if (!s.rows || typeof s.rows !== "object") return false;
  const rows = s.rows as Record<string, unknown>;
  for (const r of ROWS) {
    if (!Array.isArray(rows[r]) || !(rows[r] as unknown[]).every(isValidCard)) return false;
  }
  if (!s.horns || typeof s.horns !== "object") return false;
  const horns = s.horns as Record<string, unknown>;
  for (const r of ROWS) {
    if (typeof horns[r] !== "boolean") return false;
  }
  return (
    typeof s.lives === "number" &&
    typeof s.passed === "boolean" &&
    typeof s.leaderUsed === "boolean" &&
    typeof s.mulliganDone === "boolean" &&
    typeof s.mulliganLeft === "number"
  );
}

function isValidGwentState(v: unknown): v is GwentState {
  if (!v || typeof v !== "object") return false;
  const g = v as Record<string, unknown>;
  if (!Array.isArray(g.sides) || g.sides.length !== 2) return false;
  if (!isValidSide(g.sides[0]) || !isValidSide(g.sides[1])) return false;
  if (!g.weather || typeof g.weather !== "object") return false;
  const w = g.weather as Record<string, unknown>;
  if (typeof w.frost !== "boolean" || typeof w.fog !== "boolean" || typeof w.rain !== "boolean") {
    return false;
  }
  return (
    typeof g.round === "number" &&
    (g.turn === 0 || g.turn === 1) &&
    (g.phase === "mulligan" || g.phase === "play" || g.phase === "over") &&
    (g.winner === null || g.winner === 0 || g.winner === 1 || g.winner === "draw") &&
    Array.isArray(g.roundResults)
  );
}

function rowIconSvg(row: GwentRow): SVGSVGElement {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.classList.add("gwent-row-svg");

  const path = document.createElementNS(ns, "path");
  if (row === "melee") {
    path.setAttribute("d", "M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2");
  } else if (row === "ranged") {
    path.setAttribute("d", "M5 19L19 5M19 5h-5M19 5v5M7 10c2 2 5 5 7 7");
  } else {
    path.setAttribute("d", "M4 18h16M7 18V12l5-6 5 6v6M10 18v-4h4v4");
  }
  svg.appendChild(path);
  return svg;
}

function abilityShortTag(card: GwentCard, isRu: boolean): string {
  if (card.hero) return isRu ? "ГЕР" : "HRO";
  if (card.kind === "special") {
    if (card.special === "horn") return isRu ? "РОГ" : "HRN";
    if (card.special === "scorch") return isRu ? "КЗН" : "SCR";
    if (card.special === "decoy") return isRu ? "ЧУЧ" : "DEC";
    if (card.special === "frost") return isRu ? "МРЗ" : "FRS";
    if (card.special === "fog") return isRu ? "МГЛ" : "FOG";
    if (card.special === "rain") return isRu ? "ЛВН" : "RAN";
    if (card.special === "clear") return isRu ? "ЯСН" : "CLR";
    return "SPC";
  }
  switch (card.ability) {
    case "spy":
      return isRu ? "ШПН" : "SPY";
    case "medic":
      return isRu ? "МЕД" : "MED";
    case "bond":
      return isRu ? "СВЗ" : "BND";
    case "morale":
      return isRu ? "БОЕ" : "MOR";
    case "muster":
      return isRu ? "СБР" : "MST";
    default:
      return "";
  }
}

function abilityDesc(card: GwentCard, isRu: boolean): string {
  if (card.hero) {
    return isRu
      ? "Герой: иммунитет к погоде, казни, рогу и чучелу."
      : "Hero: immune to Weather, Scorch, Horn, and Decoy.";
  }
  if (card.kind === "special") {
    switch (card.special) {
      case "horn":
        return isRu
          ? "Выберите свой ряд: удваивает силу всех не-героев."
          : "Pick a row on your side: doubles strength of non-hero units.";
      case "scorch":
        return isRu
          ? "Уничтожает сильнейших не-героев на всём столе."
          : "Destroys the strongest non-hero unit(s) on the entire board.";
      case "decoy":
        return isRu
          ? "Верните не-героя со своей стороны в руку."
          : "Swap a non-hero unit on your side back into your hand.";
      case "frost":
        return isRu
          ? "Сила всех не-героев ближнего боя становится 1."
          : "Sets all non-hero Melee units to strength 1.";
      case "fog":
        return isRu
          ? "Сила всех не-героев дальнобойного ряда становится 1."
          : "Sets all non-hero Ranged units to strength 1.";
      case "rain":
        return isRu
          ? "Сила всех не-героев осадного ряда становится 1."
          : "Sets all non-hero Siege units to strength 1.";
      case "clear":
        return isRu
          ? "Снимает все активные эффекты погоды."
          : "Clears all active Weather effects.";
    }
  }
  switch (card.ability) {
    case "spy":
      return isRu
        ? "Кладётся в ряд соперника. Вы берёте 2 карты из колоды."
        : "Placed on opponent's row. You draw 2 cards from your deck.";
    case "medic":
      return isRu
        ? "Воскрешает 1 не-героя из вашего сброса."
        : "Revive 1 non-hero unit from your discard pile.";
    case "bond":
      return isRu
        ? "Удваивает силу за каждую копию в этом ряду."
        : "Multiplies strength for each matching copy in the row.";
    case "morale":
      return isRu
        ? "+1 к силе всех остальных не-героев в этом ряду."
        : "+1 strength to all other non-hero units in the row.";
    case "muster":
      return isRu
        ? "Призывает копии из вашей колоды в этот ряд."
        : "Summons matching copies from your deck to this row.";
    default:
      return isRu ? "Обычный отряд." : "Standard unit card.";
  }
}

function advanceTurn(state: GwentState): void {
  const other: 0 | 1 = state.turn === 0 ? 1 : 0;
  if (state.sides[other].passed) {
    // Current player keeps acting until both pass
    if (state.sides[state.turn].passed) resolveRound(state);
    return;
  }
  state.turn = other;
}

function resolveRound(state: GwentState): void {
  const s0 = computeTotalScore(state.sides[0], state.weather);
  const s1 = computeTotalScore(state.sides[1], state.weather);

  let roundWinner: 0 | 1 | "draw";
  if (s0 > s1) {
    roundWinner = 0;
  } else if (s1 > s0) {
    roundWinner = 1;
  } else if (state.sides[0].faction === "empire" && state.sides[1].faction !== "empire") {
    roundWinner = 0;
  } else if (state.sides[1].faction === "empire" && state.sides[0].faction !== "empire") {
    roundWinner = 1;
  } else {
    roundWinner = "draw";
  }

  state.roundResults.push(roundWinner);

  if (roundWinner === 0) {
    state.sides[1].lives = Math.max(0, state.sides[1].lives - 1);
    if (state.sides[0].faction === "north") drawCard(state.sides[0]);
    state.lastAction = {
      ru: `Раунд ${state.round}: победа (${s0}:${s1})`,
      en: `Round ${state.round}: Host wins (${s0}:${s1})`,
    };
  } else if (roundWinner === 1) {
    state.sides[0].lives = Math.max(0, state.sides[0].lives - 1);
    if (state.sides[1].faction === "north") drawCard(state.sides[1]);
    state.lastAction = {
      ru: `Раунд ${state.round}: победа соперника (${s0}:${s1})`,
      en: `Round ${state.round}: Rival wins (${s0}:${s1})`,
    };
  } else {
    state.sides[0].lives = Math.max(0, state.sides[0].lives - 1);
    state.sides[1].lives = Math.max(0, state.sides[1].lives - 1);
    state.lastAction = {
      ru: `Раунд ${state.round}: ничья (${s0}:${s1})`,
      en: `Round ${state.round}: Draw (${s0}:${s1})`,
    };
  }

  // Move board units to discard
  for (const si of [0, 1] as const) {
    const side = state.sides[si];
    for (const r of ROWS) {
      for (const c of side.rows[r]) {
        if (c.kind === "unit" && c.special !== "decoy") {
          side.discard.push(c);
        }
      }
      side.rows[r] = [];
      side.horns[r] = false;
    }
    side.passed = false;
  }
  state.weather = { frost: false, fog: false, rain: false };

  if (state.sides[0].lives === 0 && state.sides[1].lives === 0) {
    state.phase = "over";
    state.winner = "draw";
  } else if (state.sides[1].lives === 0) {
    state.phase = "over";
    state.winner = 0;
  } else if (state.sides[0].lives === 0) {
    state.phase = "over";
    state.winner = 1;
  } else {
    state.round++;
    state.turn = roundWinner === "draw" ? (Math.random() < 0.5 ? 0 : 1) : roundWinner;
  }
}

function playUnitToBoard(
  state: GwentState,
  sideIdx: 0 | 1,
  card: GwentCard,
  fromHand: boolean
): boolean {
  const side = state.sides[sideIdx];
  const oppIdx: 0 | 1 = sideIdx === 0 ? 1 : 0;
  const row: GwentRow = card.row ?? "melee";

  if (card.ability === "spy") {
    state.sides[oppIdx].rows[row].push(card);
    drawCard(side);
    drawCard(side);
    state.lastAction = {
      ru: `Шпион «${card.nameRu}» — +2 карты!`,
      en: `Spy "${card.nameEn}" — +2 cards!`,
    };
  } else {
    side.rows[row].push(card);
    if (card.ability === "muster" && card.group) {
      const pulled: GwentCard[] = [];
      for (let i = side.deck.length - 1; i >= 0; i--) {
        const dc = side.deck[i];
        if (dc.ability === "muster" && dc.group === card.group) {
          pulled.push(side.deck.splice(i, 1)[0]);
        }
      }
      for (const pc of pulled) {
        side.rows[pc.row ?? row].push(pc);
      }
      if (pulled.length > 0) {
        state.lastAction = {
          ru: `«${card.nameRu}» призвал ещё ${pulled.length}!`,
          en: `"${card.nameEn}" mustered +${pulled.length}!`,
        };
      } else {
        state.lastAction = {
          ru: `Сыграно: ${card.nameRu}`,
          en: `Played: ${card.nameEn}`,
        };
      }
    } else if (fromHand) {
      state.lastAction = {
        ru: `Сыграно: ${card.nameRu}`,
        en: `Played: ${card.nameEn}`,
      };
    }
  }

  return card.ability === "medic" && getRevivableUnits(side).length > 0;
}

function finishAfterEmptyHandCheck(state: GwentState): void {
  if (state.phase !== "play") return;
  if (state.sides[state.turn].hand.length === 0 && !state.sides[state.turn].passed) {
    state.sides[state.turn].passed = true;
    const other: 0 | 1 = state.turn === 0 ? 1 : 0;
    if (state.sides[other].passed) {
      resolveRound(state);
    } else {
      state.turn = other;
    }
  }
}

export function mountGwent(params: {
  container: HTMLElement;
  statusEl: HTMLElement;
  tr: Translations;
  mode: OpponentMode;
  difficulty: BotDifficulty;
  mySeat: SeatRole;
  onSync: (state: GwentState) => void;
}) {
  const isRu = params.tr.youLabel === "Вы";
  const myIdx: 0 | 1 = params.mySeat === "guest" ? 1 : 0;
  const oppIdx: 0 | 1 = myIdx === 0 ? 1 : 0;
  const isSpectator = params.mySeat === "spectator";
  let difficulty: BotDifficulty = params.difficulty;
  let state: GwentState = createInitialGwent();
  let pendingTimer: number | null = null;
  let pendingAction:
    | { type: "none" }
    | { type: "horn"; cardUid: string }
    | { type: "decoy"; cardUid: string }
    | { type: "medic" } = { type: "none" };
  let hoveredText = "";

  const clearTimer = () => {
    if (pendingTimer !== null) {
      window.clearTimeout(pendingTimer);
      pendingTimer = null;
    }
  };

  const schedule = (fn: () => void, ms: number) => {
    clearTimer();
    pendingTimer = window.setTimeout(() => {
      pendingTimer = null;
      fn();
    }, ms);
  };

  const isMyTurn = () =>
    state.phase === "play" &&
    !isSpectator &&
    state.turn === myIdx &&
    !state.sides[myIdx].passed;

  const canUseLeader = (si: 0 | 1) => !state.sides[si].leaderUsed;

  const activateLeader = (si: 0 | 1) => {
    const side = state.sides[si];
    if (side.leaderUsed) return;
    side.leaderUsed = true;
    if (side.faction === "north") {
      side.horns.melee = true;
      state.lastAction = {
        ru: "Лидер: Боевой клич (Ближний бой x2)",
        en: "Leader: Horn of the North (Melee x2)",
      };
    } else {
      state.weather = { frost: false, fog: false, rain: false };
      state.lastAction = {
        ru: "Лидер: Имперский приказ (Ясное небо)",
        en: "Leader: Imperial Decree (Clear Skies)",
      };
    }
    advanceTurn(state);
    finishAfterEmptyHandCheck(state);
    render();
    params.onSync(state);
    maybeBotAct();
  };

  const finishMulliganForSide = (si: 0 | 1) => {
    state.sides[si].mulliganDone = true;
    if (params.mode === "bot") {
      state.sides[1].mulliganDone = true;
    }
    if (state.sides[0].mulliganDone && state.sides[1].mulliganDone) {
      state.phase = "play";
      state.lastAction = {
        ru: "Раунд 1 начался!",
        en: "Round 1 begins!",
      };
    }
    render();
    params.onSync(state);
    maybeBotAct();
  };

  const performBotMulligan = (botSide: GwentSideState) => {
    if (botSide.mulliganDone) return;
    // Swap weak non-special vanilla or excess weather cards
    while (botSide.mulliganLeft > 0 && botSide.deck.length > 0) {
      let worstIdx = -1;
      let worstVal = 99;
      for (let i = 0; i < botSide.hand.length; i++) {
        const c = botSide.hand[i];
        if (c.hero || c.ability === "spy" || c.ability === "medic" || c.special === "horn" || c.special === "decoy") {
          continue;
        }
        const v = c.kind === "special" ? (difficulty === "easy" ? 2 : 5) : c.power;
        if (v < worstVal && v <= 4) {
          worstVal = v;
          worstIdx = i;
        }
      }
      if (worstIdx < 0) break;
      const [outCard] = botSide.hand.splice(worstIdx, 1);
      const rIdx = Math.floor(Math.random() * botSide.deck.length);
      const [inCard] = botSide.deck.splice(rIdx, 1, outCard);
      botSide.hand.push(inCard);
      botSide.mulliganLeft--;
    }
    botSide.mulliganDone = true;
  };

  const pickBotMedicTarget = (botSide: GwentSideState): GwentCard | null => {
    const revivable = getRevivableUnits(botSide);
    if (revivable.length === 0) return null;
    if (difficulty === "easy") {
      return revivable[Math.floor(Math.random() * revivable.length)];
    }
    return [...revivable].sort((a, b) => {
      const score = (c: GwentCard) =>
        (c.ability === "spy" ? 100 : 0) +
        (c.ability === "medic" ? 50 : 0) +
        (c.ability === "bond" ? 20 : 0) +
        c.power;
      return score(b) - score(a);
    })[0];
  };

  const executeBotTurn = () => {
    if (params.mode !== "bot" || isSpectator || state.phase !== "play" || state.turn !== 1) return;
    const bot = state.sides[1];
    const opp = state.sides[0];
    if (bot.passed) return;

    const myScore = computeTotalScore(bot, state.weather);
    const oppScore = computeTotalScore(opp, state.weather);
    const diffScore = myScore - oppScore;
    const oppPassed = opp.passed;

    if (bot.hand.length === 0) {
      bot.passed = true;
      state.lastAction = { ru: "Бот спасовал", en: "Bot passed" };
      if (oppPassed) resolveRound(state);
      else state.turn = 0;
      render();
      params.onSync(state);
      return;
    }

    // Strategic Pass logic
    if (oppPassed) {
      const canWinTie = bot.faction === "empire";
      const alreadyWinning = canWinTie ? diffScore >= 0 : diffScore > 0;
      if (alreadyWinning) {
        bot.passed = true;
        state.lastAction = { ru: "Бот спасовал (удерживает победу)", en: "Bot passed (holds lead)" };
        resolveRound(state);
        render();
        params.onSync(state);
        return;
      }
      // If behind in Round 1 and winning would cost > 2 cards while still having 2 lives, conserve cards!
      if (
        (difficulty === "sharp" || difficulty === "hard") &&
        bot.lives === 2 &&
        opp.lives === 2 &&
        diffScore < -18 &&
        bot.hand.length <= 4
      ) {
        bot.passed = true;
        state.lastAction = { ru: "Бот спасовал (берегёт карты)", en: "Bot passed (saves cards)" };
        resolveRound(state);
        render();
        params.onSync(state);
        return;
      }
    } else if (
      (difficulty === "sharp" || difficulty === "hard") &&
      state.round === 1 &&
      diffScore >= (difficulty === "hard" ? 16 : 22) &&
      bot.hand.length <= opp.hand.length
    ) {
      // Force player to burn extra cards to take Round 1
      bot.passed = true;
      state.lastAction = { ru: "Бот спасовал", en: "Bot passed" };
      state.turn = 0;
      render();
      params.onSync(state);
      return;
    } else if (
      difficulty === "hard" &&
      state.round === 1 &&
      diffScore <= -20 &&
      bot.hand.length > opp.hand.length &&
      !bot.hand.some((c) => c.ability === "spy")
    ) {
      bot.passed = true;
      state.lastAction = { ru: "Бот спасовал (отдаёт раунд)", en: "Bot passed (concedes R1)" };
      state.turn = 0;
      render();
      params.onSync(state);
      return;
    }

    // Score each possible action
    type BotMove =
      | { kind: "card"; idx: number; score: number; row?: GwentRow; decoyTarget?: { row: GwentRow; uid: string } }
      | { kind: "leader"; score: number }
      | { kind: "pass"; score: number };

    const moves: BotMove[] = [];

    if (!bot.leaderUsed && (state.weather.frost || state.weather.fog || state.weather.rain)) {
      const sim = cloneState(state);
      sim.weather = { frost: false, fog: false, rain: false };
      const gain =
        (computeTotalScore(sim.sides[1], sim.weather) - myScore) -
        (computeTotalScore(sim.sides[0], sim.weather) - oppScore);
      if (gain > 0) {
        moves.push({ kind: "leader", score: gain + (difficulty === "hard" ? 8 : 2) });
      }
    }

    for (let i = 0; i < bot.hand.length; i++) {
      const c = bot.hand[i];
      if (c.kind === "unit") {
        const sim = cloneState(state);
        const [removed] = sim.sides[1].hand.splice(i, 1);
        playUnitToBoard(sim, 1, removed, true);
        let gain =
          (computeTotalScore(sim.sides[1], sim.weather) - myScore) -
          (computeTotalScore(sim.sides[0], sim.weather) - oppScore);

        if (c.ability === "spy") {
          gain += difficulty === "easy" ? 6 : difficulty === "medium" ? 18 : 34;
          if (state.round === 3 && bot.lives === 1) gain -= 12;
        }
        if (c.ability === "medic") {
          const rev = pickBotMedicTarget(bot);
          if (rev) {
            gain += rev.ability === "spy" ? 28 : rev.power + 5;
          } else if (state.round < 3) {
            gain -= 12;
          }
        }
        if (c.hero && state.round === 1 && difficulty === "hard" && !oppPassed) {
          gain -= 7; // save heroes for later/scorch-safe turns
        }
        if (c.ability === "bond" && difficulty !== "easy") {
          const sameInRow = bot.rows[c.row ?? "melee"].some((x) => x.group === c.group);
          if (sameInRow) gain += 10;
        }
        moves.push({ kind: "card", idx: i, score: gain });
      } else if (c.special === "horn") {
        let bestRow: GwentRow = "melee";
        let bestGain = -999;
        for (const r of ROWS) {
          if (bot.horns[r]) continue;
          const sim = cloneState(state);
          sim.sides[1].horns[r] = true;
          const gain = computeTotalScore(sim.sides[1], sim.weather) - myScore;
          if (gain > bestGain) {
            bestGain = gain;
            bestRow = r;
          }
        }
        if (bestGain >= (difficulty === "easy" ? 2 : 7)) {
          moves.push({ kind: "card", idx: i, row: bestRow, score: bestGain - 1 });
        }
      } else if (c.special === "scorch") {
        const targets = getScorchTargets(state);
        if (targets.length > 0) {
          const oppLoss = targets
            .filter((t) => t.sideIdx === 0)
            .reduce((acc, t) => acc + computeUnitPower(t.card, t.row, opp, state.weather), 0);
          const ownLoss = targets
            .filter((t) => t.sideIdx === 1)
            .reduce((acc, t) => acc + computeUnitPower(t.card, t.row, bot, state.weather), 0);
          const net = oppLoss - ownLoss;
          const minNet = difficulty === "easy" ? -2 : difficulty === "medium" ? 4 : 7;
          if (net >= minNet) {
            moves.push({ kind: "card", idx: i, score: net + 2 });
          }
        }
      } else if (c.special === "frost" || c.special === "fog" || c.special === "rain") {
        if (!state.weather[c.special]) {
          const sim = cloneState(state);
          sim.weather[c.special] = true;
          const gain =
            (oppScore - computeTotalScore(sim.sides[0], sim.weather)) -
            (myScore - computeTotalScore(sim.sides[1], sim.weather));
          const minGain = difficulty === "easy" ? 0 : difficulty === "medium" ? 3 : 6;
          if (gain >= minGain) {
            moves.push({ kind: "card", idx: i, score: gain });
          }
        }
      } else if (c.special === "clear") {
        if (state.weather.frost || state.weather.fog || state.weather.rain) {
          const sim = cloneState(state);
          sim.weather = { frost: false, fog: false, rain: false };
          const gain =
            (computeTotalScore(sim.sides[1], sim.weather) - myScore) -
            (computeTotalScore(sim.sides[0], sim.weather) - oppScore);
          if (gain >= 2) moves.push({ kind: "card", idx: i, score: gain });
        }
      } else if (c.special === "decoy") {
        let bestTarget: { row: GwentRow; uid: string; score: number } | null = null;
        for (const r of ROWS) {
          for (const rc of bot.rows[r]) {
            if (rc.kind !== "unit" || rc.hero || rc.special === "decoy") continue;
            const val =
              rc.ability === "spy"
                ? 42
                : rc.ability === "medic"
                  ? 22
                  : difficulty === "easy"
                    ? 4
                    : -5;
            if (!bestTarget || val > bestTarget.score) {
              bestTarget = { row: r, uid: rc.uid, score: val };
            }
          }
        }
        if (bestTarget && bestTarget.score > 0) {
          moves.push({
            kind: "card",
            idx: i,
            decoyTarget: { row: bestTarget.row, uid: bestTarget.uid },
            score: bestTarget.score,
          });
        }
      }
    }

    if (moves.length === 0) {
      bot.passed = true;
      state.lastAction = { ru: "Бот спасовал", en: "Bot passed" };
      if (oppPassed) resolveRound(state);
      else state.turn = 0;
      render();
      params.onSync(state);
      return;
    }

    const jitter =
      difficulty === "easy" ? 28 : difficulty === "medium" ? 12 : difficulty === "sharp" ? 4 : 0;
    const scored = moves.map((m) => ({
      move: m,
      weight: m.score + (jitter > 0 ? Math.random() * jitter : 0),
    }));
    scored.sort((a, b) => b.weight - a.weight);
    const chosen = scored[0].move;

    if (chosen.kind === "leader") {
      activateLeader(1);
      return;
    }
    if (chosen.kind === "pass") {
      bot.passed = true;
      state.lastAction = { ru: "Бот спасовал", en: "Bot passed" };
      if (oppPassed) resolveRound(state);
      else state.turn = 0;
      render();
      params.onSync(state);
      return;
    }

    const [card] = bot.hand.splice(chosen.idx, 1);
    if (card.kind === "unit") {
      const triggerMedic = playUnitToBoard(state, 1, card, true);
      if (triggerMedic) {
        const rev = pickBotMedicTarget(bot);
        if (rev) {
          const di = bot.discard.findIndex((x) => x.uid === rev.uid);
          if (di >= 0) {
            const [revived] = bot.discard.splice(di, 1);
            playUnitToBoard(state, 1, revived, false);
            state.lastAction = {
              ru: `Бот воскресил «${revived.nameRu}»!`,
              en: `Bot revived "${revived.nameEn}"!`,
            };
          }
        }
      }
    } else if (card.special === "horn" && chosen.row) {
      bot.horns[chosen.row] = true;
      bot.discard.push(card);
      state.lastAction = {
        ru: "Бот сыграл Рог Командира",
        en: "Bot played War Horn",
      };
    } else if (card.special === "scorch") {
      const count = applyScorch(state);
      bot.discard.push(card);
      state.lastAction = {
        ru: `Бот сыграл Казнь (сгорело: ${count})`,
        en: `Bot played Scorch (burned: ${count})`,
      };
    } else if (card.special === "frost" || card.special === "fog" || card.special === "rain") {
      state.weather[card.special] = true;
      bot.discard.push(card);
      state.lastAction = {
        ru: `Бот сыграл «${card.nameRu}»`,
        en: `Bot played "${card.nameEn}"`,
      };
    } else if (card.special === "clear") {
      state.weather = { frost: false, fog: false, rain: false };
      bot.discard.push(card);
      state.lastAction = {
        ru: "Бот рассеял погоду",
        en: "Bot cleared the weather",
      };
    } else if (card.special === "decoy" && chosen.decoyTarget) {
      const rowArr = bot.rows[chosen.decoyTarget.row];
      const ti = rowArr.findIndex((x) => x.uid === chosen.decoyTarget!.uid);
      if (ti >= 0) {
        const [bounced] = rowArr.splice(ti, 1, card);
        bot.hand.push(bounced);
        state.lastAction = {
          ru: `Бот забрал «${bounced.nameRu}» чучелом`,
          en: `Bot decoyed "${bounced.nameEn}"`,
        };
      }
    }

    advanceTurn(state);
    finishAfterEmptyHandCheck(state);
    render();
    params.onSync(state);
    maybeBotAct();
  };

  const maybeBotAct = () => {
    clearTimer();
    if (params.mode !== "bot" || isSpectator) return;
    if (state.phase === "mulligan") {
      performBotMulligan(state.sides[1]);
      return;
    }
    if (state.phase === "play" && state.turn === 1 && !state.sides[1].passed) {
      schedule(executeBotTurn, 620);
    }
  };

  const playHandCard = (card: GwentCard) => {
    if (!isMyTurn()) return;
    const side = state.sides[myIdx];

    if (card.kind === "special") {
      if (card.special === "horn") {
        if (ROWS.every((r) => side.horns[r])) return;
        pendingAction = { type: "horn", cardUid: card.uid };
        render();
        return;
      }
      if (card.special === "decoy") {
        const hasTarget = ROWS.some((r) =>
          side.rows[r].some((c) => c.kind === "unit" && !c.hero && c.special !== "decoy")
        );
        if (!hasTarget) return;
        pendingAction = { type: "decoy", cardUid: card.uid };
        render();
        return;
      }
    }

    const idx = side.hand.findIndex((c) => c.uid === card.uid);
    if (idx < 0) return;
    pendingAction = { type: "none" };
    const [removed] = side.hand.splice(idx, 1);

    if (removed.kind === "unit") {
      const triggerMedic = playUnitToBoard(state, myIdx, removed, true);
      if (triggerMedic) {
        pendingAction = { type: "medic" };
        render();
        return;
      }
    } else if (removed.special === "scorch") {
      const burned = applyScorch(state);
      side.discard.push(removed);
      state.lastAction = {
        ru: `Казнь сожгла отрядов: ${burned}`,
        en: `Scorch burned ${burned} unit(s)`,
      };
    } else if (removed.special === "frost" || removed.special === "fog" || removed.special === "rain") {
      state.weather[removed.special] = true;
      side.discard.push(removed);
      state.lastAction = {
        ru: `Погода: ${removed.nameRu}`,
        en: `Weather: ${removed.nameEn}`,
      };
    } else if (removed.special === "clear") {
      state.weather = { frost: false, fog: false, rain: false };
      side.discard.push(removed);
      state.lastAction = {
        ru: "Погода рассеяна!",
        en: "Weather cleared!",
      };
    }

    advanceTurn(state);
    finishAfterEmptyHandCheck(state);
    render();
    params.onSync(state);
    maybeBotAct();
  };

  const applyPendingHorn = (row: GwentRow) => {
    if (pendingAction.type !== "horn" || !isMyTurn()) return;
    const side = state.sides[myIdx];
    if (side.horns[row]) return;
    const cardUid = pendingAction.cardUid;
    const idx = side.hand.findIndex((c) => c.uid === cardUid);
    if (idx < 0) {
      pendingAction = { type: "none" };
      render();
      return;
    }
    const [card] = side.hand.splice(idx, 1);
    side.horns[row] = true;
    side.discard.push(card);
    pendingAction = { type: "none" };
    state.lastAction = {
      ru: "Рог Командира активирован!",
      en: "War Horn activated!",
    };
    advanceTurn(state);
    finishAfterEmptyHandCheck(state);
    render();
    params.onSync(state);
    maybeBotAct();
  };

  const applyPendingDecoy = (row: GwentRow, targetUid: string) => {
    if (pendingAction.type !== "decoy" || !isMyTurn()) return;
    const side = state.sides[myIdx];
    const rowArr = side.rows[row];
    const ti = rowArr.findIndex((c) => c.uid === targetUid && c.kind === "unit" && !c.hero && c.special !== "decoy");
    const cardUid = pendingAction.cardUid;
    const hi = side.hand.findIndex((c) => c.uid === cardUid);
    if (ti < 0 || hi < 0) {
      pendingAction = { type: "none" };
      render();
      return;
    }
    const [decoyCard] = side.hand.splice(hi, 1);
    const [bounced] = rowArr.splice(ti, 1, decoyCard);
    side.hand.push(bounced);
    pendingAction = { type: "none" };
    state.lastAction = {
      ru: `Чучело вернуло «${bounced.nameRu}»`,
      en: `Decoy returned "${bounced.nameEn}"`,
    };
    advanceTurn(state);
    finishAfterEmptyHandCheck(state);
    render();
    params.onSync(state);
    maybeBotAct();
  };

  const applyPendingMedic = (targetUid: string) => {
    if (pendingAction.type !== "medic" || !isMyTurn()) return;
    const side = state.sides[myIdx];
    const di = side.discard.findIndex((c) => c.uid === targetUid && c.kind === "unit" && !c.hero && c.special !== "decoy");
    if (di < 0) return;
    const [revived] = side.discard.splice(di, 1);
    pendingAction = { type: "none" };
    const chainMedic = playUnitToBoard(state, myIdx, revived, false);
    if (chainMedic) {
      pendingAction = { type: "medic" };
      render();
      return;
    }
    advanceTurn(state);
    finishAfterEmptyHandCheck(state);
    render();
    params.onSync(state);
    maybeBotAct();
  };

  const makeCardButton = (
    card: GwentCard,
    opts: {
      inHand?: boolean;
      row?: GwentRow;
      side?: GwentSideState;
      clickable?: boolean;
      highlight?: boolean;
      onClick?: () => void;
    }
  ): HTMLButtonElement => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "gwent-card";
    if (card.hero) btn.classList.add("hero");
    if (card.kind === "special") btn.classList.add("special");
    if (card.special === "decoy") btn.classList.add("decoy");
    if (opts.inHand) btn.classList.add("in-hand");
    if (opts.highlight) btn.classList.add("selectable-target");
    if (!opts.clickable) btn.classList.add("static");

    const top = document.createElement("div");
    top.className = "gwent-card-top";

    const pwr = document.createElement("span");
    pwr.className = "gwent-card-power";
    if (card.kind === "special") {
      pwr.textContent = card.special === "decoy" ? "0" : "*";
    } else if (opts.side && opts.row) {
      const actual = computeUnitPower(card, opts.row, opts.side, state.weather);
      pwr.textContent = String(actual);
      if (actual > card.power) pwr.classList.add("buffed");
      else if (actual < card.power) pwr.classList.add("debuffed");
    } else {
      pwr.textContent = String(card.power);
    }

    const tag = abilityShortTag(card, isRu);
    if (tag) {
      const ab = document.createElement("span");
      ab.className = "gwent-card-tag";
      ab.textContent = tag;
      top.append(pwr, ab);
    } else {
      top.appendChild(pwr);
    }

    const nameEl = document.createElement("div");
    nameEl.className = "gwent-card-name";
    nameEl.textContent = cardName(card, isRu ? "ru" : "en");

    btn.append(top, nameEl);

    const desc = abilityDesc(card, isRu);
    btn.title = `${cardName(card, isRu ? "ru" : "en")} — ${desc}`;
    btn.addEventListener("mouseenter", () => {
      hoveredText = `${cardName(card, isRu ? "ru" : "en")}: ${desc}`;
      const tip = params.container.querySelector(".gwent-tip");
      if (tip) tip.textContent = hoveredText;
    });

    if (opts.clickable && opts.onClick) {
      btn.addEventListener("click", opts.onClick);
    } else {
      btn.disabled = true;
    }
    return btn;
  };

  const renderSideHeader = (si: 0 | 1, isOpp: boolean): HTMLDivElement => {
    const side = state.sides[si];
    const bar = document.createElement("div");
    bar.className = `gwent-side-bar ${isOpp ? "opp" : "me"}`;

    const left = document.createElement("div");
    left.className = "gwent-side-info";

    const nameEl = document.createElement("span");
    nameEl.className = "gwent-side-name";
    if (isSpectator) {
      nameEl.textContent =
        si === 0
          ? params.tr.hostLabel
          : params.mode === "bot"
            ? params.tr.botLabel
            : params.tr.guestLabel;
    } else {
      nameEl.textContent = isOpp
        ? params.mode === "bot"
          ? params.tr.botLabel
          : params.tr.guestLabel
        : params.tr.youLabel;
    }

    const fac = document.createElement("span");
    fac.className = "gwent-faction-tag";
    fac.textContent =
      side.faction === "north"
        ? isRu
          ? "Север"
          : "North"
        : isRu
          ? "Империя"
          : "Empire";

    const gems = document.createElement("div");
    gems.className = "gwent-gems";
    for (let g = 0; g < 2; g++) {
      const gem = document.createElement("span");
      gem.className = `gwent-gem ${g < side.lives ? "alive" : "lost"}`;
      gems.appendChild(gem);
    }

    const counts = document.createElement("span");
    counts.className = "gwent-counts";
    counts.textContent = isRu
      ? `Рука:${side.hand.length} · Кол:${side.deck.length} · Сбр:${side.discard.length}`
      : `Hand:${side.hand.length} · Deck:${side.deck.length} · Disc:${side.discard.length}`;

    left.append(nameEl, fac, gems, counts);

    if (side.passed) {
      const p = document.createElement("span");
      p.className = "gwent-passed-badge";
      p.textContent = isRu ? "ПАС" : "PASS";
      left.appendChild(p);
    }

    const right = document.createElement("div");
    right.className = "gwent-side-right";

    const total = document.createElement("span");
    total.className = "gwent-total-score";
    total.textContent = String(computeTotalScore(side, state.weather));

    if (!isOpp && !isSpectator && state.phase === "play") {
      const leaderBtn = document.createElement("button");
      leaderBtn.type = "button";
      leaderBtn.className = "oak-btn gwent-ctrl-btn";
      leaderBtn.textContent =
        side.faction === "north"
          ? isRu
            ? "Лидер: Рог"
            : "Leader: Horn"
          : isRu
            ? "Лидер: Ясно"
            : "Leader: Clear";
      leaderBtn.disabled = !isMyTurn() || !canUseLeader(myIdx) || pendingAction.type !== "none";
      leaderBtn.addEventListener("click", () => activateLeader(myIdx));

      const passBtn = document.createElement("button");
      passBtn.type = "button";
      passBtn.className = "wax-btn gwent-ctrl-btn";
      passBtn.textContent = isRu ? "Пас" : "Pass";
      passBtn.disabled = !isMyTurn() || pendingAction.type !== "none";
      passBtn.addEventListener("click", () => {
        if (!isMyTurn()) return;
        side.passed = true;
        state.lastAction = {
          ru: "Вы спасовали",
          en: "You passed",
        };
        const other: 0 | 1 = myIdx === 0 ? 1 : 0;
        if (state.sides[other].passed) {
          resolveRound(state);
        } else {
          state.turn = other;
        }
        render();
        params.onSync(state);
        maybeBotAct();
      });

      right.append(leaderBtn, passBtn);
    }

    right.appendChild(total);
    bar.append(left, right);
    return bar;
  };

  const renderRow = (si: 0 | 1, row: GwentRow, isOpp: boolean): HTMLDivElement => {
    const side = state.sides[si];
    const rowEl = document.createElement("div");
    rowEl.className = "gwent-row";
    if (isRowWeathered(row, state.weather)) rowEl.classList.add("weathered");
    if (side.horns[row]) rowEl.classList.add("horned");

    const awaitingHorn = !isOpp && pendingAction.type === "horn" && !side.horns[row];
    if (awaitingHorn) {
      rowEl.classList.add("horn-target");
      rowEl.addEventListener("click", () => applyPendingHorn(row));
    }

    const head = document.createElement("div");
    head.className = "gwent-row-head";
    head.appendChild(rowIconSvg(row));
    const score = document.createElement("span");
    score.className = "gwent-row-score";
    score.textContent = String(computeRowScore(row, side, state.weather));
    head.appendChild(score);

    const hornTag = document.createElement("span");
    hornTag.className = "gwent-row-horn";
    hornTag.textContent = side.horns[row] ? "x2" : "";
    head.appendChild(hornTag);

    const cardsWrap = document.createElement("div");
    cardsWrap.className = "gwent-row-cards";

    for (const c of side.rows[row]) {
      const decoyTarget =
        !isOpp &&
        pendingAction.type === "decoy" &&
        c.kind === "unit" &&
        !c.hero &&
        c.special !== "decoy";
      cardsWrap.appendChild(
        makeCardButton(c, {
          row,
          side,
          clickable: decoyTarget,
          highlight: decoyTarget,
          onClick: decoyTarget ? () => applyPendingDecoy(row, c.uid) : undefined,
        })
      );
    }

    rowEl.append(head, cardsWrap);
    return rowEl;
  };

  const render = () => {
    params.container.innerHTML = "";

    // Update top status banner
    if (state.phase === "over") {
      if (state.winner === "draw") {
        params.statusEl.textContent = params.tr.draw;
      } else if (isSpectator) {
        const wLabel =
          state.winner === 0
            ? params.tr.hostLabel
            : params.mode === "bot"
              ? params.tr.botLabel
              : params.tr.guestLabel;
        params.statusEl.textContent = `${wLabel} — ${isRu ? "Победа!" : "Wins!"}`;
      } else if (state.winner === myIdx) {
        params.statusEl.textContent = params.tr.youWin;
      } else {
        params.statusEl.textContent =
          params.mode === "bot" ? params.tr.botWins : params.tr.opponentWins;
      }
    } else if (state.phase === "mulligan") {
      const mine = state.sides[myIdx];
      params.statusEl.textContent = mine.mulliganDone
        ? isRu
          ? "Ожидание соперника…"
          : "Waiting for opponent…"
        : isRu
          ? `Замена карт (осталось: ${mine.mulliganLeft})`
          : `Mulligan (${mine.mulliganLeft} left)`;
    } else if (state.turn === myIdx && !isSpectator) {
      params.statusEl.textContent =
        isRu
          ? `Раунд ${state.round} · ${params.tr.yourTurn}`
          : `Round ${state.round} · ${params.tr.yourTurn}`;
    } else {
      const turnLabel =
        params.mode === "bot" ? params.tr.botTurn : params.tr.opponentTurn;
      params.statusEl.textContent = isRu
        ? `Раунд ${state.round} · ${turnLabel}`
        : `Round ${state.round} · ${turnLabel}`;
    }

    const arena = document.createElement("div");
    arena.className = "gwent-arena";

    // Opponent side
    arena.appendChild(renderSideHeader(oppIdx, true));
    arena.appendChild(renderRow(oppIdx, "siege", true));
    arena.appendChild(renderRow(oppIdx, "ranged", true));
    arena.appendChild(renderRow(oppIdx, "melee", true));

    // Weather / action divider
    const mid = document.createElement("div");
    mid.className = "gwent-midbar";

    const wWrap = document.createElement("div");
    wWrap.className = "gwent-weather-chips";
    const activeW: string[] = [];
    if (state.weather.frost) activeW.push(isRu ? "Мороз" : "Frost");
    if (state.weather.fog) activeW.push(isRu ? "Мгла" : "Fog");
    if (state.weather.rain) activeW.push(isRu ? "Ливень" : "Rain");
    if (activeW.length === 0) {
      const chip = document.createElement("span");
      chip.className = "gwent-w-chip clear";
      chip.textContent = isRu ? "Ясно" : "Clear";
      wWrap.appendChild(chip);
    } else {
      for (const lbl of activeW) {
        const chip = document.createElement("span");
        chip.className = "gwent-w-chip active";
        chip.textContent = lbl;
        wWrap.appendChild(chip);
      }
    }

    const logEl = document.createElement("span");
    logEl.className = "gwent-last-action";
    logEl.textContent = state.lastAction
      ? isRu
        ? state.lastAction.ru
        : state.lastAction.en
      : isRu
        ? "Север: +1 карта за победу · Империя: победа при ничьей"
        : "North: +1 card on round win · Empire: wins ties";

    mid.append(wWrap, logEl);
    arena.appendChild(mid);

    // Player side
    arena.appendChild(renderRow(myIdx, "melee", false));
    arena.appendChild(renderRow(myIdx, "ranged", false));
    arena.appendChild(renderRow(myIdx, "siege", false));
    arena.appendChild(renderSideHeader(myIdx, false));

    // Pending action bar (Mulligan / Horn / Decoy / Medic)
    if (!isSpectator && state.phase === "mulligan" && !state.sides[myIdx].mulliganDone) {
      const pBar = document.createElement("div");
      pBar.className = "gwent-action-bar";
      const txt = document.createElement("span");
      txt.textContent = isRu
        ? `Нажмите на карту в руке для замены (${state.sides[myIdx].mulliganLeft}) или начните бой:`
        : `Click a card to redraw (${state.sides[myIdx].mulliganLeft} left) or start:`;
      const goBtn = document.createElement("button");
      goBtn.type = "button";
      goBtn.className = "wax-btn gwent-ctrl-btn";
      goBtn.textContent = isRu ? "Начать раунд" : "Start Round";
      goBtn.addEventListener("click", () => finishMulliganForSide(myIdx));
      pBar.append(txt, goBtn);
      arena.appendChild(pBar);
    } else if (!isSpectator && pendingAction.type === "horn") {
      const pBar = document.createElement("div");
      pBar.className = "gwent-action-bar";
      const txt = document.createElement("span");
      txt.textContent = isRu
        ? "Выберите ряд на вашей стороне для Рога Командира."
        : "Click a row on your side for War Horn.";
      const cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.className = "oak-btn gwent-ctrl-btn";
      cancelBtn.textContent = isRu ? "Отмена" : "Cancel";
      cancelBtn.addEventListener("click", () => {
        pendingAction = { type: "none" };
        render();
      });
      pBar.append(txt, cancelBtn);
      arena.appendChild(pBar);
    } else if (!isSpectator && pendingAction.type === "decoy") {
      const pBar = document.createElement("div");
      pBar.className = "gwent-action-bar";
      const txt = document.createElement("span");
      txt.textContent = isRu
        ? "Выберите не-героя на вашей стороне, чтобы забрать его в руку."
        : "Click a non-hero unit on your side to return it to your hand.";
      const cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.className = "oak-btn gwent-ctrl-btn";
      cancelBtn.textContent = isRu ? "Отмена" : "Cancel";
      cancelBtn.addEventListener("click", () => {
        pendingAction = { type: "none" };
        render();
      });
      pBar.append(txt, cancelBtn);
      arena.appendChild(pBar);
    } else if (!isSpectator && pendingAction.type === "medic") {
      const pBar = document.createElement("div");
      pBar.className = "gwent-action-bar medic";
      const txt = document.createElement("span");
      txt.textContent = isRu
        ? "Лекарь: выберите карту из сброса:"
        : "Medic: pick a unit to revive:";
      pBar.appendChild(txt);
      const wrap = document.createElement("div");
      wrap.className = "gwent-medic-list";
      for (const rc of getRevivableUnits(state.sides[myIdx])) {
        wrap.appendChild(
          makeCardButton(rc, {
            inHand: true,
            clickable: true,
            highlight: true,
            onClick: () => applyPendingMedic(rc.uid),
          })
        );
      }
      pBar.appendChild(wrap);
      arena.appendChild(pBar);
    }

    // Player hand (hidden for spectators)
    if (!isSpectator) {
      const handEl = document.createElement("div");
      handEl.className = "gwent-hand";
      const mySide = state.sides[myIdx];
      const inMulligan = state.phase === "mulligan" && !mySide.mulliganDone && mySide.mulliganLeft > 0;
      const canPlay = isMyTurn() && pendingAction.type === "none";

      for (const card of mySide.hand) {
        handEl.appendChild(
          makeCardButton(card, {
            inHand: true,
            clickable: inMulligan || canPlay,
            onClick: inMulligan
              ? () => {
                  const idx = mySide.hand.findIndex((c) => c.uid === card.uid);
                  if (idx < 0 || mySide.deck.length === 0 || mySide.mulliganLeft <= 0) return;
                  const [outCard] = mySide.hand.splice(idx, 1);
                  const rIdx = Math.floor(Math.random() * mySide.deck.length);
                  const [inCard] = mySide.deck.splice(rIdx, 1, outCard);
                  mySide.hand.push(inCard);
                  mySide.mulliganLeft--;
                  if (mySide.mulliganLeft === 0) {
                    finishMulliganForSide(myIdx);
                  } else {
                    render();
                    params.onSync(state);
                  }
                }
              : () => playHandCard(card),
          })
        );
      }
      arena.appendChild(handEl);
    }

    // Compact tooltip bar
    const tip = document.createElement("div");
    tip.className = "gwent-tip";
    tip.textContent =
      hoveredText ||
      (isRu
        ? "Наведите на карту, чтобы увидеть её способность."
        : "Hover any card to inspect its ability.");
    arena.appendChild(tip);

    params.container.appendChild(arena);
  };

  render();
  maybeBotAct();

  return {
    getState: () => state,
    updateState(next: GwentState) {
      if (!isValidGwentState(next)) return;
      clearTimer();
      pendingAction = { type: "none" };
      state = next;
      render();
      maybeBotAct();
    },
    setDifficulty(diff: BotDifficulty) {
      difficulty = diff;
    },
    reset() {
      clearTimer();
      pendingAction = { type: "none" };
      hoveredText = "";
      state = createInitialGwent();
      render();
      params.onSync(state);
      maybeBotAct();
    },
  };
}
