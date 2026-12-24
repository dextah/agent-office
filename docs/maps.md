# Maps

Back to the [README](../README.md).

The office is one map the building can be. Under **⚙️ Settings → 🏢 Building → Map**, anyone can change it for everyone, on every floor: to the **🏰 Castle**, to the **🚀 Space station**, to the **🪖 Bunker**, or to a map of your own. Everything that makes the office work comes along: the workers and their terminals, the issues and PR boards, the task queue and its agent, the services board, meetings, the merge gong, the budget and the limits. Workers keep their seats, since every map places the same seats (see [Seats](#seats)), so a map can change while they work.

The office has plenty of its own that a map doesn't (the balcony, the rooftop bar, the garage, the lounge, pictures on the walls). The castle, the station and the bunker each have an elevator of their own in the hall: walk up to it, press **E** and pick a floor (or add a project), and the doors shut and open again on that floor's hall. It goes between the floors only, since a map has no roof or garage. Or go from wherever you are with the floor list in the top-left corner (or **☰ → Floors**), which keeps you on the same spot (or the throne). Each project's hall is dressed in its own colors: the castle's banners and shields, the station's lines of light, the band painted round the bunker's walls.

The floor's pet (the dog, or the cat girl) comes along to every map, with its name, breed and coat. It keeps to the hall's own floor, off the dais and out of the dungeon and the elevator: it lies down here and there about the hall, naps on the floor behind a busy worker's bench, and trots after people. When a worker needs input, it runs to wherever that worker is: beside it in the line, moving up as the line does (or at the foot of the dais, for the ones at the front that stand up on it), or behind its seat if it's still sitting there. On a map of your own it finds its way about by itself, so there's nothing to add to the file.

## The castle

A long stone hall with a timber roof, pillars and pointed arches down both sides, stained glass high in the walls and fire everywhere.

- **The throne.** At the far end, up on a dais, is a throne of iron blades. You arrive on it (if nobody else is sitting there). Walk off, or jump, to get up; **E** at it sits you back down.
- **The line.** A worker that's done, or waiting on you, gets up from its table and comes to stand in line before the throne, the one that has waited longest at the front. From the throne, **E** is for whoever's first in line (its terminal; **P** to prompt it, **O** for its PR, **X** to send it home, as at a desk). Once it's been seen to, it walks back to its seat and the rest shuffle up. There's room for eight: anyone past that waits at their table, jumping, as in the office.
- **The Hand of the King.** He stands at your left. Speak to him (**E** by him, **K** from the throne, or **E** from the throne when nobody's in line) and say what a new worker should do: it runs off to the first free seat at the tables and gets started. Hand him an issue card and he sends someone out for it. A worker the task queue sends comes in through the great doors.
- **The tables.** Two long tables down each side of the hall, benches along them. The workers work at open tomes, whose pages show their terminals. The seats toward the middle of the hall fill first; the ones along the walls come out when they're all taken, as the office's bean bags do.
- **Wear and tear.** Workers here dress as peasants, and the longer one works the more worn out it looks: a beard that grows out and goes from brown to grey to white, down to the floor, dirt and patched clothes, bags under its eyes, a hunch and a slower walk. It's fully spent after 30 minutes of work (`agents.ageMinutes`). Only time spent working counts, over the worker's whole stay, and the office keeps it through a restart.
- **The dungeon.** Send a worker home (**X**) and it doesn't walk out: the **Kingsguard**, on watch down in the dungeon, comes running up the stairs to its seat, says his piece, waits while it packs its things into a box, and marches it off with a hand on its shoulder, down the carpet, down the stairs by the east wall, to a cell. The door swings open, he throws it in, and the door slams. It stays there for good. Everyone ever sent home is kept, and wastes away: thinner and paler by the hour, until after a day it starves to death (☠️ on its name tag) and keels over on the straw. Then it rots, its bones showing through, down to a bare skeleton (💀) half a day later. You can walk down the stairs (behind the rail south of the east tables) and look in on them; the living ones mutter at you now and then. There are 67 seats in the 9 cells, filled round the cells one each: once they're all taken, the oldest are thrown on the heap of bones at the west end. It's the same for workers that go home on their own when their pull request merges, ones another worker sends home, and ones the task queue sends home to make room; a meeting's workers, let go when it's over, still just walk out. Each floor has its own dungeon (kept in the project's `.agent-office/jail.json`).
- **The winch lift** is the elevator: an oak cage under a winch, on the west wall between the hearth and the great doors.
- **The boards** hang on the side walls, with a scribe at a lectern under each of the issues, queue and PR boards (the board agents). The **small council**'s round table, near the dais, is the meeting room: **E** at it calls a meeting, and its easel shows what the meeting writes. The gong is by the dais, and there's ale by the hearth (it works like the office's coffee).

## The space station

A long pressurised deck in orbit: white hull panels and dark plating, ribs overhead, and windows cut through the hull onto space. Outside, the Earth turns below, lit from one side, its cities alight on the dark one; the Moon hangs over the bow, a ringed giant off to port and a red planet to starboard, with the Sun and the Milky Way behind them. There's no day or night up there and no weather: it's the same on every floor at every hour, and the only sunlight is what comes in at the windows.

- **The bridge.** At the forward end, up two steps, under a wall of glass: the captain's chair, with the helm either side of it. You arrive in it (if nobody else is sitting there). **E** at it sits you back down, and the project's name is over the windows.
- **The line.** As in the castle, a worker that's done or waiting on you comes and lines up before the chair, the one that has waited longest at the front, and from the chair **E**, **P**, **O** and **X** are for whoever's first in line.
- **The First Officer** stands at your left. Speak to them (**E** by them, **K** from the chair) and say what a new worker should do: it runs off to the first free seat. A worker the task queue sends comes in through the docking port, aft.
- **The benches.** Two long benches down each side of the deck, where the workers sit at their laptops. The seats toward the middle fill first.
- **The turbolift** is the elevator: a white pod in the port wall, straight across the deck from the airlock.
- **The boards** are displays on the side walls (*Incoming signals* for issues, *Mission queue*, *Docking requests* for pull requests, *Subsystems* for services), a board agent at a console under each of the first three. The **briefing table**, aft on the starboard side, is the meeting room, with its display on a stand beside it. The merge gong is by the bridge, there's a drinks dispenser aft (the coffee), and a holo-table in the middle of the deck with the Earth turning over it.
- **The airlock.** Send a worker home (**X**) and **Security**, on watch by the airlock in the starboard wall, comes for it, says its piece, waits while it packs its box, and marches it across the deck. The inner door slides up, it's shoved through, and the door comes down behind it: you can see it through the porthole, under the red lights. Then the outer hatch parts and it's blown out into space, tumbling, box and all. **Stand at one of the two big observation windows either side of the airlock to watch it go.** It doesn't come back: everyone ever ejected is still out there, adrift, each off on a heading of its own and turning over as it goes, quickly at first and slower by the hour, out to about 40 m. They waste away as the castle's prisoners do: thinner for an hour until the air's gone (☠️ on its name tag), then down to a skeleton (💀) over the next twelve. The latest 30 are still to be seen; the ones from before them have drifted out of sight. It's the same for workers that go home on their own when their pull request merges, ones another worker sends home, and ones the task queue sends home to make room; a meeting's workers still just walk out of the docking port. Each floor has its own, and it's the same list the castle's dungeon keeps (the project's `.agent-office/jail.json`): change the building from the station to the castle and the ones adrift are in the cells.

## The bunker

A command bunker deep underground: a low vault of poured concrete on steel ribs, heating pipes, a cable tray and a ventilation duct along the ceiling, caged lamps down the hall and fluorescent light over the boards, warning stripes along the foot of the walls, and steel shutters rolled down on whatever's in the stores. There are no windows, no weather and no time of day. Its look comes from the bunker in [Panzerplatte's fork](https://github.com/Panzerplatte/agent-office).

- **The command desk.** At the far end, on a step up, under the plan of operations and the project's name: an officer's steel desk with your chair behind it. You arrive in it (if nobody else is sitting there), and **E** at it sits you back down.
- **The line.** As in the castle, a worker that's done or waiting on you gets up and falls in before the desk, the one that has waited longest at the front, and from the chair **E**, **P**, **O** and **X** are for whoever's first in line.
- **The Duty Officer** stands at your left. Speak to them (**E** by them, **K** from the chair) and say what a new worker should do: it runs off to the first free seat. A worker the task queue sends comes in past the blast door.
- **The workbenches.** Two long plank workbenches down each side of the hall, where the workers sit at their laptops. The seats toward the middle fill first.
- **The freight lift** is the elevator: riveted plate and warning stripes on the east wall, between the workbenches and the war room. Its doors part up and down.
- **The boards** are displays in steel cases on the side walls (*Field reports* for issues, *Standing orders* for the queue, *Awaiting clearance* for pull requests, *Generators* for services), a board agent at a lectern beside each of the first three. The **war room**, by the door on the east side, is the meeting room: a round map table with folding chairs, its board on an easel. The merge gong is by the command desk, and the field kitchen on the west wall has the coffee.
- **The blast door.** The one way in, under the neon sign: riveted steel that goes up into the wall for anyone who comes up to it, and down again behind them. Send a worker home (**X**) and the **Sentry**, on watch by the door, comes for it, has a word while it packs its box, and marches it out through the door and up the tunnel to the surface. Nobody's kept: there's no dungeon here, and no airlock.

## Maps of your own

A map is plain JSON. Put a file in the office's `.agent-office/maps/` folder: `~/agent-office/.agent-office/maps/` for an office started without a project, or `<dir>/.agent-office/maps/` for `agent-office <dir>`. It's read whenever someone opens ⚙️ Settings or joins, so there's nothing to restart: open Settings and it's in the list. A map that won't load is listed with why.

The easy way is to start from the castle and change only what you want. This one moves the issues board, and the Issues agent's lectern under it, three bays down the west wall, and makes the line shorter:

```json
{
  "id": "my-hall",
  "name": "My hall",
  "extends": "castle",
  "boards": { "issues": { "z": 3 } },
  "stations": { "issues": { "z": 3 } },
  "lineup": { "count": 5 }
}
```

`extends` fills in everything you leave out from the map you name. Objects are merged key by key (so `boards.issues.z` changes one number of one board), and lists replace the whole list (give `tables` or `props` and they're all yours). `null` takes away one of the optional parts (`"herald": null`: no Hand of the King). A map can extend another map of your own, a few deep. The office itself is built in code, so it can't be extended; extend `castle`, `station` or `bunker` instead.

The station works the same way. This one has a quieter crew: no First Officer, a shorter line, and Security politer about it.

```json
{
  "id": "outpost",
  "name": "The outpost",
  "icon": "🛰️",
  "extends": "station",
  "herald": null,
  "lineup": { "count": 4 },
  "sendHome": {
    "steps": [
      { "do": "fetch", "run": false },
      { "do": "pack" },
      { "do": "say", "who": "escort", "text": "This way, please. Watch your step." },
      { "do": "walk", "to": "airlock" },
      { "do": "eject" },
      { "do": "return" }
    ]
  }
}
```

To change the lists (move a pillar, resize the hall and everything in it), start from a copy of the whole map instead: [`docs/maps/castle.json`](maps/castle.json) is the castle, as a map of your own called *My castle*, [`docs/maps/station.json`](maps/station.json) the station, as *My station*, and [`docs/maps/bunker.json`](maps/bunker.json) the bunker, as *My bunker*. Copy one into the folder and it's in Settings; change what you like from there.

Or write one from nothing. This is about the least a map can be: a hall, a door, tables to seat 32, the board agents, a meeting table and the four boards. Everything else (the throne, the line, the herald, the props) is optional:

```json
{
  "id": "barn",
  "name": "The barn",
  "icon": "🐄",
  "style": "castle",
  "hall": { "width": 20, "length": 30, "height": 8 },
  "door": { "x": 0, "z": 13.6 },
  "tables": [
    { "name": "West table", "x": -5, "z": 0, "length": 12, "seats": 5 },
    { "name": "Middle table", "x": 0, "z": -2, "length": 10, "seats": 6 },
    { "name": "East table", "x": 5, "z": 0, "length": 12, "seats": 5 }
  ],
  "stations": {
    "issues": { "x": -8.6, "z": -11, "rotY": -1.5708 },
    "queue": { "x": -8.6, "z": 9, "rotY": -1.5708 },
    "pulls": { "x": 8.6, "z": -11, "rotY": 1.5708 }
  },
  "council": { "x": 0, "z": -11, "rotY": 0 },
  "boards": {
    "issues": { "x": -9.92, "y": 3, "z": -6, "rotY": 1.5708, "width": 4, "height": 2.4 },
    "queue": { "x": -9.92, "y": 3, "z": 5, "rotY": 1.5708, "width": 4, "height": 2.4 },
    "pulls": { "x": 9.92, "y": 3, "z": -6, "rotY": -1.5708, "width": 4, "height": 2.4 },
    "services": { "x": 9.92, "y": 3, "z": 5, "rotY": -1.5708, "width": 4, "height": 2.4 }
  },
  "props": [{ "kind": "brazier", "x": 0, "z": 6, "light": true }]
}
```

The folder's first 24 files are read, up to 256 KB each, and a map can have up to 40 tables, 12 seats a side and 400 props.

Units are meters. The hall runs from `x = -width/2` (west) to `width/2` (east) and from `z = -length/2` (north) to `length/2` (south); `y` is up. Angles (`rotY`) are in radians: `0` faces south (+z), `π/2` (1.5708) east, `π` north and `-π/2` west. Put the boards on the inside of a wall (`±(width/2 - 0.08)`), facing into the hall.

### When a map breaks

A map that won't load (bad JSON, something outside the hall, too few seats, a prop reaching over the walls…) is listed in Settings in red, with the reason, and can't be picked. If it's the one the building is on, the building goes back to the office, for everyone, with a note saying why, and comes back to your map by itself once the file loads again. The folder is read again when someone opens Settings or joins. To put the building back to the office by hand, pick 🏢 Office in Settings, or delete `.agent-office/map.json`.

### What a map has

| Field | What it is |
| --- | --- |
| `id` | Lowercase letters, digits and dashes, up to 40. The building's pick is saved by it. **Required.** |
| `name`, `icon`, `description` | What Settings shows. `name` is **required**. |
| `extends` | Another map's `id` to start from. |
| `style` | Which builder puts it up: `"castle"` (a stone hall), `"station"` (a space station) or `"bunker"` (a concrete vault underground). Each has props of its own (see [Props](#props)); a castle can have a dungeon, a station an airlock, a bunker neither. **Required.** |
| `hall` | `{ width, length, height }`: the room (8 to 110 m either way), and how high its walls are (4 to 40 m). **Required.** |
| `spawn` | `{ x, z, rotY }`: where you stand when you arrive and the throne's taken. Without it, at the door, facing the middle. |
| `door` | `{ x, z }`: just inside the way in and out. The doorway goes in the nearest wall; workers come in and go home through it. **Required.** |
| `throne` | `{ x, z, rotY, dais: { width, depth, height, steps }, label }`: your seat, on a dais that runs 2.4 m in front of it and the rest behind, with `steps` (up to 10) down its front. Without a `dais` it's 8 m by 4.5 m and 0.9 m high, with 3 steps. `label` is what its hint says (`👑 Throne`). Optional. |
| `herald` | `{ x, z, rotY, name, says, ask, button }`: who sends out new workers. `says` goes under their name, `ask` in the box you type in, and `button` on the button. Optional. |
| `lineup` | `{ x, z, rotY, step: [dx, dz], count }`: the first spot in line, and each next one `step` further on, all facing `rotY`. Optional. |
| `tables` | `[{ x, z, length, seats, width?, rotY?, sides?, name? }]`: where the workers sit. `seats` is per side (1 to 12); `width` is 1.4 m unless you say; `sides` is `"both"` (the default), `"inner"` or `"outer"`; `rotY` 0 runs the table along z. **Required.** |
| `stations` | `{ issues, queue, pulls }`, each `{ x, z, rotY }`: the board agents' lecterns. The agent stands 0.55 m from its lectern the way `rotY` points (toward the wall, usually) and faces back across it into the hall. **Required.** |
| `council` | `{ x, z, rotY }`: the meeting table. Five chairs go round it, the head of the table at `rotY`'s side, and its easel 3.1 m behind the other way. The table is 2.6 m across and the chairs are 1.7 m out from its middle, so leave about 2.3 m clear round it (3.5 m on the easel's side). **Required.** |
| `boards` | `{ issues, queue, pulls, services }`, each `{ x, y, z, rotY, width, height, label? }`: the boards on the walls, `rotY` the way each faces. **Required.** |
| `props` | `[{ kind, x, z, … }]`: everything else, from the list below. |
| `agents` | `{ outfit: "peasant" \| "none", ageMinutes }`: how the workers dress, and how many minutes of work until they look spent (`0`, the default: never). |
| `palette` | CSS colors: a castle's `{ stone, floor, carpet, wood, trim }`, a station's `{ hull, deck, panel, metal, glow }`, a bunker's `{ concrete, floor, steel, wood, hazard }`. The castle's banners and shields, the station's lines of light and the band round the bunker's walls take each floor's own color. |
| `dungeon` | A dungeon under the hall, on a castle: see [The dungeon](#the-dungeon). Optional (`null` takes the castle's away). |
| `airlock` | An airlock in a wall, on a station: see [The airlock](#the-airlock). Optional (`null` takes the station's away, and its `sendHome` has to go with it). |
| `elevator` | An elevator to the other floors, in the hall: see [The elevator](#the-elevator). Optional (`null` takes away the one a map it extends has). |
| `sendHome` | What happens to a worker sent home: see [Sending workers home](#sending-workers-home). Without it (or `null`), it packs up and walks out of the door. |

### Seats

Every map has the same seats, by id, so that the server, the task queue, meetings and saved workers work on any of them: 16 regular seats (`desk-1` to `desk-16`), 4 for the office's back office (`desk-17` to `desk-20`, only sat at once that floor's back office is built out that far), 12 more that come out once those are taken (`beanbag-1` to `beanbag-12`), the three board agents' places and the five meeting chairs. The tables' seats are handed out in order: first the side of every table toward the middle of the hall (its inner side), table by table in the order they're listed, then their other sides the same way. Along a table they go from one end to the other, north to south for one that runs along z. So `desk-1` is the first seat on the first table's inner side, and a map's tables must seat at least 32 between them; any seats past that are just bench.

### Props

A castle's:

| `kind` | What it is |
| --- | --- |
| `pillar` | A stone pillar, floor to roof. Pillars in a row (the same `x`, up to 9 m apart) get pointed arches between them. `scale` widens it. |
| `torch` | A torch in an iron sconce, `y` up a wall or pillar, burning toward `rotY`. |
| `brazier` | A fire in an iron bowl on legs. |
| `chandelier` | A ring of candles hanging from the roof at `y`. |
| `banner` | A banner hanging on a wall, its top at `y`, `width` by `height`, facing `rotY`. One 3 m wide or more is the great banner, with the project's name on it. |
| `window` | A tall pointed stained-glass window, its sill at `y`, `width` by `height`. |
| `rose` | A round stained-glass window, its middle at `y`, `width` across. |
| `carpet` | A carpet runner, `width` by `length` along `rotY`. |
| `statue` | A stone knight on a plinth. |
| `armor` | A suit of armour with a halberd. |
| `shield` | A shield and crossed swords, hung at `y`. |
| `hearth` | A fireplace against a wall, `width` wide, facing `rotY`. |
| `gong` | The merge gong (one at most). |
| `cask` | Casks of ale: **E** for a drink that perks you up, like the office's coffee. |
| `table` | A table with nothing to sit at, `width` by `length`. |
| `candles` | A tall iron candle stand. |

Give a `torch`, `brazier` or `hearth` `"light": true` and it lights the room for real (the first eight do; the rest glow). What stands on the floor is walked round by the workers and bumped into by you; what hangs on a wall isn't in the way.

A station's:

| `kind` | What it is |
| --- | --- |
| `viewport` | A window cut through the wall it's on (within 1 m of one), its sill at `y`, `width` by `height`: space shows through it. 1.1 m up, 5 m by 3.6 m unless you say. It needs 0.6 m of wall over it, at each end of its wall, and between it and the next thing cut through that wall (another viewport, the way in, the airlock). One over 5.2 m wide is glazed in two lights, over 7 m in three. |
| `rib` | A rib of the hull across the hall at `z`: a column up each long wall, a beam across the ceiling between them. |
| `lamp` | A light pod hanging from the ceiling down to `y`. |
| `strip` | A strip of light let into the deck, `width` by `length` along `rotY`, in the floor's color. |
| `screen` | A display on a wall, its middle at `y`, `width` by `height`, facing `rotY`. |
| `hologram` | A round holo-table, a globe turning over it. |
| `planter` | A hydroponics planter, `width` wide. |
| `crate` | Cargo crates. |
| `gong` | The merge gong (one at most). |
| `dispenser` | A drinks dispenser: **E** for a cup that perks you up, like the office's coffee. |
| `table` | A console table with nothing to sit at, `width` by `length`. |

Give a `lamp` `"light": true` and it lights the deck for real (the first six do; the rest glow).

A bunker's:

| `kind` | What it is |
| --- | --- |
| `rib` | A steel rib across the hall at `z`, up round the vault from one long wall to the other. |
| `lamp` | A bulb in a wire cage, hanging from the ceiling at `y`. |
| `tube` | A pair of fluorescent tubes, `length` long along `rotY`, hanging at `y`. |
| `pipes`, `tray`, `duct` | Two pipes, a tray of cables or a ventilation duct along the ceiling at `y`, `length` along `rotY`. |
| `fan` | A fan turning in a wall, its middle at `y`, facing `rotY`. |
| `shutter` | A steel shutter rolled down on a wall, from `y` up, `width` by `height`, facing `rotY`. |
| `line` | A line painted on the floor, `length` along `rotY`, in `color`. |
| `hazard` | Warning stripes painted on the floor, `width` by `length` along `rotY`. |
| `neon` | A neon sign on a wall, its middle at `y`, saying `text` (up to 9 letters; `BUNKER` unless you say). |
| `sign` | A yellow warning sign on a wall, its middle at `y`, saying `text` (a `/` starts a new line). |
| `map` | A plan of operations on a wall, its middle at `y`, `width` by `height`. |
| `sandbags` | A wall of sandbags, `width` long and `height` high. |
| `crates`, `drum`, `jerrycans`, `tins` | Supply crates, an oil drum (in `color`), a pair of jerrycans, a stack of steel tins. |
| `extinguisher` | A fire point. |
| `workbench` | A workbench against a wall, a board of tools over it. |
| `radio` | A field radio on a crate. |
| `gong` | The merge gong (one at most). |
| `stove` | A camp stove with a pot on: **E** for a mug that perks you up, like the office's coffee. |
| `desk` | An officer's steel desk, `width` wide, its sitter behind it (away from `rotY`). |
| `table` | A workbench with nothing to sit at, `width` by `length`. |

Give a `lamp` `"light": true` and it lights the hall for real (the first eight do; the rest glow).

### The dungeon

`dungeon` digs a vault under the hall: `{ x, z, width, length, depth, stairs, cells, pillars, torches, ossuary }`. It has to be under the hall (0.2 m in from its walls), its floor `depth` meters below the hall's (2.6 to 20). Its ceiling is the underside of the hall's floor.

| Field | What it is |
| --- | --- |
| `x`, `z`, `width`, `length`, `depth` | The vault: its middle, its size (`width` along x, `length` along z), and how far down it goes. **Required.** |
| `stairs` | `{ x, z, rotY, width }`: the middle of the top step's edge, and the way down (`rotY`, a quarter turn: `0` goes down toward +z). A hole opens in the hall's floor over them, with a stone rail round three sides. They go down 0.34 m a step, a step no more than 0.24 m high, until they reach the vault's floor, so the deeper the vault, the longer they are: they have to fit in it, and come up clear of the tables and props. A low wall runs down whichever side isn't against the vault's wall. `width` is 2.2 m unless you say. **Required.** |
| `cells` | `[{ x, z, rotY, width, depth }]`: each cell's front (the middle of its bars), the way its bars face (`rotY`, a quarter turn, out into the vault), how wide it is across the bars (2 to 12 m) and how deep behind them (1.8 to 10 m). A barred door in the middle of the bars; walls between cells, and at the back unless that's the vault's wall. Prisoners sit along its back wall, then down its sides, about 1.15 m apart. Up to 40. **Required.** |
| `pillars` | `[{ x, z }]`: stone pillars holding the vault up. |
| `torches` | `[{ x, z, rotY }]`: torches on its walls or pillars, burning toward `rotY`. While you're down there, the hall's lit fires light the torches nearest you instead. |
| `ossuary` | `{ x, z }`: where the heap of bones goes once every seat in every cell has been taken. |

### The airlock

`airlock` is `{ x, z }`: a spot just inside its inner door. Like the way in, it goes in the nearest wall: a door with a porthole in it, 2 m wide, a chamber 3.6 m long sticking out of the hull beyond, and an outer hatch at the end of that. It can't share a stretch of wall with the way in or a viewport, and the spot 1.5 m in front of its door has to be clear. Put a `viewport` either side of it, to watch from.

A worker whose `sendHome` script has an `eject` step is blown out of it, and kept: it drifts off from the hatch on a heading of its own, well to one side of the airlock or the other so it shows from the window that side, and wastes away over `sendHome.starveHours` and `rotHours` as a prisoner does (the station's are `1` and `12`).

### The elevator

`elevator` is `{ x, z, rotY, label }`, on a map in any style: a shaft standing in the hall that people walk up to and ride to the same spot on another floor.

| Field | What it is |
| --- | --- |
| `x`, `z` | The middle of the shaft, which is 2.6 m across and 2.4 m deep (and 3.4 m high). Against a wall, that's 1.2 m in from it. **Required.** |
| `rotY` | The way its doors face, a quarter turn: `0` (the default), `1.5708`, `3.1416` or `-1.5708`. |
| `label` | What the sign over its doors says, up to 40 letters (`🛗 Elevator`). The floor's name goes under it. |

It has to stand in the hall, clear of the tables, the props, the dais, the dungeon stairs, the boards, the door and anything cut through the wall behind it, with 1.4 m clear in front of its doors. Workers walk round it. This castle has its lift further up the hall:

```json
{
  "id": "castle-lift",
  "name": "The castle, its lift moved",
  "extends": "castle",
  "elevator": { "x": -11.8, "z": 9, "rotY": 1.5708, "label": "🛗 The royal lift" }
}
```

A map that `extends` one with an elevator has it too, in the same place. If you don't say anything about it and your map has something of its own standing there, your map loads without one. A map without an elevator goes between floors by the floor list.

### Sending workers home

`sendHome` is a script: the `steps` a worker sent home goes through, one after another, and an `escort` who comes for it. The castle's is:

```json
{
  "id": "castle-script",
  "name": "The castle's script",
  "extends": "castle",
  "sendHome": {
    "escort": { "name": "Kingsguard", "post": { "x": 6.3, "z": 21.8, "rotY": -1.5708, "below": true }, "color": "#8e1b1b" },
    "steps": [
      { "do": "fetch" },
      { "do": "say", "who": "escort", "text": ["By order of the crown, you’re coming with me.", "Up. The dungeon’s waiting."] },
      { "do": "pack" },
      { "do": "say", "text": ["🙏 Mercy, my liege!", "😰 But my pull request…"] },
      { "do": "walk", "to": "cell" },
      { "do": "jail" },
      { "do": "say", "who": "escort", "text": "🔒 Rot in there." },
      { "do": "return" }
    ],
    "starveHours": 24,
    "rotHours": 12
  }
}
```

| Step | What it does |
| --- | --- |
| `{ "do": "pack" }` | It packs its things into a box at its seat, and its laptop (or tome) shuts. |
| `{ "do": "fetch", "run": false }` | The escort comes from its post to the worker, at a run (or a walk, with `"run": false`), and stands by it. |
| `{ "do": "say", "who": "escort", "text": […] }` | The worker (or with `"who": "escort"`, the escort) says something over its head: `text` is one line, or a list to pick one from at random. |
| `{ "do": "walk", "to": …, "run": true }` | The worker gets up and walks somewhere, the escort marching it along with a hand on its shoulder if it has fetched it. `to` is `"door"` (out through the doors), `"stairs"` (the top of the dungeon stairs), `"dungeon"` (the foot of them), `"cell"` (its own cell's door), `"airlock"` (in front of the airlock's inner door), `"post"` (the escort's post), or `{ "x", "z", "below" }` (a spot in the hall, or with `"below": true`, in the dungeon). Up and down the stairs as it needs to. |
| `{ "do": "jail" }` | It's thrown into its cell and locked in, for good. Needs a `dungeon`. |
| `{ "do": "eject" }` | It's shoved into the airlock (walked to it first, if the script hasn't), the inner door comes down behind it, the lights go red, and the outer hatch blows it out into space, for good. One at a time: anyone else waits their turn at the door. Needs an `airlock`. |
| `{ "do": "leave" }` | It shrinks away, gone, wherever it is. |
| `{ "do": "wait", "seconds": 2 }` | A pause (up to 30 s). |
| `{ "do": "return" }` | The escort walks back to its post. |

Once it's jailed, ejected or gone, only the escort's steps can follow. A script that ends with the worker still standing about sees it shrink away, and an escort not sent back walks back by itself. Up to 30 steps. With a `jail` or an `eject` step, everyone sent home on this map is kept by the office (see [the dungeon](#the-castle) and [the airlock](#the-space-station)) and wastes away: thinner till it starves to death after `starveHours` (24 unless you say), then rotting to the bone over `rotHours` more (12). Try `"starveHours": 0.05` to watch it happen in three minutes.

`escort` is `{ name, post: { x, z, rotY, below }, color }`: who comes for workers, where they keep watch (down in the dungeon, with `"below": true`) and the color of their surcoat. A map that extends the castle and moves the escort up into the hall has to say `"below": false`, since objects are merged. If more than one worker is sent home at once, up to three more like them come out to help, and go back in afterwards.

A map without a dungeon can still have a script: a guard who walks each worker to the door, say.

```json
{
  "id": "walked-out",
  "name": "Walked out",
  "extends": "castle",
  "dungeon": null,
  "sendHome": {
    "escort": { "name": "Steward", "post": { "x": -3, "z": 26, "rotY": 0, "below": false }, "color": "#1f4d3a" },
    "steps": [{ "do": "fetch", "run": false }, { "do": "pack" }, { "do": "say", "who": "escort", "text": "This way, please." }, { "do": "walk", "to": "door" }, { "do": "leave" }, { "do": "return" }]
  }
}
```

### What it can't do (yet)

- A castle's arches only join pillars in a row along z, and its roof's trusses run across x, as a station's and a bunker's ribs do, and a bunker's vault springs from the walls along z: a hall is long along z.
- To resize the castle, the station or the bunker, change its props too: `extends` can't move a list's items one by one, so start from [`castle.json`](maps/castle.json), [`station.json`](maps/station.json) or [`bunker.json`](maps/bunker.json).
- The workers' looks are the office's or the peasant's. They work at tomes in a castle, and at laptops on a station or in a bunker.
- A station has one airlock and no dungeon, a castle a dungeon and no airlock, and a bunker neither: its workers go home through the door.
- What's outside a station's windows (the Earth, the Moon, the planets and where the Sun is) is the same for every station.

## Adding to the code

- **The model** is in [`src/shared/maps/`](../src/shared/maps): `types.ts` is the schema, `index.ts` checks a config and works out its plan (every seat, the line, the tables and the meeting table with what was left out filled in, the boards and what's in the way for walking round), `props.ts` has the castle's props, the floor each takes and how high it reaches (`station-props.ts`, the station's; `bunker-props.ts`, the bunker's), and `castle.ts`, `station.ts` and `bunker.ts` are the castle, the station and the bunker ([`docs/maps/castle.json`](maps/castle.json), [`station.json`](maps/station.json) and [`bunker.json`](maps/bunker.json) are written from them: `UPDATE_CASTLE_JSON=1 node --import tsx --test tests/maps.test.ts`). The server keeps the building's pick in `.agent-office/map.json` ([`src/server/maps.ts`](../src/server/maps.ts)) and checks where people sit against the map.
- **A new prop kind** is its name in its style's kinds (`PROP_KINDS` in `props.ts` for a castle, `STATION_PROP_KINDS` in `station-props.ts` for a station, `BUNKER_PROP_KINDS` in `bunker-props.ts` for a bunker), the floor it takes and how high it reaches beside them, and how it looks in the style's builder's `PROPS` table ([`src/client/world/castle/props.ts`](../src/client/world/castle/props.ts), [`src/client/world/station/props.ts`](../src/client/world/station/props.ts), [`src/client/world/bunker/props.ts`](../src/client/world/bunker/props.ts)), which won't compile without it.
- **The station** is built in [`src/client/world/station/`](../src/client/world/station): `shell.ts` (the deck, the hull and what's cut through it, from the plan's `openings`), `airlock.ts`, `seats.ts`, `boards.ts`, `props.ts`, `people.ts`, and `space.ts` with `planets.ts` for what's outside. Space is drawn first, behind everything and without depth, and rides along with your eye; a curtain round it hides the office's own sky.
- **The elevator** is checked in [`src/shared/maps/elevator.ts`](../src/shared/maps/elevator.ts) and works in [`src/client/world/lift.ts`](../src/client/world/lift.ts) (the shaft, the doors, the signs); each style's `elevator.ts` dresses it. Riding it is the office's elevator's trip, in [`src/client/core/travel.ts`](../src/client/core/travel.ts).
- **The bunker** is built in [`src/client/world/bunker/`](../src/client/world/bunker): `shell.ts` (the slab, the walls, the vault and the blast door), `overhead.ts` (ribs, pipes, lamps), `seats.ts`, `boards.ts`, `people.ts`, `props.ts` with `clutter.ts`, `workshop.ts` and `signs.ts`, and `textures.ts` for the pictures on it all. The look is ported from Panzerplatte's fork.
- **A new style** is its name in `MAP_STYLES`, its props in `STYLE_PROPS` (`shared/maps/index.ts`), and a builder in [`src/client/world/styles.ts`](../src/client/world/styles.ts) that turns a plan into a `World` ([`src/client/world/world.ts`](../src/client/world/world.ts)): a scene group, colliders, what can be used, a view for every seat, the four boards, a walk grid, the ways in and out, its room (wall thickness, roofed or not), and optionally a gong, the meeting's board, a herald, a dungeon, an airlock or an elevator, how it sounds, how it's lit (`mood`) and `dispose`. [`src/client/core/worlds.ts`](../src/client/core/worlds.ts), which puts it up, needs nothing else. The plan puts the seats, lecterns, meeting chairs and throne where the castle's furniture has them (a bench 0.85 m out from each place at a table, and so on), and that's what the workers walk round, so a new style builds its furniture there.
- **Workers walking about** (lining up, coming back, running to their seats) is [`src/client/world/court.ts`](../src/client/world/court.ts), for any map other than the office.
- **The dungeon and sending workers home**: [`src/shared/maps/dungeon.ts`](../src/shared/maps/dungeon.ts) checks a map's `dungeon` and `sendHome`, works out the vault, the stairs and the cells' seats, how far a prisoner has wasted away (`wasting`) and the way between the hall and the dungeon (`levelRoute`). The client builds it in [`src/client/world/dungeon.ts`](../src/client/world/dungeon.ts), acts a script out in [`src/client/features/workers/sendhome.ts`](../src/client/features/workers/sendhome.ts) and shows the prisoners in [`src/client/features/workers/jail.ts`](../src/client/features/workers/jail.ts); the server keeps each floor's prisoners in `.agent-office/jail.json` ([`src/server/jail.ts`](../src/server/jail.ts)) and hands them out with the `worker.remove` that took them away. **A new kind of step** is its name in `SEND_HOME_STEPS`, its checking in `planSendHome`, and its `begin` and `tick` in `features/workers/sendhome.ts`; one with much to act out has a file of its own beside it (`lockup.ts` for `jail`, `eject.ts` for `eject`).
- **The airlock and whoever's adrift**: [`src/shared/maps/airlock.ts`](../src/shared/maps/airlock.ts) checks a map's `airlock`, works out what's cut through a station's walls (`wallOpenings`) and where someone ejected has drifted to by now (`adrift`, from their id and when they went, so every browser agrees). The client shows them in [`src/client/features/workers/adrift.ts`](../src/client/features/workers/adrift.ts), from the same list the dungeon's prisoners are kept in.
