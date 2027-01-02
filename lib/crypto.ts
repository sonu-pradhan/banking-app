import type {
  CryptoCandle,
  CryptoCurrency,
  CryptoInterval,
  CryptoTickerStats,
} from "@/types/crypto";

export const CRYPTO_PAIR_LABELS: Record<CryptoCurrency, string> = {
  INR: "BTC/INR",
  USDT: "BTC/USDT",
};

export const CRYPTO_INTERVALS: { value: CryptoInterval; label: string }[] = [
  { value: "1m", label: "1m" },
  { value: "5m", label: "5m" },
  { value: "15m", label: "15m" },
  { value: "1h", label: "1H" },
  { value: "1d", label: "1D" },
];

const VALID_INTERVALS = new Set<CryptoInterval>(["1m", "5m", "15m", "1h", "1d"]);

export function normalizeCryptoCurrency(
  raw: string | null | undefined
): CryptoCurrency {
  return raw?.toUpperCase() === "USDT" ? "USDT" : "INR";
}

export function normalizeCryptoInterval(
  raw: string | null | undefined
): CryptoInterval {
  if (raw && VALID_INTERVALS.has(raw as CryptoInterval)) {
    return raw as CryptoInterval;
  }
  return "1h";
}

function toFiniteNumber(value: unknown, fallback = 0): number {
  const num = typeof value === "number" ? value : Number(value);
  return Number.isFinite(num) ? num : fallback;
}

export function parseWsCandle(
  payload: Record<string, unknown> | null | undefined
): CryptoCandle | null {
  if (!payload) return null;

  const rawTime = toFiniteNumber(payload.t ?? payload.time, NaN);
  const open = toFiniteNumber(payload.o ?? payload.open, NaN);
  const high = toFiniteNumber(payload.h ?? payload.high, NaN);
  const low = toFiniteNumber(payload.l ?? payload.low, NaN);
  const close = toFiniteNumber(payload.c ?? payload.close, NaN);
  const volume = toFiniteNumber(payload.v ?? payload.volume, 0);

  if (
    !Number.isFinite(rawTime) ||
    !Number.isFinite(open) ||
    !Number.isFinite(high) ||
    !Number.isFinite(low) ||
    !Number.isFinite(close)
  ) {
    return null;
  }

  const time = rawTime > 1e12 ? Math.floor(rawTime / 1000) : Math.floor(rawTime);
  return { time, open, high, low, close, volume };
}

export function parseWsTicker(
  payload: Record<string, unknown> | null | undefined,
  currency: CryptoCurrency = "INR"
): CryptoTickerStats | null {
  if (!payload) return null;

  return {
    symbol:
      typeof payload.s === "string"
        ? payload.s
        : CRYPTO_PAIR_LABELS[currency],
    lastPrice: toFiniteNumber(payload.c ?? payload.last_price),
    priceChange: toFiniteNumber(payload.p ?? payload.price_change),
    priceChangePercent: toFiniteNumber(payload.P ?? payload.change_24_hour),
    highPrice: toFiniteNumber(payload.h ?? payload.high),
    lowPrice: toFiniteNumber(payload.l ?? payload.low),
    volume: toFiniteNumber(payload.v ?? payload.volume),
    updatedAt: toFiniteNumber(payload.E ?? payload.timestamp, Date.now()),
  };
}

export function formatCryptoPrice(
  value: number,
  currency: CryptoCurrency = "INR"
): string {
  if (!Number.isFinite(value)) {
    return currency === "INR" ? "₹0.00" : "$0.00";
  }

  if (currency === "INR") {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  }

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: value >= 1000 ? 2 : 4,
  }).format(value);
}

export function formatBtcQuantity(value: number): string {
  if (!Number.isFinite(value)) return "0.00000000";
  return value.toFixed(8);
}