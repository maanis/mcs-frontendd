import { useQuery } from "@tanstack/react-query";

/** Free key from https://openweathermap.org/api (put it in .env as VITE_WEATHER_API_KEY). */
const API_KEY = import.meta.env.VITE_WEATHER_API_KEY as string | undefined;

export type Weather = {
  city: string;
  /** °C, rounded */
  temp: number;
  /** "Clear", "Clouds", "Rain", ... */
  condition: string;
};

/**
 * ONE call by city name: GET https://api.openweathermap.org/data/2.5/weather?q=<city>
 * (no coordinates, no geolocation, no second request). Cached for 10 minutes per city.
 */
export function useWeatherQuery(city: string) {
  return useQuery({
    queryKey: ["weather", city.trim().toLowerCase()],
    queryFn: async (): Promise<Weather> => {
      const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&units=metric&appid=${API_KEY}`;
      const response = await fetch(url);
      if (response.status === 401) {
        throw new Error("OpenWeatherMap rejected the API key. Check VITE_WEATHER_API_KEY in .env.");
      }
      if (!response.ok) throw new Error(`Weather request failed (${response.status}).`);
      const data = (await response.json()) as {
        name: string;
        main: { temp: number };
        weather: Array<{ main: string }>;
      };
      return { city: data.name, temp: Math.round(data.main.temp), condition: data.weather[0]?.main ?? "" };
    },
    enabled: Boolean(API_KEY && city.trim()),
    staleTime: 10 * 60_000,
    retry: false,
  });
}
