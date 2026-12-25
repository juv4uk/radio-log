import type { Qso, StationProfile } from './qso.js';

const QSO_KEY = 'signal-radio-ide:qso:v1';
const PROFILE_KEY = 'signal-radio-ide:station-profile:v1';

export const DEFAULT_PROFILE: StationProfile = {
  callsign: '', operator: '', gridSquare: '', defaultBand: '20M', defaultMode: 'SSB',
  defaultPower: '0.5', language: 'uk'
};

/** The repository boundary lets a future SQLite adapter replace localStorage without changing screens. */
export class QsoRepository {
  list(): Qso[] {
    const records = this.readJson<Qso[]>(QSO_KEY, [], 'array')
      .filter((record): record is Qso => record !== null && typeof record === 'object');
    return records.sort((a, b) => `${b.qsoDate}${b.timeOn}`.localeCompare(`${a.qsoDate}${a.timeOn}`));
  }

  save(qso: Qso): void {
    const records = this.list();
    const existingIndex = records.findIndex((record) => record.id === qso.id);
    const record = { ...qso, updatedAt: new Date().toISOString() };
    if (existingIndex >= 0) records[existingIndex] = record;
    else records.push(record);
    localStorage.setItem(QSO_KEY, JSON.stringify(records));
  }

  saveMany(imported: Qso[]): void {
    const byId = new Map(this.list().map((record) => [record.id, record]));
    for (const record of imported) byId.set(record.id, record);
    localStorage.setItem(QSO_KEY, JSON.stringify([...byId.values()]));
  }

  remove(id: string): void {
    localStorage.setItem(QSO_KEY, JSON.stringify(this.list().filter((record) => record.id !== id)));
  }

  loadProfile(): StationProfile {
    const stored = this.readJson<Partial<StationProfile>>(PROFILE_KEY, {}, 'object');

    // EN: Migrate the old 100 W starter value to the project's QRPp-first 500 mW default.
    // UK: Замінюємо старі стартові 100 Вт на орієнтовані на QRPp 500 мВт.
    // DE: Der alte 100-W-Startwert wird auf den QRPp-Standard von 500 mW migriert.
    if (stored.defaultPower === '100') stored.defaultPower = DEFAULT_PROFILE.defaultPower;

    return { ...DEFAULT_PROFILE, ...stored };
  }

  saveProfile(profile: StationProfile): void {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  }

  private readJson<T>(key: string, fallback: T, shape: 'array' | 'object'): T {
    let value: string | null = null;
    try {
      value = localStorage.getItem(key);
    } catch {
      return fallback;
    }
    if (!value) return fallback;
    try {
      const parsed: unknown = JSON.parse(value);
      // Валідний JSON не тієї форми (об'єкт у ключі журналу або масив у ключі профілю)
      // теж падає в типовий стан: інакше list() валиться на records.sort.
      const fits = shape === 'array'
        ? Array.isArray(parsed)
        : parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed);
      if (fits) {
        // Сміття серед записів журналу list() відсіє, а save() перепише без нього: спершу відкладаємо.
        if (Array.isArray(parsed) && parsed.some((item) => item === null || typeof item !== 'object')) {
          this.setAside(key, value);
        }
        return parsed as T;
      }
      this.setAside(key, value);
      return fallback;
    } catch {
      // Corrupt local state should never prevent the operator from opening the logbook.
      // Але й не сміє зникнути: відкладаємо пошкоджений запис під іншим ключем,
      // щоб наступний save() не стер його разом із рештою журналу.
      this.setAside(key, value);
      return fallback;
    }
  }

  /** Відкласти пошкоджений запис, щоб його не затерло наступне збереження. */
  private setAside(key: string, raw: string): void {
    try {
      const aside = `${key}:corrupt`;
      if (localStorage.getItem(aside) === null) localStorage.setItem(aside, raw);
    } catch {
      // Нема місця або сховище недоступне — журнал усе одно має відкритися.
    }
  }
}
