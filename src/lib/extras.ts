import { useEffect, useRef, useState } from "react";
import { CITIES, ORIGIN, type City } from "./data";

/* Weather (Open-Meteo) */
export type Weather = { temp: number; code: number; isDay: boolean; high: number | null; low: number | null };
const K_CITY = "180news:city";
const weatherCache = new Map<string, { at: number; data: Weather }>();
async function fetchWeather(city: City): Promise<Weather> {
  const hit = weatherCache.get(city.id);
  if (hit && Date.now() - hit.at < 15 * 60000) return hit.data;
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&current=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min&timezone=Africa%2FJohannesburg&forecast_days=1`;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const d = await r.json();
  const temp = d.current?.temperature_2m; const code = d.current?.weather_code;
  if (typeof temp !== "number" || typeof code !== "number") throw new Error("Unexpected weather response");
  const data: Weather = { temp, code, isDay: d.current?.is_day !== 0, high: typeof d.daily?.temperature_2m_max?.[0] === "number" ? d.daily.temperature_2m_max[0] : null, low: typeof d.daily?.temperature_2m_min?.[0] === "number" ? d.daily.temperature_2m_min[0] : null };
  weatherCache.set(city.id, { at: Date.now(), data });
  return data;
}
export function useWeatherCity() {
  const [cityId, setCityId] = useState<string>(() => { try { const v = localStorage.getItem(K_CITY); return CITIES.some((c) => c.id === v) ? v! : CITIES[0].id; } catch { return CITIES[0].id; } });
  const [state, setState] = useState<{ cityId: string; weather: Weather } | null>(null);
  const city = CITIES.find((c) => c.id === cityId) ?? CITIES[0];
  useEffect(() => {
    let dead = false;
    const load = () => { fetchWeather(city).then((w) => { if (!dead) setState({ cityId: city.id, weather: w }); }).catch(() => { /* keep last */ }); };
    load();
    const t = window.setInterval(load, 15 * 60000);
    return () => { dead = true; window.clearInterval(t); };
  }, [city]);
  const chooseCity = (id: string) => { setCityId(id); try { localStorage.setItem(K_CITY, id); } catch { /* ignore */ } };
  return { city, weather: state && state.cityId === city.id ? state.weather : null, chooseCity };
}

/* Rand (ExchangeRate-API) */
export type RandRates = { usd: number; eur: number; gbp: number; updatedAt: number };
let randPromise: Promise<RandRates | null> | null = null;
function fetchRand(): Promise<RandRates | null> {
  randPromise ??= fetch("https://open.er-api.com/v6/latest/USD").then((r) => r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))).then((j) => {
    const zar = j.rates?.ZAR, eur = j.rates?.EUR, gbp = j.rates?.GBP;
    return j.result !== "success" || !zar || !eur || !gbp ? null : { usd: zar, eur: zar / eur, gbp: zar / gbp, updatedAt: (j.time_last_update_unix ?? 0) * 1000 };
  }).catch(() => { randPromise = null; return null; });
  return randPromise;
}
export function useRand(): RandRates | null {
  const [rates, setRates] = useState<RandRates | null>(null);
  useEffect(() => { let dead = false; fetchRand().then((r) => { if (!dead) setRates(r); }); return () => { dead = true; }; }, []);
  return rates;
}
export const randText = (v: number) => `R${v.toFixed(2)}`;

/* Lotto (/api/lotto via proxy, else saved copy) */
export type LottoGame = { key: string; label: string; drawDate?: string; numbers: number[]; special?: number };
export type LottoData = { fetchedAt?: number; games: LottoGame[] };
let lottoPromise: Promise<LottoData | null> | null = null;
function fetchLotto(): Promise<LottoData | null> {
  lottoPromise ??= (async () => {
    for (const url of ["/api/lotto", "/lotto.json"]) {
      try {
        const r = await fetch(url, { headers: { Accept: "application/json" } });
        if (!r.ok) continue;
        const j = await r.json();
        if (j && Array.isArray(j.games) && j.games.length) return j as LottoData;
      } catch { /* next */ }
    }
    lottoPromise = null; return null;
  })();
  return lottoPromise;
}
export function useLotto(): LottoData | null {
  const [data, setData] = useState<LottoData | null>(null);
  useEffect(() => { let dead = false; fetchLotto().then((d) => { if (!dead) setData(d); }); return () => { dead = true; }; }, []);
  return data;
}
