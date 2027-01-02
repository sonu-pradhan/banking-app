"use client";

import { useEffect, useRef, useState } from "react";
import {
  CRYPTO_PAIR_LABELS,
  parseWsCandle,
  parseWsTicker,
} from "@/lib/crypto";
import type {
  CryptoCandle,
  CryptoCurrency,
  CryptoInterval,
  CryptoTickerStats,
  SocketStatus,
} from "@/types/crypto";

interface UseCryptoSocketOptions {
  currency: CryptoCurrency;
  interval: CryptoInterval;
  wsUrl?: string;
}

const MAX_CANDLES = 120;
const BASE_BACKOFF_MS = 1000;
const MAX_BACKOFF_MS = 15000;

function getFallbackPrice(currency: CryptoCurrency): number {
  return currency === "INR" ? 7850000 : 92000;
}

export function useCryptoSocket({
  currency,
  interval,
  wsUrl,
}: UseCryptoSocketOptions) {
  const [status, setStatus] = useState<SocketStatus>("connecting");
  const [candles, setCandles] = useState<CryptoCandle[]>([]);
  const [ticker, setTicker] = useState<CryptoTickerStats>(() => ({
    symbol: CRYPTO_PAIR_LABELS[currency],
    lastPrice: getFallbackPrice(currency),
    priceChange: 0,
    priceChangePercent: 0,
    highPrice: getFallbackPrice(currency),
    lowPrice: getFallbackPrice(currency),
    volume: 0,
    updatedAt: Date.now(),
  }));

  const reconnectAttemptsRef = useRef(0);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fallbackTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    let isCancelled = false;
    let socket: WebSocket | null = null;

    reconnectAttemptsRef.current = 0;
    setStatus("connecting");

    const startSimulatedTicks = () => {
      if (fallbackTimerRef.current) clearInterval(fallbackTimerRef.current);

      let currentPrice = getFallbackPrice(currency);
      const stepScale = currency === "INR" ? 3500 : 45;

      fallbackTimerRef.current = setInterval(() => {
        if (isCancelled) return;

        const delta = (Math.random() - 0.48) * stepScale;
        currentPrice = Math.max(1, Number((currentPrice + delta).toFixed(2)));
        const nowSec = Math.floor(Date.now() / 1000);

        setStatus("live");
        setTicker((prev) => ({
          symbol: CRYPTO_PAIR_LABELS[currency],
          lastPrice: currentPrice,
          priceChange: Number((currentPrice - prev.lastPrice).toFixed(2)),
          priceChangePercent:
            prev.lastPrice > 0
              ? Number(
                  (((currentPrice - prev.lastPrice) / prev.lastPrice) * 100).toFixed(
                    2
                  )
                )
              : 0,
          highPrice: Math.max(prev.highPrice || currentPrice, currentPrice),
          lowPrice:
            prev.lowPrice > 0
              ? Math.min(prev.lowPrice, currentPrice)
              : currentPrice,
          volume: Number((prev.volume + Math.random() * 1.4).toFixed(2)),
          updatedAt: Date.now(),
        }));

        setCandles((prev) => {
          const last = prev[prev.length - 1];
          if (!last || nowSec - last.time >= 5) {
            const next: CryptoCandle = {
              time: nowSec,
              open: last ? last.close : currentPrice,
              high: currentPrice,
              low: currentPrice,
              close: currentPrice,
              volume: 1,
            };
            return [...prev.slice(-(MAX_CANDLES - 1)), next];
          }

          const updated: CryptoCandle = {
            ...last,
            high: Math.max(last.high, currentPrice),
            low: Math.min(last.low, currentPrice),
            close: currentPrice,
            volume: Number((last.volume + 0.25).toFixed(2)),
          };
          return [...prev.slice(0, -1), updated];
        });
      }, 2000);
    };

    const connect = () => {
      if (isCancelled) return;

      if (!wsUrl) {
        startSimulatedTicks();
        return;
      }

      try {
        socket = new WebSocket(wsUrl);
      } catch {
        setStatus("error");
        startSimulatedTicks();
        return;
      }

      socket.onopen = () => {
        if (isCancelled) return;
        reconnectAttemptsRef.current = 0;
        setStatus("live");
        socket?.send(
          JSON.stringify({
            type: "subscribe",
            currency,
            interval,
          })
        );
      };

      socket.onmessage = (event) => {
        if (isCancelled) return;
        try {
          const data = JSON.parse(String(event.data)) as Record<string, unknown>;
          const nextTicker = parseWsTicker(
            (data.ticker as Record<string, unknown>) ?? data,
            currency
          );
          if (nextTicker && nextTicker.lastPrice > 0) {
            setTicker(nextTicker);
          }

          const nextCandle = parseWsCandle(
            (data.candle as Record<string, unknown>) ?? data
          );
          if (nextCandle) {
            setCandles((prev) => {
              const last = prev[prev.length - 1];
              if (!last) return [nextCandle];
              if (last.time === nextCandle.time) {
                return [...prev.slice(0, -1), nextCandle];
              }
              return [...prev.slice(-(MAX_CANDLES - 1)), nextCandle];
            });
          }
        } catch {
        }
      };

      socket.onerror = () => {
        if (!isCancelled) setStatus("error");
      };

      socket.onclose = () => {
        if (isCancelled) return;
        setStatus("reconnecting");
        const attempt = reconnectAttemptsRef.current++;
        const delay = Math.min(
          BASE_BACKOFF_MS * 2 ** attempt,
          MAX_BACKOFF_MS
        );
        reconnectTimerRef.current = setTimeout(connect, delay);
      };
    };

    connect();

    return () => {
      isCancelled = true;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (fallbackTimerRef.current) clearInterval(fallbackTimerRef.current);
      if (socket && socket.readyState <= WebSocket.OPEN) {
        socket.close(1000, "Effect cleanup");
      }
    };
  }, [currency, interval, wsUrl]);

  return { status, ticker, candles };
}