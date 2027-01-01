export type CryptoCurrency = "INR" | "USDT";
export type CryptoInterval = "1m" | "5m" | "15m" | "1h" | "1d";
export type OrderSide = "BUY" | "SELL";
export type SocketStatus = "connecting" | "live" | "reconnecting" | "error";

export interface CryptoCandle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface CryptoTickerStats {
  symbol: string;
  lastPrice: number;
  priceChange: number;
  priceChangePercent: number;
  highPrice: number;
  lowPrice: number;
  volume: number;
  updatedAt: number;
}

export interface CryptoHolding {
  currency: CryptoCurrency;
  btcQuantity: number;
  avgBuyPrice: number;
  updatedAt: string;
}

export interface CryptoOrder {
  id: string;
  side: OrderSide;
  currency: CryptoCurrency;
  btcQuantity: number;
  pricePerBtc: number;
  totalAmount: number;
  createdAt: string;
}

export interface CryptoPortfolio {
  currency: CryptoCurrency;
  bankBalance: number;
  holding: CryptoHolding | null;
  recentOrders: CryptoOrder[];
}

export interface PlaceOrderInput {
  side: OrderSide;
  currency: CryptoCurrency;
  totalAmount: number;
}