/** Petit message « en cours » affiché par-dessus l'appli (ouverture de la galerie, détourage…), qui bloque les doubles appuis. */
type Listener = (msg: string | null) => void;
let current: string | null = null;
const listeners = new Set<Listener>();

export function setBusy(msg: string | null) {
  current = msg;
  listeners.forEach((l) => l(msg));
}
export const getBusy = () => current;
export function onBusy(l: Listener) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
