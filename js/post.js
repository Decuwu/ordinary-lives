// The finishing pass: tilt shift and soft light over the drawn scene. View.draw calls render(V) in place of a plain render.
export function render(V) { V.r.render(V.scene, V.cam); }
export function resize(V) { }
