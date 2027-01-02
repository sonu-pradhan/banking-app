"use server";

import getPool from "@/lib/db";
import type {
  CryptoCurrency,
  CryptoHolding,
  CryptoOrder,
  CryptoPortfolio,
  PlaceOrderInput,
} from "@/types/crypto";

interface HoldingRow {
  currency: CryptoCurrency;
  btc_quantity: string;
  avg_buy_price: string;
  updated_at: Date | string;
}

interface OrderRow {
  id: string;
  side: "BUY" | "SELL";
  currency: CryptoCurrency;
  btc_quantity: string;
  price_per_btc: string;
  total_amount: string;
  created_at: Date | string;
}

interface AccountBalanceRow {
  id: number;
  balance: string;
}

function toIsoString(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : String(value);
}

export async function getCryptoPortfolio(
  userId: number,
  currency: CryptoCurrency
): Promise<CryptoPortfolio> {
  const [accountRes, holdingRes, ordersRes] = await Promise.all([
    getPool.query<AccountBalanceRow>(
      `SELECT id, balance
       FROM accounts
       WHERE user_id = $1 AND currency = $2
       ORDER BY id ASC
       LIMIT 1`,
      [userId, currency]
    ),
    getPool.query<HoldingRow>(
      `SELECT currency, btc_quantity, avg_buy_price, updated_at
       FROM crypto_holdings
       WHERE user_id = $1 AND currency = $2`,
      [userId, currency]
    ),
    getPool.query<OrderRow>(
      `SELECT id, side, currency, btc_quantity, price_per_btc, total_amount, created_at
       FROM crypto_orders
       WHERE user_id = $1 AND currency = $2
       ORDER BY created_at DESC
       LIMIT 20`,
      [userId, currency]
    ),
  ]);

  const bankBalance =
    accountRes.rows.length > 0 ? Number(accountRes.rows[0].balance) : 0;

  const holdingRow = holdingRes.rows[0];
  const holding: CryptoHolding | null = holdingRow
    ? {
        currency: holdingRow.currency,
        btcQuantity: Number(holdingRow.btc_quantity),
        avgBuyPrice: Number(holdingRow.avg_buy_price),
        updatedAt: toIsoString(holdingRow.updated_at),
      }
    : null;

  const recentOrders: CryptoOrder[] = ordersRes.rows.map((row: OrderRow) => ({
    id: row.id,
    side: row.side,
    currency: row.currency,
    btcQuantity: Number(row.btc_quantity),
    pricePerBtc: Number(row.price_per_btc),
    totalAmount: Number(row.total_amount),
    createdAt: toIsoString(row.created_at),
  }));

  return {
    currency,
    bankBalance,
    holding,
    recentOrders,
  };
}

export async function placeCryptoOrder(
  userId: number,
  input: PlaceOrderInput,
  marketPricePerBtc: number
): Promise<{ order: CryptoOrder; portfolio: CryptoPortfolio }> {
  const { side, currency, totalAmount } = input;

  if (!Number.isFinite(totalAmount) || totalAmount <= 0) {
    throw new Error("Order amount must be greater than zero.");
  }
  if (!Number.isFinite(marketPricePerBtc) || marketPricePerBtc <= 0) {
    throw new Error("Invalid live market price.");
  }

  const btcQuantity = Number((totalAmount / marketPricePerBtc).toFixed(8));
  if (btcQuantity <= 0) {
    throw new Error("Order size is too small to fill.");
  }

  const client = await getPool.connect();

  try {
    await client.query("BEGIN");

    const accountRes = await client.query<AccountBalanceRow>(
      `SELECT id, balance
       FROM accounts
       WHERE user_id = $1 AND currency = $2
       ORDER BY id ASC
       LIMIT 1
       FOR UPDATE`,
      [userId, currency]
    );

    if (accountRes.rows.length === 0) {
      throw new Error(`No ${currency} bank account found for this user.`);
    }

    const account = accountRes.rows[0];
    const currentBalance = Number(account.balance);

    const holdingRes = await client.query<HoldingRow>(
      `SELECT currency, btc_quantity, avg_buy_price, updated_at
       FROM crypto_holdings
       WHERE user_id = $1 AND currency = $2
       FOR UPDATE`,
      [userId, currency]
    );

    const prevBtc = holdingRes.rows[0]
      ? Number(holdingRes.rows[0].btc_quantity)
      : 0;
    const prevAvg = holdingRes.rows[0]
      ? Number(holdingRes.rows[0].avg_buy_price)
      : 0;

    if (side === "BUY") {
      if (currentBalance < totalAmount) {
        throw new Error(`Insufficient ${currency} balance for this buy order.`);
      }

      await client.query(
        `UPDATE accounts
         SET balance = balance - $1
         WHERE id = $2`,
        [totalAmount, account.id]
      );

      const newBtc = Number((prevBtc + btcQuantity).toFixed(8));
      const newAvg =
        newBtc > 0
          ? Number(((prevBtc * prevAvg + totalAmount) / newBtc).toFixed(4))
          : 0;

      await client.query(
        `INSERT INTO crypto_holdings (user_id, currency, btc_quantity, avg_buy_price, updated_at)
         VALUES ($1, $2, $3, $4, NOW())
         ON CONFLICT (user_id, currency)
         DO UPDATE SET
           btc_quantity = EXCLUDED.btc_quantity,
           avg_buy_price = EXCLUDED.avg_buy_price,
           updated_at = NOW()`,
        [userId, currency, newBtc, newAvg]
      );
    } else {
      if (prevBtc < btcQuantity) {
        throw new Error("Insufficient BTC holdings to cover this sell order.");
      }

      const newBtc = Number((prevBtc - btcQuantity).toFixed(8));
      const newAvg = newBtc === 0 ? 0 : prevAvg;

      await client.query(
        `UPDATE accounts
         SET balance = balance + $1
         WHERE id = $2`,
        [totalAmount, account.id]
      );

      await client.query(
        `INSERT INTO crypto_holdings (user_id, currency, btc_quantity, avg_buy_price, updated_at)
         VALUES ($1, $2, $3, $4, NOW())
         ON CONFLICT (user_id, currency)
         DO UPDATE SET
           btc_quantity = EXCLUDED.btc_quantity,
           avg_buy_price = EXCLUDED.avg_buy_price,
           updated_at = NOW()`,
        [userId, currency, newBtc, newAvg]
      );
    }

    const orderRes = await client.query<OrderRow>(
      `INSERT INTO crypto_orders
         (user_id, side, currency, btc_quantity, price_per_btc, total_amount)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, side, currency, btc_quantity, price_per_btc, total_amount, created_at`,
      [userId, side, currency, btcQuantity, marketPricePerBtc, totalAmount]
    );

    await client.query("COMMIT");

    const row = orderRes.rows[0];
    const order: CryptoOrder = {
      id: row.id,
      side: row.side,
      currency: row.currency,
      btcQuantity: Number(row.btc_quantity),
      pricePerBtc: Number(row.price_per_btc),
      totalAmount: Number(row.total_amount),
      createdAt: toIsoString(row.created_at),
    };

    const portfolio = await getCryptoPortfolio(userId, currency);
    return { order, portfolio };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}