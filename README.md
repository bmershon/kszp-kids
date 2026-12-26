# KSZP at dusk

**[Play it here](https://bmershon.github.io/kszp-kids/)**, on a computer or a phone.

Christmas at Santa Paula Airport, at golden hour, on a Onewheel, beer in hand. The whole field is buried in empty, crumpled beer cans, some hangars are open, and a Pitts is putting on a show overhead.

So far: the real airport layout, cans to crunch and kick, your own legs on the board, golf carts to dodge, one Pitts flying aerobatics, and a beer that slowly gets the better of you. What is planned is in [CLAUDE.md](CLAUDE.md).

Up and down arrows lean to speed up and brake, left and right carve, dragging looks around. You start in a golf cart; C swaps to the Onewheel and back, Q takes a sip (in the cart, from the can in the cup holder), E pops a zin in the cart (richer colors and a faster world for a while, and drunker sooner; on the Onewheel E sips too), T toggles drunk, Enter gives the finger, space blacks you out and you come to somewhere else. You can also click or tap the beer, the tin or your hand. A ghosted key next to each thing shows what to press next. On a phone, tilt to steer (or switch tilt off for arrows) and use the on-screen buttons for the rest. Each load starts you somewhere new on the field; `?at=x,z,degrees` picks the spot. Phones get a lighter version with fewer cans; `?lite=1` or `?lite=0` picks one by hand.

The layout in `src/map.js` is © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), under the ODbL. Runway markings, grass, roof colors and the riverbed follow USGS aerial imagery (public domain). Hangar heights, doors and signs are made up.

## Run it

```sh
npm start
```

Then open http://localhost:8100/. There is nothing to install or build. It is a plain static site, served by GitHub Pages from the branch root.
