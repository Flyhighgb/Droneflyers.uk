/**
 * Sunrise and sunset from the standard solar-position equations (as used by
 * NOAA and SunCalc). Accurate to about a minute at UK latitudes; computed
 * locally so daylight information is available even without a weather feed.
 */
const rad = Math.PI / 180;
const DAY_MS = 86_400_000;
const J1970 = 2440588;
const J2000 = 2451545;
const J0 = 0.0009;
const OBLIQUITY = rad * 23.4397;

const toDays = (ms: number) => ms / DAY_MS - 0.5 + J1970 - J2000;
const fromJulian = (j: number) => new Date((j + 0.5 - J1970) * DAY_MS);

export type SunTimes = { sunrise: Date | null; sunset: Date | null; solarNoon: Date };

/** `dateUtcNoon` should be midday UTC on the local calendar date of interest. */
export function sunTimes(dateUtcNoon: Date, lat: number, lon: number): SunTimes {
  const lw = rad * -lon;
  const phi = rad * lat;
  const d = toDays(dateUtcNoon.getTime());
  const n = Math.round(d - J0 - lw / (2 * Math.PI));
  const ds = J0 + lw / (2 * Math.PI) + n;
  const M = rad * (357.5291 + 0.98560028 * ds);
  const C = rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
  const L = M + C + rad * 102.9372 + Math.PI;
  const dec = Math.asin(Math.sin(OBLIQUITY) * Math.sin(L));
  const transit = (a: number) => J2000 + a + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
  const jNoon = transit(ds);

  const h0 = rad * -0.833;
  const cosW = (Math.sin(h0) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec));
  if (cosW < -1 || cosW > 1) return { sunrise: null, sunset: null, solarNoon: fromJulian(jNoon) };
  const w = Math.acos(cosW);
  const jSet = transit(J0 + (w + lw) / (2 * Math.PI) + n);
  const jRise = jNoon - (jSet - jNoon);
  return { sunrise: fromJulian(jRise), sunset: fromJulian(jSet), solarNoon: fromJulian(jNoon) };
}

/**
 * UK Air Navigation Order definition: night is from half an hour after sunset
 * until half an hour before sunrise.
 */
export function isNightUk(at: Date, times: SunTimes) {
  if (!times.sunrise || !times.sunset) return null;
  const t = at.getTime();
  return t < times.sunrise.getTime() - 30 * 60_000 || t > times.sunset.getTime() + 30 * 60_000;
}
