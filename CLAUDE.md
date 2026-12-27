# KSZP at dusk: working notes

## What Brooks asked for

It is a joke, name included, and it is Christmas themed. It should look **photorealistic**, so the joke lands harder.

- Santa Paula Airport, in enough detail that you can tell where you are.
- You ride a **Onewheel** with the arrow keys, holding a light beer, stumbling around drunk.
- Empty light-beer cans everywhere, in various states of crumpled: taxiways, grass, around the hangars.
- **Golf carts** drive around and you have to dodge them.
- Get close to **people** and they throw a beer can at you.
- Some hangars open.
- Dusk, sunset. Moonlight too if that is what it takes: **the taxiway markings must be readable**.
- Stearmans doing buzz passes, a J-3 Cub, low-level Pitts aerobatics.
- Hosted on GitHub Pages from this repo.

He asked for Busch Light cans. The plan here is an original silver light-beer can (working name "Tailwind Light", windsock and sunburst label), on the ground and in your hand, not the real brand's artwork.

## House style, from the other sims

Static ES modules, no build step, no runtime dependencies, three.js r188 in `vendor/` (minified with esbuild, every name kept), `serve.mjs` for local use, `.nojekyll`, Pages from the root of `main`. The version in the corner (`#version` in `index.html`, linked to the commit history) is major.minor.patch, the same as in `package.json` and as `data-version` on the `<html>` tag, which goes on the end of every file's address so browsers never run an old copy. All three must match, or pages think they are out of date. A new file in `src/` goes in the list at the top of `index.html`. Change both in every commit: patch for fixes, minor for new things, major for a big overhaul. Use relative URLs only, since Pages serves this under `/kszp-kids/`. `src/airframe.js` and `src/pitts.js` are copied unchanged from `../arresti-roll-simulator`; both are in metres with x right, y up, nose toward -z. The Stearman and Cub should be built from the same `airframe.js` parts. That repo's `src/sound.js` and `src/scenery.js` are worth reading too.

## State

Done: real footprints, aprons, taxi lines and roads from OpenStreetMap (`src/map.js`, ODbL, credit required on the page); hangars, cafe, mountains, wires, lights (`src/airport.js`); cans with crunch and kick (`src/cans.js`); board, legs, arm and can (`src/rider.js`); eight golf carts that plan routes, race, knock you off, and flip you off when you pass too close (`src/carts.js`), and that tumble, throw their people out as ragdolls, spill beer and catch fire when you ram them, on hand-written Verlet physics (`src/wreck.js`); one Pitts flying the closed routine with smoke (`src/aerobatics.js`); sips that make you drunker (`src/main.js`); random starting places; key hints (`src/hints.js`); clicking or tapping things to use them (`src/reach.js`); phone buttons and tilt steering (`src/tilt.js`); a cart that tips onto two wheels, balances, drops back, or flips and blacks you out (`src/tip.js`); blackouts that wake you on a roof, in the riverbed, on another cart or in a Santa suit (`wake()` in `src/main.js`, `?wake=`), driving off the roof as a ragdoll with the camera in your head, then a longer blackout (`makeFall()` in `src/wreck.js`), with a police report to share (`src/report.js`, drawn on the page, nothing uploaded); the Pitts buzzing you when you give the finger (`buzz` in `src/aerobatics.js`); people lobbing beers at you, and diving, panicking, sidestepping or flipping you off when you drive at them, then going over as ragdolls if you hit them (`src/people.js`); crowds in the open hangars who turn to look and sometimes flip you off (`src/people.js`); people on the taxiway flying RC airplanes over the runway (`src/rc.js`); Santa in the wrong traffic pattern dropping presents (`src/santa.js`); airport management and the sobriety test (`src/karen.js`); radio calls as subtitles that slur as you drink (`src/radio.js`); a lighter version for phones and resolution that drops when frames are slow (`src/quality.js`, `?lite=1` or `?lite=0` to force it). A big blue pickup with a crosshair grille, a tall blue cap over the bed and no maker's badges (after Brooks's photo), crawling along the taxiway and through the hangar rows; it waits for what is in its way, for a while, and shoves carts that do not move (`src/truck.js`, `TOUR` is its round). Pete, the only one of him, on a red mower, really cutting the long grass in stripes; get within 4.5 m or hit him and it says "You got too close to Pete. You shouldn't have done that." while he stops and stares (`src/pete.js`, `MOWN` in `src/airport.js`). A map in the corner that opens to the whole field with a list of who is where doing what (`src/minimap.js`). Multiplayer (`src/party.js`, `src/net.js`, `src/reply.js`): HOST makes a link to text; the buddy texts a reply back; tapping it connects the two phones over WebRTC. Brooks wants it phone to phone, with no matchmaker or game server; the only outside help is STUN, to look up a phone's own address. One link per buddy, up to eight players, everybody connected to the host, who drives the white carts (white is always an NPC; players have colors, a glow and a name). Textures are drawn in code, not scanned. The cafe's building is a guess.

