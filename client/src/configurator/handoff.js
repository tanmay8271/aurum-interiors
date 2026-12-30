// Carries the configurator layout (text + a 3D screenshot) over to the contact form.
let pending = null;
export const setHandoff = (v) => {
  pending = v;
};
export const peekHandoff = () => pending;
export const clearHandoff = () => {
  pending = null;
};
