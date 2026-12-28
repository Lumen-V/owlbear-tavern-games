# Tavern Mini-Games — Owlbear Rodeo Extension

[English](#english) | [Русский](#русский)

---

<a name="english"></a>
## English

A medieval tavern-themed **Owlbear Rodeo 2.0** extension featuring **10 playable mini-games**, **4-tier AI bots**, **room PvP multiplayer with invites**, **live GM difficulty switching**, **spectator mode**, **map-object triggers**, and **EN/RU** localization.

### Included Mini-Games
- **Gwent** (vs Bot or PvP) — classic 3-row faction card duel (Northern Realms vs Black Sun Empire): best of 3 rounds (2 life gems), 2-card mulligan, Leader abilities, Hero immunity, Spies, Medics (with revival picker and chaining), Tight Bond, Morale Boost, Muster, Commander's Horn, Scorch, Decoy (bounce spies/medics back to hand!), and Weather (Frost/Fog/Rain/Clear).
- **Chess** (vs Bot or PvP) — legal moves, castling (including rook-capture and pawn-check validation), pawn auto-promotion to Queen, check/checkmate/stalemate. *Current limits: no en passant, underpromotion, 50-move rule, or threefold repetition yet.*
- **Checkers** (vs Bot or PvP) — **Russian checkers rules**: flying kings, backward capture for regular pieces, mandatory captures, and multi-jump continuation staying on the same piece (including after promotion).
- **Backgammon** (vs Bot or PvP) — 24-point oak board, 2d6 dice, doubles, bar, and bearing off (with separate controls when multiple dice can bear off from the same point).
- **Durak** (vs Bot or PvP) — 36-card classic with visible trump card next to the deck, attack/defense/throw-in, and a 5-card opening bout / 6-card subsequent bout limit.
- **Klondike Solitaire** (Solo) — medieval card patience with auto-foundation moves and scrollable deep columns.
- **Tavern Dice** (vs Bot or PvP) — 5d6 push-your-luck dice game to 2000 points; every kept die must participate in a scoring combination (triples, 1s, or 5s).
- **Naval Battle** (vs Bot or PvP) — 8×8 fleet duel with 1-cell non-touching ship placement, sunk-ship tracking, and hunt/target AI.
- **Gomoku (5-in-a-Row)** (vs Bot or PvP) — 11×11 rune board with tactical AI.
- **Connect Four** (vs Bot or PvP) — 7×6 coin rack with alpha-beta minimax AI.

### AI Tiers & Live GM Difficulty Switching
Choose from 4 bot difficulty tiers before or during a match:
- **Novice** (`easy`)
- **Innkeeper** (`medium`)
- **Cardsharp** (`sharp`)
- **Grandmaster** (`hard`)

During bot matches, the **GM** sees a live difficulty selector inside the game table header to adjust bot strength on the fly. Difficulty changes are authenticated against the Owlbear party roster so only players with the `GM` role can apply them.

### PvP Multiplayer, Invites & Live Matches (Spectator Mode)
- **Invite Room to Table**: sends an inline accept/decline confirmation banner to remote players (never forcibly hijacking their view) with a unique room key.
- **Live Matches**: active matches appear in the extension popover and automatically prune stale entries (5-minute TTL plus best-effort close broadcasts on `pagehide`).
- **Join as Opponent**: open PvP matches display a **Join as Opponent** button alongside **Watch**.
- **Spectator Mode & Sync**: guests and spectators send a state-request handshake on mount so mid-game spectators and randomized PvP games (**Durak**, **Naval Battle**) sync immediately to the host's exact state.

### Map Object Triggers
1. Select any prop/token on the map (e.g. a tavern table or chessboard).
2. In the extension menu, pick a game, mode (**Vs Bot** or **Vs Player**), and difficulty, then click **Bind Game** (or right-click the object → **Bind Tavern Game**).
3. Whenever a player selects that object on the map (with **Auto-open on click** enabled) or uses **Play Tavern Game** in its context menu, the game table opens.

### Peer-to-Peer Hidden-State Limitation (Gwent, Durak & Naval Battle)
Because Owlbear Rodeo extensions are static client-side web apps with no backend server, full game state (including opponent hands in **Gwent** / **Durak** and ship placements in **Naval Battle**) is broadcast peer-to-peer over `OBR.broadcast` so PvP opponents and spectators stay synchronized. Players with browser dev tools could theoretically inspect broadcast payloads, so these games are designed for friendly tabletop play rather than high-stakes competitive enforcement.

### Installation
- **GitHub Pages**: `https://Lumen-V.github.io/owlbear-tavern-games/manifest.json`
- **Local dev server**: `npm install && npm run dev` → `http://localhost:5175/manifest.json`

---

<a name="русский"></a>
## Русский

Расширение для **Owlbear Rodeo 2.0** в средневековом стиле трактира: **10 мини-игр**, **4 уровня ИИ**, **сетевой PvP с приглашениями**, **смена сложности на лету для ГМа**, **режим зрителя**, **триггеры на объектах карты** и интерфейс **RU/EN**.

### Мини-игры
- **Гвинт** (против Бота или PvP) — карточная дуэль двух фракций (Северные Королевства против Империи Чёрного Солнца): 3 ряда, 2 кристалла жизни (до 2 побед), замена 2 карт, способности лидеров, герои с иммунитетом, шпионы, медики с выбором карты из сброса, прочная связь, боевой дух, сбор, рог командира, казнь, чучело и погода (мороз/мгла/ливень/ясное небо).
- **Шахматы** (против Бота или PvP) — полные легальные ходы, рокировка (с проверкой взятия ладьи и атаки пешек), автопревращение пешки в ферзя, шах, мат и пат. *Текущие ограничения: пока без взятия на проходе, превращения в лёгкую фигуру/ладью, правила 50 ходов и троекратного повторения.*
- **Шашки** (против Бота или PvP) — **русские шашки**: дальнобойные дамки, бой назад для простых шашек, обязательный бой и продолжение серии взятий той же шашкой (в том числе после превращения в дамку).
- **Нарды** (против Бота или PvP) — дубовая доска на 24 пункта, броски 2d6, дубли, бар и вывод шашек (с отдельными кнопками для разных кубиков при снятии с одного пункта).
- **Дурак** (против Бота или PvP) — подкидной дурак (36 карт), открытый козырь рядом с колодой, атака/защита/подкидывание, лимит 5 карт в первом отбое и 6 карт в последующих.
- **Пасьянс «Косынка»** (Соло) — классический карточный пасьянс с автосбором в дом и прокруткой длинных столбцов.
- **Кости Таверны** (против Бота или PvP) — азартная игра в 5 костей до 2000 очков; каждая отложенная кость обязана входить в очковую комбинацию (тройки, 1 или 5).
- **Морской бой** (против Бота или PvP) — сражение флотов 8×8 с запретом касания кораблей (буфер 1 клетка), отслеживанием потопленных кораблей и добиванием подбитых палуб.
- **Пять в ряд** (против Бота или PvP) — гомоку 11×11 с тактическим ИИ.
- **Четыре в ряд** (против Бота или PvP) — сетка 7×6 с минимакс ИИ (альфа-бета отсечение).

### Уровни ИИ и смена сложности для ГМа
Доступны 4 уровня сложности бота:
- **Новичок** (`easy`)
- **Трактирщик** (`medium`)
- **Шуллер** (`sharp`)
- **Гроссмейстер** (`hard`)

Во время партий против бота **ГМ** видит выпадающий список сложности прямо в шапке игрового стола и может менять силу ИИ на лету. Сообщения смены сложности проверяются по списку участников комнаты и принимаются только от роли `GM`.

### PvP, приглашения и идущие партии (режим зрителя)
- **Позвать всех за стол**: отправляет остальным игрокам аккуратную плашку **Принять / Отклонить** (без принудительного открытия модалки) с уникальным ключом комнаты.
- **Идущие партии**: активные матчи отображаются в меню расширения и автоматически очищаются (таймаут 5 минут + сигнал закрытия на `pagehide`).
- **Войти игроком**: для открытых PvP-партий рядом со **Смотреть** отображается кнопка **Войти игроком**.
- **Синхронизация зрителей и гостей**: при подключении гости и зрители запрашивают актуальное состояние партии, поэтому зрители в середине игры и участники случайных PvP-игр (**Дурак**, **Морской бой**) сразу получают точное состояние хоста.

### Триггеры на объектах карты
1. Выделите любой объект/токен на карте (например, стол в таверне или шахматную доску).
2. В меню модуля выберите игру, режим (**Против Бота** или **PvP**) и сложность, затем нажмите **«Привязать игру»** (или ПКМ по объекту → **«Привязать игру таверны»**).
3. При выделении этого объекта (с включённой галочкой **«Открывать при клике»**) или через ПКМ → **«Открыть игру таверны»** сразу откроется игровой стол.

### Ограничение P2P-синхронизации скрытого состояния (Гвинт, Дурак и Морской бой)
Расширения Owlbear Rodeo являются статическими клиентскими приложениями без бэкенд-сервера, поэтому полное состояние партии (включая карты соперника в **Гвинте** / **Дураке** и расположение кораблей в **Морском бое**) передаётся напрямую через `OBR.broadcast` для синхронизации PvP и зрителей. Технически игрок может просмотреть сообщения в инструментах разработчика браузера, поэтому данные игры рассчитаны на дружеские партии за общим столом.

### Подключение
- **GitHub Pages**: `https://Lumen-V.github.io/owlbear-tavern-games/manifest.json`
- **Локально**: `npm install && npm run dev` → `http://localhost:5175/manifest.json`
