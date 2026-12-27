# KSZP at dusk

**[Play it here](https://bmershon.github.io/kszp-kids/)**, on a computer or a phone.

![Flipping the bird while seeing double: two hands, two trees of beer cans, three beers](screenshots/drunk-hello.jpg)

Christmas at Santa Paula Airport, at golden hour, on a Onewheel, beer in hand. The whole field is buried in empty, crumpled beer cans, some hangars are open, and a Pitts is putting on a show overhead.

So far: the real airport layout, cans to crunch and kick, your own legs on the board, golf carts to dodge, one Pitts flying aerobatics, and a beer that slowly gets the better of you. What is planned is in [CLAUDE.md](CLAUDE.md).

**Pete.** Pete is mowing the grass. Do not get too close to Pete.

**The map.** Click the one in the corner to see the whole field, who is on it and what they are up to.

**Buddies.** Tap HOST and text the link to a friend. They tap it and text you back a reply; tap that, go back to your game, and they are in. Each link lets in one person, and anybody who is in can invite more, up to eight. White carts are nobody; anything glowing is a person. The phones talk straight to each other, with no game server; a public STUN server tells each phone its own address. Some cell networks block that. The host has to keep the game open.

## A few holiday snaps

| | |
|---|---|
| ![Flipping the bird with one hand, popping a zin with the other](screenshots/zin-hello.jpg)<br>Multitasking. | ![A blurry beer on its way up](screenshots/drunk-sip.jpg)<br>This one will fix it. |
| ![Flipping the bird as a red golf cart squeezes past](screenshots/passing-cart.jpg)<br>Season's greetings to passing traffic. | ![The runway number, twice, from a Onewheel](screenshots/drunk-runway.jpg)<br>Cleared to land on either Runway 22. |

## On your phone

<img src="screenshots/home-screen-icon.png" width="128" alt="Home screen icon: a smashed beer can over the letters SZP"> &nbsp; <img src="screenshots/phone.jpg" width="240" alt="Drunk in a golf cart on a phone, with buttons along the bottom">

Open the link and use "Add to Home Screen" to get the smashed can.

## What can happen to you

- **Blackouts** leave you somewhere worse each time: on a hangar roof, in the riverbed, on the back of someone else's cart, or in a Santa suit. Drive off the roof and you and the cart both go tumbling, face first, and you are out for a good while longer. Then you get a police report to send to your friends.
- **Flip the bird** and the Pitts breaks off its routine to buzz you. Hang on.
- **People by the hangars** lob beers at you. Keep moving, or wear it. Drive straight at them and some dive, some panic, some flip you off and stand their ground. Hit one and over they go.
- **People flying RC airplanes** stand on the taxiway and fly over the runway. Ride past and the airplanes come along to buzz you. Drive at the pilot and nobody has the sticks.
- **The crowds in the open hangars** all turn to look at you, and some of them flip you off.
- **Three zins in a row** is too many. The colors turn inside out, the carts float, the people swell up and the cans start dancing.
- **Other golf carts** flip you off if you pass too close. Ram one and it tumbles, everyone in it goes flying, and the beer goes everywhere. Ram one hard and it catches fire.
- **Santa** flies the pattern the wrong way, drops presents full of beer cans, and lands on Runway 22 without looking.
- **Airport management** comes after you if you misbehave. Get caught and you walk the yellow line.
- **The radio** has opinions. Yours get harder to follow as you drink.

## How to drive

Up and down arrows lean to speed up and brake, left and right carve, dragging looks around. You start in a golf cart; C swaps to the Onewheel and back, B takes a sip of beer (in the cart, from the can in the cup holder), Z pops a zin in the cart (richer colors and a faster cart and world for a minute, then it slowly wears off, and drunker sooner), T toggles drunk, Enter gives the finger, corner hard in the cart and it goes up on two wheels (tap the steering to balance there, let go to drop back; go too hard and it flips and you black out), space blacks you out and you come to somewhere else, M (or the speaker button) mutes. You can also click or tap the beer, the tin or your hand. A ghosted key next to each thing shows what to press next. On a phone, tilt to steer (or switch tilt off for arrows) and use the on-screen buttons for the rest. Each load starts you somewhere new on the field; `?at=x,z,degrees` picks the spot, and `?wake=roof` (or `river`, `aboard`, `santa`, `field`) picks where blackouts leave you. Phones get a lighter version with fewer cans; `?lite=1` or `?lite=0` picks one by hand.

The layout in `src/map.js` is © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), under the ODbL. Runway markings, grass, roof colors and the riverbed follow USGS aerial imagery (public domain). Hangar heights, doors and signs are made up.

## Run it

```sh
npm start
```

Then open http://localhost:8100/. There is nothing to install or build. It is a plain static site, served by GitHub Pages from the branch root.
