// How each new town is drawn. Karsk Heights and Port Selwick are still built into paint.js, build3d.js, port.js and render.js.
// A look may supply (all optional):
//   ground(c)            paint the ground after the base layer; c = { g, gg, gs, gl, k, X, r, dab, line, rough, N } (gg black = no grass, gs black = no snow settling, gl = lamp glow)
//   trees(add, r)        call add(x, z, scale); bad spots (buildings, lanes, lamps) are refused for you. May return a filter t => bool
//   furniture(Geo, lamps, r)  return a Geo().geometry() with street furniture, pitch goals, playground, bus stop, square, lamp posts
//   signs(sg)            sg(placeId, text, background, colour, width, y, offsetFromWall, xShift)
//   far(box, r)          background blocks in the haze; box = Geo.box
//   smoke: [[x, y, z]]   chimneys that smoke while coal is burnt
//   boats: [[x, z, angle, length, colour]], ferry: 1, lighthouse: [x, z]   coastal towns only
//   terraced: 1          draw flats named row with pitched roofs (rowTrims)
import { TOWN } from '../world.js';
const LOOKS = {};
export const LOOK = LOOKS[TOWN] || {};
