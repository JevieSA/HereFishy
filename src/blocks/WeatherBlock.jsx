import { useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { useAppStore } from '../store/useAppStore';
import { SA_VENUES, fetchWeatherForCoords, buildSmartFishingHint } from '../services/weatherService';
import BlockCard from './BlockCard';

export default function WeatherBlock() {
  const weather = useAppStore((st) => st.weather);
  const weatherVenueId = useAppStore((st) => st.weatherVenueId);
  const logs = useAppStore((st) => st.logs);
  const setWeather = useAppStore((st) => st.setWeather);
  const setWeatherVenueId = useAppStore((st) => st.setWeatherVenueId);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [venueOpen, setVenueOpen] = useState(false);

  const loadVenueWeather = useCallback(
    async (venueId) => {
      const venue = SA_VENUES.find((v) => v.id === venueId) || SA_VENUES[0];
      setLoading(true);
      setError(null);
      try {
        const result = await fetchWeatherForCoords(venue.lat, venue.lon, venue.name);
        setWeather(result);
      } catch (err) {
        setError(err?.message || 'Could not load weather.');
      } finally {
        setLoading(false);
      }
    },
    [setWeather]
  );

  const loadGpsWeather = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setError('GPS is not available in this browser.');
      return;
    }
    setLoading(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const result = await fetchWeatherForCoords(latitude, longitude, 'My Swim (GPS)');
          setWeatherVenueId('gps');
          setWeather(result);
        } catch (err) {
          setError(err?.message || 'Could not load GPS weather.');
        } finally {
          setLoading(false);
        }
      },
      (geoErr) => {
        setLoading(false);
        setError(geoErr?.message || 'Location permission denied.');
      },
      { timeout: 10000 }
    );
  };

  useEffect(() => {
    // Refresh if empty or older than 20 minutes
    const isStale =
      !weather?.fetchedAt || Date.now() - new Date(weather.fetchedAt).getTime() > 20 * 60000;
    if (isStale && weatherVenueId !== 'gps') {
      loadVenueWeather(weatherVenueId || SA_VENUES[0].id);
    }
  }, [weather?.fetchedAt, weatherVenueId, loadVenueWeather]);

  const currentVenue = SA_VENUES.find((v) => v.id === weatherVenueId);
  const selectorLabel =
    weatherVenueId === 'gps' ? '📍 My Swim (GPS)' : currentVenue?.name || SA_VENUES[0].name;

  const pressureBadgeStyle =
    weather?.pressureTrend === 'Falling'
      ? s.trendFalling
      : weather?.pressureTrend === 'Rising'
      ? s.trendRising
      : s.trendSteady;

  return (
    <BlockCard
      title="Weather & Conditions"
      icon={weather?.conditionIcon || '⛅'}
      badge={weather?.tempC != null ? `${weather.tempC}°C` : undefined}
      headerRight={
        <TouchableOpacity
          style={s.refreshBtn}
          onPress={(e) => {
            if (e?.stopPropagation) e.stopPropagation();
            if (weatherVenueId === 'gps' && weather?.lat != null) {
              setLoading(true);
              fetchWeatherForCoords(weather.lat, weather.lon, weather.locationName)
                .then((res) => setWeather(res))
                .catch((err) => setError(err?.message || 'Failed to refresh.'))
                .finally(() => setLoading(false));
            } else {
              loadVenueWeather(weatherVenueId || SA_VENUES[0].id);
            }
          }}
          activeOpacity={0.8}
        >
          <Text style={s.refreshBtnText}>{loading ? '…' : '↻'}</Text>
        </TouchableOpacity>
      }
    >
      {/* Venue Picker + GPS */}
      <View style={s.venueRow}>
        <TouchableOpacity
          style={s.venueSelect}
          onPress={() => setVenueOpen((o) => !o)}
          activeOpacity={0.8}
        >
          <Text style={s.venueSelectText} numberOfLines={1}>
            {selectorLabel}
          </Text>
          <Text style={s.venueArrow}>{venueOpen ? '▲' : '▼'}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.gpsBtn} onPress={loadGpsWeather} activeOpacity={0.8}>
          <Text style={s.gpsBtnText}>📍 GPS</Text>
        </TouchableOpacity>
      </View>

      {venueOpen && (
        <ScrollView style={s.venueDropdown} nestedScrollEnabled>
          {SA_VENUES.map((v) => (
            <TouchableOpacity
              key={v.id}
              style={[s.venueOption, weatherVenueId === v.id && s.venueOptionActive]}
              onPress={() => {
                setVenueOpen(false);
                setWeatherVenueId(v.id);
                loadVenueWeather(v.id);
              }}
              activeOpacity={0.8}
            >
              <Text style={[s.venueOptionText, weatherVenueId === v.id && s.venueOptionTextActive]}>
                {v.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      {error && <Text style={s.errorText}>{error}</Text>}

      {!weather && loading && <Text style={s.loadingText}>Fetching live SA weather…</Text>}

      {weather && (
        <>
          <View style={s.heroRow}>
            <Text style={s.heroIcon}>{weather.conditionIcon}</Text>
            <View style={{ flex: 1 }}>
              <Text style={s.heroTemp}>
                {weather.tempC}°C{' '}
                <Text style={s.heroCondition}>{weather.conditionLabel}</Text>
              </Text>
              <Text style={s.heroSub}>
                Feels {weather.feelsLikeC}°C • Humidity {weather.humidity}% • Cloud {weather.cloudCover}%
              </Text>
            </View>
          </View>

          <View style={s.metricsGrid}>
            <View style={s.metricCell}>
              <Text style={s.metricLabel}>WIND</Text>
              <Text style={s.metricValue}>
                {weather.windKmh} km/h {weather.windDir}
              </Text>
            </View>
            <View style={s.metricCell}>
              <Text style={s.metricLabel}>PRESSURE</Text>
              <View style={s.pressureRow}>
                <Text style={s.metricValue}>{weather.pressureHpa} hPa</Text>
                <View style={[s.trendPill, pressureBadgeStyle]}>
                  <Text style={s.trendPillText}>{weather.pressureTrend}</Text>
                </View>
              </View>
            </View>
            <View style={s.metricCell}>
              <Text style={s.metricLabel}>MOON</Text>
              <Text style={s.metricValue}>
                {weather.moon?.icon} {weather.moon?.name} ({weather.moon?.illumination}%)
              </Text>
            </View>
            <View style={s.metricCell}>
              <Text style={s.metricLabel}>RAIN</Text>
              <Text style={s.metricValue}>{weather.precipitationMm} mm</Text>
            </View>
          </View>

          <View style={s.hintBox}>
            <Text style={s.hintText}>
              {buildSmartFishingHint({ weather, venueId: weatherVenueId, logs })}
            </Text>
          </View>

          <Text style={s.updatedText}>
            Open-Meteo • Updated {new Date(weather.fetchedAt).toLocaleTimeString()}
          </Text>
        </>
      )}
    </BlockCard>
  );
}

const s = StyleSheet.create({
  refreshBtn: {
    backgroundColor: '#2c1e16',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  refreshBtnText: { color: '#f2e6cf', fontSize: 13, fontWeight: '700' },

  venueRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  venueSelect: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1a2e22',
    borderWidth: 1,
    borderColor: 'rgba(44,30,22,0.35)',
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 36,
  },
  venueSelectText: { color: '#f2e6cf', fontSize: 13, flex: 1 },
  venueArrow: { color: '#f2e6cf', fontSize: 11 },
  gpsBtn: {
    backgroundColor: '#d47a42',
    borderRadius: 8,
    paddingHorizontal: 12,
    justifyContent: 'center',
    height: 36,
  },
  gpsBtnText: { color: '#fff', fontSize: 12, fontWeight: '700' },

  venueDropdown: {
    backgroundColor: '#0d2137',
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.3)',
    borderRadius: 8,
    marginBottom: 10,
    maxHeight: 200,
  },
  venueOption: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,188,212,0.1)',
  },
  venueOptionActive: { backgroundColor: 'rgba(0,172,193,0.15)' },
  venueOptionText: { color: '#e0e0e0', fontSize: 13 },
  venueOptionTextActive: { color: '#00acc1', fontWeight: '600' },

  errorText: { color: '#ef5350', fontSize: 12, marginBottom: 8 },
  loadingText: { color: '#90a4ae', fontSize: 13, fontStyle: 'italic' },

  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  heroIcon: { fontSize: 30 },
  heroTemp: { fontSize: 22, fontWeight: '700', color: '#1a2e22' },
  heroCondition: { fontSize: 14, fontWeight: '600', color: '#2c1e16' },
  heroSub: { fontSize: 11, color: '#4a3b2c', marginTop: 2 },

  metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  metricCell: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: '#1a2e22',
    borderRadius: 8,
    padding: 8,
  },
  metricLabel: { fontSize: 10, fontWeight: '700', color: '#a3b8a8', letterSpacing: 0.8, marginBottom: 2 },
  metricValue: { fontSize: 12, fontWeight: '600', color: '#f2e6cf' },
  pressureRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  trendPill: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  trendFalling: { backgroundColor: '#2e7d32' },
  trendRising: { backgroundColor: '#d47a42' },
  trendSteady: { backgroundColor: '#455a64' },
  trendPillText: { color: '#fff', fontSize: 10, fontWeight: '700' },

  hintBox: {
    backgroundColor: '#1a2e22',
    borderLeftWidth: 3,
    borderLeftColor: '#d47a42',
    borderRadius: 6,
    padding: 9,
    marginBottom: 8,
  },
  hintText: { color: '#f2e6cf', fontSize: 12, lineHeight: 17 },
  updatedText: { color: '#4a3b2c', fontSize: 10, textAlign: 'right' },
});
