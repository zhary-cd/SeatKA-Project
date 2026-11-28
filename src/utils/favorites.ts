export interface FavoriteTrain {
  nomorKa: string;
  namaKa: string;
  tipeKursi?: string;
  relasi?: string;
}

const STORAGE_KEY = 'seatka_favorites';

export function getFavorites(): FavoriteTrain[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is FavoriteTrain =>
        typeof item === 'object' &&
        item !== null &&
        typeof item.nomorKa === 'string' &&
        typeof item.namaKa === 'string'
    );
  } catch {
    return [];
  }
}

export function saveFavorites(favorites: FavoriteTrain[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(favorites));
  } catch {
    // ignore storage quota errors
  }
}

export function isTrainFavorite(favorites: FavoriteTrain[], nomorKa: string): boolean {
  return favorites.some((fav) => fav.nomorKa === nomorKa);
}

export function toggleTrainFavorite(
  favorites: FavoriteTrain[],
  train: FavoriteTrain
): FavoriteTrain[] {
  const exists = favorites.some((fav) => fav.nomorKa === train.nomorKa);
  const next = exists
    ? favorites.filter((fav) => fav.nomorKa !== train.nomorKa)
    : [train, ...favorites];
  saveFavorites(next);
  return next;
}
