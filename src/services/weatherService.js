export const SA_VENUES = [
  { id: 'vaal-dam', name: 'Vaal Dam', lat: -26.8833, lon: 28.1167, tip: 'Shallow mudflats — windward banks often hold feeding carp.' },
  { id: 'hartbeespoort', name: 'Hartbeespoort Dam', lat: -25.7475, lon: 27.8486, tip: 'Watch hyacinth drift; deeper channels produce during bright high pressure.' },
  { id: 'bloemhof', name: 'Bloemhof Dam', lat: -27.6667, lon: 25.6167, tip: 'Strong barbel & carp water — bolder savoury/spicy dips travel well.' },
  { id: 'rietvlei', name: 'Rietvlei Dam', lat: -25.8842, lon: 28.2739, tip: 'Weedy margins — hair-rigged mielies or buoyant floaties help stay above weed.' },
  { id: 'loskop', name: 'Loskop Dam', lat: -25.4186, lon: 29.3608, tip: 'Clearer rocky bays — natural sweetcorn or subtle fruity dips shine.' },
  { id: 'boskop', name: 'Boskop Dam', lat: -26.55, lon: 27.1167, tip: 'Clear water & weedbeds — lighter hooklinks and longer Specimen soaks pay off.' },
  { id: 'roodeplaat', name: 'Roodeplaat Dam', lat: -25.6228, lon: 28.3664, tip: 'Warm water — early morning & late afternoon casts along drop-offs.' },
  { id: 'albert-falls', name: 'Albert Falls Dam', lat: -29.4369, lon: 30.4317, tip: 'Structure-rich bass & carp venue — target submerged timber & points.' },
  { id: 'gariep', name: 'Gariep Dam', lat: -30.6217, lon: 25.5069, tip: 'Exposed open water — wind direction strongly dictates bank selection.' },
  { id: 'cape-point', name: 'False Bay / Cape Point', lat: -34.2089, lon: 18.4586, tip: 'Check swell & SE/NW wind shift before committing to exposed ledges.' },
  { id: 'durban-coast', name: 'Durban Coast', lat: -29.8587, lon: 31.0218, tip: 'Warm current — dawn/dusk tide pushes bring baitfish inshore.' },
];

const WMO_CODES = {
  0: { label: 'Clear sky', icon: '☀️' },
  1: { label: 'Mainly clear', icon: '🌤️' },
  2: { label: 'Partly cloudy', icon: '⛅' },
  3: { label: 'Overcast', icon: '☁️' },
  45: { label: 'Fog', icon: '🌫️' },
  48: { label: 'Rime fog', icon: '🌫️' },
  51: { label: 'Light drizzle', icon: '🌦️' },
  53: { label: 'Drizzle', icon: '🌦️' },
  55: { label: 'Heavy drizzle', icon: '🌧️' },
  61: { label: 'Light rain', icon: '🌦️' },
  63: { label: 'Rain', icon: '🌧️' },
  65: { label: 'Heavy rain', icon: '🌧️' },
  80: { label: 'Rain showers', icon: '🌦️' },
  81: { label: 'Mod. showers', icon: '🌧️' },
  82: { label: 'Heavy showers', icon: '⛈️' },
  95: { label: 'Thunderstorm', icon: '⛈️' },
  96: { label: 'Storm + hail', icon: '⛈️' },
  99: { label: 'Severe storm', icon: '⛈️' },
};

function degreesToCompass(deg) {
  if (deg == null || isNaN(deg)) return '-';
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(((deg % 360) / 45)) % 8];
}

export function getMoonPhase(date = new Date()) {
  // Known new moon reference: 2000-01-06 18:14 UTC
  const synodicMonth = 29.53058867;
  const ref = Date.UTC(2000, 0, 6, 18, 14, 0);
  const days = (date.getTime() - ref) / 86400000;
  const phase = ((days % synodicMonth) + synodicMonth) % synodicMonth;
  const fraction = phase / synodicMonth;
  const illumination = Math.round(((1 - Math.cos(fraction * 2 * Math.PI)) / 2) * 100);

  if (fraction < 0.0625 || fraction >= 0.9375) return { name: 'New Moon', icon: '🌑', illumination };
  if (fraction < 0.1875) return { name: 'Waxing Crescent', icon: '🌒', illumination };
  if (fraction < 0.3125) return { name: 'First Quarter', icon: '🌓', illumination };
  if (fraction < 0.4375) return { name: 'Waxing Gibbous', icon: '🌔', illumination };
  if (fraction < 0.5625) return { name: 'Full Moon', icon: '🌕', illumination };
  if (fraction < 0.6875) return { name: 'Waning Gibbous', icon: '🌖', illumination };
  if (fraction < 0.8125) return { name: 'Last Quarter', icon: '🌗', illumination };
  return { name: 'Waning Crescent', icon: '🌘', illumination };
}

