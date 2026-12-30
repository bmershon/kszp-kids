# KSZP at dusk

**[Play it here](https://bmershon.github.io/kszp-kids/)**, on a computer or a phone.

![The whole field from the air at golden hour, drawn like an old air show poster](screenshots/field.jpg)

Santa Paula Airport at golden hour, in a golf cart, on a Onewheel or in somebody else's airplane, beer in hand. It is drawn like an old air show poster. Some hangars are open, the empties are piled up against them, and a Pitts is putting on a show overhead.

The airport layout is real, and so is the weather: if it is raining in Santa Paula, it is raining in the game. What is planned is in [CLAUDE.md](CLAUDE.md).

**Fly things.** Walk or drive up to any airplane or helicopter, and press F. The Cessnas are out by the riverbed; the good stuff is in the open hangars. There is a Stearman, a J-3 Cub, a Kitfox, a VariEze, an RV-4, 6, 7 and 8, a Cessna 150, 172, 195 and 206, an AS350, an R44, an R22 and two firefighting helicopters. The aerobatic ones are the airplanes from the [roll simulator](https://github.com/bmershon/arresti-roll-simulator): a Pitts S-1S, a Wolf Pitts, a Super Decathlon, a Sukhoi 26M, a Panzl S-330, two Edge 540s, three Extra 330s and an XA42. Nothing levels itself: it stays the way you leave it.

**The hot air balloon.** It is on the south side, next to the riverbed. The up arrow is the burner, which is loud, and the down arrow opens the vent. The wind goes a different way higher up, and that is all the steering there is.

**The water slide.** Also by the riverbed. Climb it with F. Up lies flat, down drags your hands, left and right lean. Too fast into a turn and you go over the side.

**Jobs.** Drive into a light on the ground. They pay in cans. The words are all in [`src/script.js`](src/script.js), so if you live on the field and have a better joke, that is the file.

**Pete.** Pete is mowing the grass. Do not get too close to Pete.

**The map.** Click the one in the corner to see the whole field, who is on it and what they are up to.

**Buddies.** Tap HOST and text the link to a friend. They tap it and text you back a reply; tap that, go back to your game, and they are in. Each link lets in one person, and anybody who is in can invite more, up to eight. White carts are nobody; anything glowing is a person. The phones talk straight to each other, with no game server; a public STUN server tells each phone its own address. Some cell networks block that. The host has to keep the game open.

## A few snaps

| | |
|---|---|
| ![A yellow and blue Stearman banking off the runway](screenshots/stearman.jpg)<br>Borrowed. | ![A green golf cart sliding sideways, smoking its tires](screenshots/skid.jpg)<br>Within limits. |
| ![A blurry beer on its way up](screenshots/drunk-sip.jpg)<br>This one will fix it. | ![The runway centerline, twice, from a Onewheel](screenshots/drunk-runway.jpg)<br>Cleared to land on either Runway 22. |

## On your phone

<img src="screenshots/home-screen-icon.png" width="128" alt="Home screen icon: a smashed beer can over the letters SZP"> &nbsp; <img src="screenshots/phone.jpg" width="240" alt="Drunk in a golf cart on a phone, with buttons along the bottom">

Open the link and use "Add to Home Screen" to get the smashed can.

## What can happen to you

- **Blackouts** leave you somewhere worse each time: on a hangar roof, in the riverbed, on the back of someone else's cart, or in someone else's coveralls. Get a run at the edge of a roof and you can jump to the next one; miss, and you and the cart both go tumbling, face first, and you are out for a good while longer. Then you get a police report to send to your friends.
- **WASTED** is what it says when you die.
- **Flip the bird** and the Pitts breaks off its routine to buzz you. Hang on.
- **People by the hangars** lob beers at you. Keep moving, or wear it. Drive straight at them and some dive, some panic, some flip you off and stand their ground. Hit one and over they go.
- **People flying RC airplanes** stand on the taxiway and fly over the runway. Ride past and the airplanes come along to buzz you. Drive at the pilot and nobody has the sticks.
- **The crowds in the open hangars** all turn to look at you, and some of them flip you off.
- **Three zins in a row** is too many. The colors turn inside out, the carts float, the people swell up and the cans start dancing.
- **Other golf carts** flip you off if you pass too close. Ram one and it tumbles, everyone in it goes flying, and the beer goes everywhere. Ram one hard and it catches fire.
- **A yellow Kitfox** flies the pattern the wrong way, drops coolers full of beer, and lands on Runway 22 without looking.
- **Airport management** comes after you if you misbehave. Get caught and you walk the yellow line.

## How to drive

F gets you in and out of carts, airplanes and helicopters, and lets you walk; V shows you from behind; hold Shift (or X) in the cart to skid. In the air the arrows are the stick: down pulls up, up pushes over, left and right bank. W and S are the throttle, A and D the rudder; S with the power all the way back is the brakes. In a helicopter W and S go up and down, A and D turn it, and X drops the retardant if it has any. Hold left or right to roll all the way round, and pull back with some speed on to loop; anything will do it, even the 172. Shift flips a helicopter. On a phone, go is the power in an airplane; in a helicopter, tip the phone to lean it, turn with the left thumb and go up and down with the right.

Up and down arrows lean to speed up and brake, left and right carve, dragging looks around. You start in a golf cart; C swaps to the Onewheel and back, B takes a sip of beer (in the cart, from the can in the cup holder), Z pops a zin in the cart (richer colors and a faster cart and world for a minute, then it slowly wears off, and drunker sooner), T toggles drunk, Enter gives the finger, corner hard in the cart and it goes up on two wheels (tap the steering to balance there, let go to drop back; go too hard and it flips and you black out), space blacks you out and you come to somewhere else, M (or the speaker button) mutes. You can also click or tap the beer, the tin or your hand. A ghosted key next to each thing shows what to press next. On a phone, tilt to steer (or switch tilt off for arrows) and use the on-screen buttons for the rest. Each load starts you somewhere new on the field; `?at=x,z,degrees` picks the spot, and `?wake=roof` (or `river`, `aboard`, `coveralls`, `field`) picks where blackouts leave you. Phones get a lighter version with fewer cans; `?lite=1` or `?lite=0` picks one by hand.

`?weather=sunny` (or `cloudy`, `rainy`, `foggy`, `golden`) overrides the weather, and `?fly=cub` puts you straight in a Cub, and `?style=real` (or `comic`, `painted`) draws it another way. The weather is from [Open-Meteo](https://open-meteo.com/), under CC BY 4.0; the game asks about the airport and says nothing about you.

The layout in `src/map.js` is © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), under the ODbL. Runway markings, grass, roof colors and the riverbed follow USGS aerial imagery (public domain). Hangar heights, doors and signs are made up.

## Run it

```sh
npm start
```

Then open http://localhost:8100/. There is nothing to install or build. It is a plain static site, served by GitHub Pages from the branch root.