Brooks decided on December 25, 2026, and this overrides the plan below: always golden hour, no dusk or moonlight; the sun due west; the only sound is cans crunching, no motors and no music (he tried a hummed power ballad and dropped it; a button and M mute); one Pitts, flying, none parked; runway with thick white dashes and 4 and 22 at its ends; yellow lines on taxiways and hangar rows; fewer cans, for speed; Enter gives the finger, T toggles drunk, space blacks you out and moves you; you start in a golf cart, and C swaps between it and the Onewheel; the cart has a cup holder with a beer in it, and B drinks from it; in the cart Z pops a zin (the tin is an invented one), which saturates the colors and speeds you and the world up for 60 seconds, then wears off over 30, and three in quick succession invert the colors and make strange things happen for 25 seconds (`trip` in `src/main.js`); sips make you drunk, zins make you drunk faster. On December 26 he had it take about three times as long to get drunk, then longer again (sip .014, zin .024, beer to the head .008 of what is left), and had the wrapping-paper jousting removed, and had zins stop popping by themselves (sips still do). Catching beers was built and then removed at his request: they only hit you or miss.

Still to do: Stearmans and Cub, riding by itself, chase view, scanned textures.

## The airport

Published facts (AirNav, Wikipedia, santapaulaairport.com, Air & Space magazine):

- Runway 4/22, 2,665 x 60 ft asphalt, basic markings, displaced thresholds 148 ft (4) and 225 ft (22). No runway lights, beacon or tower.
- Left traffic for 22, right for 4, so the pattern is always on the river side.
- Helipad 60 x 60 ft, midfield, south side. Windsock near the end of Runway 22; there is a segmented circle.
- Hangars on the northwest side: about 109, in angled rows, plain outside. Eight were original, from around 1930.
- Santa Clara riverbed right beside the field, groves beyond, 2,200 ft South Mountain about 1 nm south. Highway 126 and the town are to the north and northwest.
- A cafe and the Aviation Museum of Santa Paula are on the field.