function buildFishingHint({ pressureTrend, windKmh, cloudCover, tempC }) {
  if (pressureTrend === 'Falling') {
    return 'Falling pressure — strong feeding window. Bolder dips and steady tempo often pay off.';
  }
  if (pressureTrend === 'Rising' && cloudCover < 30) {
    return 'Rising pressure & bright skies — try subtler/sweeter dips, smaller hookbaits, or deeper lines.';
  }
  if (windKmh >= 20) {
    return 'Breezy conditions — windward banks push food in, though casting accuracy needs heavier leads.';
  }
  if (tempC <= 14) {
    return 'Cool air — carp metabolism slows; give baits longer soak times and lighter feed.';
  }
  return 'Steady conditions — consistent baiting and testing two contrasting dip profiles works well.';
}

export function buildSmartFishingHint({ weather, venueId, logs = [] }) {
  if (!weather) return '';
  const parts = [
    buildFishingHint({
      pressureTrend: weather.pressureTrend,
      windKmh: weather.windKmh || 0,
      cloudCover: weather.cloudCover || 0,
      tempC: weather.tempC ?? 20,
    }),
  ];

  const venue = SA_VENUES.find((v) => v.id === venueId);
  if (venue?.tip) {
    parts.push(venue.tip);
  }

  // Compute local-only dip hit rate from user's own logs
  if (Array.isArray(logs) && logs.length > 0) {
    const dipStats = new Map();
    logs.forEach((l) => {
      const isCatch = l.type === 'catch';
      const dips = Array.isArray(l.feedBait?.dips)
        ? l.feedBait.dips.map((d) => d.name).filter(Boolean)
        : l.feedBait?.dipName
        ? [l.feedBait.dipName]
        : [];
      dips.forEach((name) => {
        const cur = dipStats.get(name) || { catches: 0, casts: 0 };
        cur.casts += 1;
        if (isCatch) cur.catches += 1;
        dipStats.set(name, cur);
      });
    });

    const sorted = Array.from(dipStats.entries()).sort(
      (a, b) => b[1].catches / b[1].casts - a[1].catches / a[1].casts
    );
    if (sorted.length > 0) {
      const [topName, topStat] = sorted[0];
      if (topStat.catches > 0) {
        const pct = Math.round((topStat.catches / topStat.casts) * 100);
        parts.push(`Your ${topName} is ${topStat.catches}/${topStat.casts} (${pct}%) in your logbook.`);
      } else if (topStat.casts >= 2) {
        parts.push(`${topName} has 0/${topStat.casts} catches so far — consider switching flavour.`);
      }
    }
  }

  return parts.join(' ');
}

export async function fetchWeatherForCoords(lat, lon, locationName = 'Selected Venue') {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}` +
    `&longitude=${encodeURIComponent(lon)}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,cloud_cover,surface_pressure,wind_speed_10m,wind_direction_10m` +
    `&hourly=surface_pressure&past_hours=6&forecast_hours=2&timezone=auto`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Weather request failed (${res.status})`);
  }
  const data = await res.json();
  const cur = data.current || {};

  const pressureHpa = cur.surface_pressure != null ? Math.round(cur.surface_pressure) : null;
  let pressureDelta = 0;
  let pressureTrend = 'Steady';

  const hourlyPressures = data.hourly?.surface_pressure;
  if (Array.isArray(hourlyPressures) && hourlyPressures.length >= 4 && cur.surface_pressure != null) {
    const earlier = hourlyPressures[Math.max(0, hourlyPressures.length - 5)];
    if (typeof earlier === 'number') {
      pressureDelta = Number((cur.surface_pressure - earlier).toFixed(1));
      if (pressureDelta <= -1.2) pressureTrend = 'Falling';
      else if (pressureDelta >= 1.2) pressureTrend = 'Rising';
    }
  }

  const wmo = WMO_CODES[cur.weather_code] || { label: 'Variable', icon: '⛅' };
  const tempC = cur.temperature_2m != null ? Math.round(cur.temperature_2m) : null;
  const feelsLikeC = cur.apparent_temperature != null ? Math.round(cur.apparent_temperature) : null;
  const windKmh = cur.wind_speed_10m != null ? Math.round(cur.wind_speed_10m) : null;
  const windDir = degreesToCompass(cur.wind_direction_10m);
  const cloudCover = cur.cloud_cover != null ? Math.round(cur.cloud_cover) : 0;
  const humidity = cur.relative_humidity_2m != null ? Math.round(cur.relative_humidity_2m) : null;
  const precipitationMm = cur.precipitation != null ? Number(cur.precipitation.toFixed(1)) : 0;
  const moon = getMoonPhase(new Date());

  return {
    locationName,
    lat,
    lon,
    tempC,
    feelsLikeC,
    humidity,
    cloudCover,
    precipitationMm,
    windKmh,
    windDir,
    pressureHpa,
    pressureDelta,
    pressureTrend,
    conditionLabel: wmo.label,
    conditionIcon: wmo.icon,
    moon,
    fishingHint: buildFishingHint({ pressureTrend, windKmh: windKmh || 0, cloudCover, tempC: tempC ?? 20 }),
    fetchedAt: new Date().toISOString(),
  };
}
