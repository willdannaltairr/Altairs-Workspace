import { CalculationMethod, Coordinates, Madhab, PrayerTimes } from "adhan";

export type CityPreset = { id: string; name: string; lat: number; lng: number };

export const CITIES: CityPreset[] = [
  { id: "jakarta", name: "Jakarta", lat: -6.2088, lng: 106.8456 },
  { id: "bandung", name: "Bandung", lat: -6.9175, lng: 107.6191 },
  { id: "yogyakarta", name: "Yogyakarta", lat: -7.7956, lng: 110.3778 },
  { id: "surabaya", name: "Surabaya", lat: -7.2575, lng: 112.7521 },
  { id: "medan", name: "Medan", lat: 3.5952, lng: 98.6722 },
  { id: "makassar", name: "Makassar", lat: -5.1477, lng: 119.4327 },
  { id: "denpasar", name: "Denpasar", lat: -8.6500, lng: 115.2126 },
  { id: "pontianak", name: "Pontianak", lat: -0.0263, lng: 109.3425 },
];

export type PrayerName = "Fajr" | "Sunrise" | "Dhuhr" | "Asr" | "Maghrib" | "Isha";
export type PrayerSchedule = Record<PrayerName, Date>;

export function computePrayerTimes(lat: number, lng: number, date: Date): PrayerSchedule {
  const params = CalculationMethod.MuslimWorldLeague();
  params.madhab = Madhab.Shafi;
  const times = new PrayerTimes(new Coordinates(lat, lng), date, params);
  return {
    Fajr: times.fajr,
    Sunrise: times.sunrise,
    Dhuhr: times.dhuhr,
    Asr: times.asr,
    Maghrib: times.maghrib,
    Isha: times.isha,
  };
}

export function nextPrayer(schedule: PrayerSchedule, now: Date): { name: PrayerName; at: Date } {
  const order: PrayerName[] = ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"];
  for (const name of order) {
    if (schedule[name] > now) return { name, at: schedule[name] };
  }
  return { name: "Fajr", at: new Date(schedule.Fajr.getTime() + 24 * 3600_000) };
}