Checked against the USGS aerial on December 25, 2026: runway end markings, grass islands, end loops, hangar rows and roof colors, and the riverbed (`src/river.js`, after Brooks's dry-season photo). He said the grass, the runway ends and the riverbed matter most. Still by eye: fuel island, segmented circle, which building is the cafe.

Sunset is the gift: in late December the sun goes down about 6 degrees right of the Runway 22 heading.

## Design for the rest

**Photorealism.** This decides the order of work: get one 30 m patch of taxiway, cans and hangar front looking real before spreading it over the field. Scanned CC0 textures (asphalt, dry grass, corrugated metal, concrete; Poly Haven or ambientCG, credited in the README, 1K to 2K, kept in the repo). Physical materials throughout: `airframe.js` uses MeshPhongMaterial, so give it MeshPhysicalMaterial for paint. Environment lighting, soft shadows, contact shadow under every can, wear, stains and cracks. Then ambient occlusion, bloom on the lights, slight grain, from the three.js addons, vendored.

**Light.** Afterglow and a low sun ahead down Runway 22, a big moon behind you to the east-northeast. The moon was full around December 23-24, 2026, so it rises near sunset opposite the sun (check the date). Cool moonlight from behind makes the yellow taxiway lines and white runway paint read, against a warm sky. Do not solve it by raising the ambient light.

**Christmas.** String lights along hangar eaves and door frames, wreaths on props, a decorated tree in an open hangar with a can garland, a tree built of stacked cans, inflatable Santa sagging by the cafe, Santa hats on the pilots, lights wound round the windsock pole and the biplane struts, one Stearman hauling a sleigh's worth of presents. No snow: it is Santa Paula. Colored lights glinting off the cans does a lot of the work.

**Ground.** One terrain mesh, spacing finer near the field, with paving, markings and wear drawn in its shader from world position. That avoids z-fighting. Riverbed 4 m down, South Mountain to the south, foothills to the north, valley open to the west. Tint the fog toward the sun.

**Hangars.** Eight rows leaning about 20 degrees, six hangars a side, doors onto the lanes, plus eight older ones along the taxiway. Merge into a few meshes with vertex colors. About one in five of the row hangars open, more in front: warm interior, light spilling out, an airplane, workbench, couch. Three or four point lights that move to the nearest open hangars. "SANTA PAULA" painted large on one facing the taxiway.

**Cans.** Real size, 122 x 66 mm. Five shapes: intact, dented, waist-crushed, stomped flat, twisted. 7 m cells with seeded random placement, cached so a kicked can stays gone. Detailed instances within about 12 m, low-poly to 70 m, glints in the ground shader beyond. One to five per square metre in clumps, heaps against hangars, none inside closed ones. A knockable can pyramid in one hangar. Metal needs an environment map made from the sky (PMREMGenerator).

**Riding.** Arrow keys on the Onewheel: up leans forward and speeds up, down brakes, left and right carve. Top speed about 8 m/s. First person, with the board's nose and your feet visible looking down, and a hand holding the can in view: it lags and tilts with the carve, sips now and then. Constant drunken weave. Cans crunch under the tire, kick away through a small pooled physics step, and jolt the board: a wobble on a damped spring, sometimes a nosedive that throws you off, down among the cans, then you stagger back on foot and remount. Off pavement it is slower and rougher. A chase view of the rider. If nobody touches the keys it rides a waypoint loop by itself: runway, taxiway, an open hangar, a lane, back. Much less sway under prefers-reduced-motion. Touch: drag plus a joystick.

**Golf carts and people.** Six or so carts with string lights, driven by Santas and pilots, on loops of the taxiway, ramp and lanes, a little erratic, plowing through the cans. Headlights and a horn give fair warning; a hit throws you off the board, and near misses count. About twenty people stand around in small groups by the open hangars, the cafe and tailgates. Within about 6 m one turns, winds up and lobs a can at where you are heading, so carving away works. It is a real pooled can: it can hit you (clonk, wobble, a splash on the lens), miss, bounce and roll. A few seconds between throws each. Keep a small count of cans hit, carts dodged and cans taken to the head. Photoreal people are the hardest thing here: rigged CC0 models with idle and throw animations, mostly seen at dusk and backlit.

**Flying.** Stearmans: two in loose formation, closed spline, down Runway 22 at 5 m from behind you into the sunset at 48 m/s, then left traffic over the river. Cub: slower, at 8 m over the grass between runway and taxiway, rocking its wings. Bank from path curvature: atan(v * turn rate / g).

Pitts: integrate pitch, roll and yaw along the path, with speed traded for height and smoke behind. Keep it south of the runway, about z = 70, base 14 m. A closed cycle: slow roll pass, half Cuban, inverted pass, hammerhead, pass with a loop, half Cuban, knife edge, hammerhead. The half Cuban is a 225 degree pull at radius R, a 45 degree downline of 2R with a half roll, then a 45 degree pull: back to the starting height and 2.83R further back. So the two outbound passes must total 5.66R more than the two return passes.

**Sound.** Off until a click. Engines with Doppler, can crunch and clatter, the board's motor whine, crickets, a tinny carol from one hangar's radio (a public-domain tune, synthesized).

**Speed.** Lower the pixel ratio, then the can radius, when the frame rate drops.

## Checking

Look at real screenshots before calling something done: into the sunset from the runway, the taxiway lines by moonlight, down a hangar lane, inside an open hangar, cans at arm's length, each airplane up close, and a phone-sized screen.
