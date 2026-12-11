// Adapter around the vendored astronomy-engine library (window.Astronomy).
// Every planetary position in the app goes through this module, so swapping
// the ephemeris (e.g. for Swiss Ephemeris via WASM) touches only this file.

import { mod } from './util.js';

const lib = () => {
  const A = globalThis.Astronomy;
  if (!A) throw new Error('astronomy-engine not loaded');
  return A;
};

const DEG = Math.PI / 180;

// Bodies are addressed by our own ids; the adapter maps them to the library.
const BODY = {
  sun: 'Sun', moon: 'Moon', mercury: 'Mercury', venus: 'Venus',
  mars: 'Mars', jupiter: 'Jupiter', saturn: 'Saturn',
};

export const PLANETS = Object.keys(BODY);

// Geocentric apparent ecliptic longitude (true equinox of date), degrees.
export const tropicalLongitude = (body, date) => {
  const A = lib();
  if (body === 'sun') return mod(A.SunPosition(date).elon, 360);
  if (body === 'moon') return mod(A.EclipticGeoMoon(date).lon, 360);
  const eqj = A.GeoVector(BODY[body], date, true);
  const ect = A.RotateVector(A.Rotation_EQJ_ECT(date), eqj);
  return mod(A.SphereFromVector(ect).lon, 360);
};

const julianCenturies = (date) => (date.getTime() / 864e5 + 2440587.5 - 2451545) / 36525;

// Lahiri (Chitrapaksha) ayanamsa — linear-plus-quadratic fit, ~0.01° in 1900–2100.
export const lahiriAyanamsa = (date) => {
  const t = julianCenturies(date);
  return 23.85309 + 1.39696 * t + 0.000308 * t * t;
};

export const siderealLongitude = (body, date) => mod(tropicalLongitude(body, date) - lahiriAyanamsa(date), 360);

const meanObliquity = (date) => {
  const t = julianCenturies(date);
  return 23.439291 - 0.0130042 * t;
};

// Tropical ascendant for a UTC instant and observer location.
//   ASC = atan2(cos θ, −(sin θ·cos ε + tan φ·sin ε)), θ = local sidereal time.
export const ascendant = (date, lat, lon) => {
  const theta = mod(lib().SiderealTime(date) * 15 + lon, 360) * DEG;
  const eps = meanObliquity(date) * DEG;
  const phi = lat * DEG;
  const asc = Math.atan2(Math.cos(theta), -(Math.sin(theta) * Math.cos(eps) + Math.tan(phi) * Math.sin(eps)));
  return mod(asc / DEG, 360);
};

// The UTC instant (Date) when the Sun next reaches `targetLon` after `start`.
export const sunReaches = (targetLon, start, limitDays = 400) => {
  const t = lib().SearchSunLongitude(targetLon, start, limitDays);
  return t ? t.date : null;
};
