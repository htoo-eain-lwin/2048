// Birthplace presets. Latitude/longitude feed the rising-sign (ascendant)
// calculation; the IANA time zone converts local birth time to UTC with
// historical offsets (DST, Myanmar's 1942–45 change, etc.) via Intl.
// Add a city by appending one row — nothing else needs to change.

const row = (id, name, country, lat, lon, tz) => ({ id, name, country, lat, lon, tz });

export const PLACES = [
  row('yangon', 'Yangon', 'Myanmar', 16.8409, 96.1735, 'Asia/Yangon'),
  row('mandalay', 'Mandalay', 'Myanmar', 21.9588, 96.0891, 'Asia/Yangon'),
  row('naypyitaw', 'Nay Pyi Taw', 'Myanmar', 19.7633, 96.0785, 'Asia/Yangon'),
  row('mawlamyine', 'Mawlamyine', 'Myanmar', 16.4905, 97.6283, 'Asia/Yangon'),
  row('taunggyi', 'Taunggyi', 'Myanmar', 20.7892, 97.0378, 'Asia/Yangon'),
  row('bago', 'Bago', 'Myanmar', 17.3352, 96.4813, 'Asia/Yangon'),
  row('pathein', 'Pathein', 'Myanmar', 16.7792, 94.7321, 'Asia/Yangon'),
  row('myitkyina', 'Myitkyina', 'Myanmar', 25.3833, 97.3964, 'Asia/Yangon'),
  row('sittwe', 'Sittwe', 'Myanmar', 20.1462, 92.8983, 'Asia/Yangon'),
  row('bangkok', 'Bangkok', 'Thailand', 13.7563, 100.5018, 'Asia/Bangkok'),
  row('chiangmai', 'Chiang Mai', 'Thailand', 18.7883, 98.9853, 'Asia/Bangkok'),
  row('singapore', 'Singapore', 'Singapore', 1.3521, 103.8198, 'Asia/Singapore'),
  row('kualalumpur', 'Kuala Lumpur', 'Malaysia', 3.139, 101.6869, 'Asia/Kuala_Lumpur'),
  row('hanoi', 'Hanoi', 'Vietnam', 21.0278, 105.8342, 'Asia/Bangkok'),
  row('hochiminh', 'Ho Chi Minh City', 'Vietnam', 10.8231, 106.6297, 'Asia/Ho_Chi_Minh'),
  row('manila', 'Manila', 'Philippines', 14.5995, 120.9842, 'Asia/Manila'),
  row('jakarta', 'Jakarta', 'Indonesia', -6.2088, 106.8456, 'Asia/Jakarta'),
  row('beijing', 'Beijing', 'China', 39.9042, 116.4074, 'Asia/Shanghai'),
  row('shanghai', 'Shanghai', 'China', 31.2304, 121.4737, 'Asia/Shanghai'),
  row('kunming', 'Kunming', 'China', 25.0389, 102.7183, 'Asia/Shanghai'),
  row('hongkong', 'Hong Kong', 'China', 22.3193, 114.1694, 'Asia/Hong_Kong'),
  row('taipei', 'Taipei', 'Taiwan', 25.033, 121.5654, 'Asia/Taipei'),
  row('tokyo', 'Tokyo', 'Japan', 35.6762, 139.6503, 'Asia/Tokyo'),
  row('seoul', 'Seoul', 'South Korea', 37.5665, 126.978, 'Asia/Seoul'),
  row('delhi', 'New Delhi', 'India', 28.6139, 77.209, 'Asia/Kolkata'),
  row('mumbai', 'Mumbai', 'India', 19.076, 72.8777, 'Asia/Kolkata'),
  row('kolkata', 'Kolkata', 'India', 22.5726, 88.3639, 'Asia/Kolkata'),
  row('dhaka', 'Dhaka', 'Bangladesh', 23.8103, 90.4125, 'Asia/Dhaka'),
  row('kathmandu', 'Kathmandu', 'Nepal', 27.7172, 85.324, 'Asia/Kathmandu'),
  row('colombo', 'Colombo', 'Sri Lanka', 6.9271, 79.8612, 'Asia/Colombo'),
  row('dubai', 'Dubai', 'UAE', 25.2048, 55.2708, 'Asia/Dubai'),
  row('sydney', 'Sydney', 'Australia', -33.8688, 151.2093, 'Australia/Sydney'),
  row('melbourne', 'Melbourne', 'Australia', -37.8136, 144.9631, 'Australia/Melbourne'),
  row('london', 'London', 'United Kingdom', 51.5074, -0.1278, 'Europe/London'),
  row('paris', 'Paris', 'France', 48.8566, 2.3522, 'Europe/Paris'),
  row('berlin', 'Berlin', 'Germany', 52.52, 13.405, 'Europe/Berlin'),
  row('moscow', 'Moscow', 'Russia', 55.7558, 37.6173, 'Europe/Moscow'),
  row('cairo', 'Cairo', 'Egypt', 30.0444, 31.2357, 'Africa/Cairo'),
  row('johannesburg', 'Johannesburg', 'South Africa', -26.2041, 28.0473, 'Africa/Johannesburg'),
  row('newyork', 'New York', 'USA', 40.7128, -74.006, 'America/New_York'),
  row('chicago', 'Chicago', 'USA', 41.8781, -87.6298, 'America/Chicago'),
  row('losangeles', 'Los Angeles', 'USA', 34.0522, -118.2437, 'America/Los_Angeles'),
  row('toronto', 'Toronto', 'Canada', 43.6532, -79.3832, 'America/Toronto'),
  row('saopaulo', 'São Paulo', 'Brazil', -23.5505, -46.6333, 'America/Sao_Paulo'),
  row('utc', 'Other / UTC (no location)', '—', 0, 0, 'UTC'),
];

export const DEFAULT_PLACE = 'yangon';

const byId = Object.fromEntries(PLACES.map((p) => [p.id, p]));

export const findPlace = (id) => byId[id] || byId[DEFAULT_PLACE];
