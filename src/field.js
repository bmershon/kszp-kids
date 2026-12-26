// Santa Paula Airport (KSZP), in metres. x runs along the runway: -x is where Runway 22 points, into
// the sunset. -z is northwest (hangars, Highway 126), +z is southeast (riverbed, South Mountain).
export const RUNWAY = { length: 826, width: 18, displaced4: 45, displaced22: 69 }; // length as mapped, pavement end to end (2,665 ft published)
export const HELIPAD = { x: 53, z: 51, size: 18 };        // from OpenStreetMap
export const TAXIWAY = { z: -31, width: 10 }; // the rest of the paving is in map.js
// Golden hour, always, with the sun due west. Runway 22 points to 237 degrees true (from the map), so that is
// 33 degrees to its right. (A real late December sunset is further south, about 6 degrees right.)
const rad = Math.PI / 180, az = 33 * rad, el = 10 * rad;
export const SUN = [-Math.cos(az) * Math.cos(el), Math.sin(el), -Math.sin(az) * Math.cos(el)];
