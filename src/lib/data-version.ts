/** Numéro de version des données : augmente à chaque écriture, pour que les caches (cartes, photos) se rafraîchissent aussitôt. */
let v = 0;
export const bumpData = () => {
  v++;
};
export const dataVersion = () => v;
