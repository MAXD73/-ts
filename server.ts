import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const TROY_OUNCE_IN_GRAMS = 31.1034768;

interface MarketRatesPayload {
  usdToEgp: number;
  currencies: Record<string, number>; // Price of 1 unit of currency in EGP
  goldUsdPerOunce: number;
  gold24kEgp: number;
  gold21kEgp: number;
  gold18kEgp: number;
  goldPoundEgp: number;
  updatedAt: string;
  source: string;
  cached: boolean;
}

let cachedRates: MarketRatesPayload | null = null;
let lastFetchMs = 0;
const CACHE_TTL_MS = 45_000;

async function fetchJsonWithTimeout(url: string, timeoutMs = 5000): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from ${url}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchLiveMarketRates(): Promise<MarketRatesPayload> {
  let usdRates: Record<string, number> | null = null;
  let fxSource = 'open.er-api.com';

  try {
    const fxJson = await fetchJsonWithTimeout('https://open.er-api.com/v6/latest/USD', 5000);
    if (fxJson?.result === 'success' && fxJson?.rates?.EGP) {
      usdRates = fxJson.rates;
    }
  } catch {
    // Fall back to jsDelivr currency-api
  }

  if (!usdRates) {
    try {
      const backupFx = await fetchJsonWithTimeout(
        'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json',
        5000,
      );
      if (backupFx?.usd?.egp) {
        fxSource = 'currency-api (CDN)';
        usdRates = {};
        for (const [k, v] of Object.entries(backupFx.usd)) {
          if (typeof v === 'number') {
            usdRates[k.toUpperCase()] = v;
          }
        }
      }
    } catch {
      // Handled below
    }
  }

  let goldUsdPerOunce: number | null = null;
  let goldSource = 'api.gold-api.com';

  try {
    const goldJson = await fetchJsonWithTimeout('https://api.gold-api.com/price/XAU', 5000);
    if (typeof goldJson?.price === 'number' && goldJson.price > 0) {
      goldUsdPerOunce = goldJson.price;
    }
  } catch {
    // Fall back to jsDelivr xau
  }

  if (!goldUsdPerOunce) {
    try {
      const backupGold = await fetchJsonWithTimeout(
        'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/xau.min.json',
        5000,
      );
      if (typeof backupGold?.xau?.usd === 'number' && backupGold.xau.usd > 0) {
        goldUsdPerOunce = backupGold.xau.usd;
        goldSource = 'currency-api (XAU)';
      }
    } catch {
      // Handled below
    }
  }

  if (!usdRates || !usdRates.EGP || !goldUsdPerOunce) {
    if (cachedRates) {
      return { ...cachedRates, cached: true };
    }
    // Last-resort resilient fallback if offline in container
    const fallbackUsdEgp = 50.45;
    const fallbackGoldOz = 3683.8;
    const g24 = (fallbackGoldOz / TROY_OUNCE_IN_GRAMS) * fallbackUsdEgp;
    const g21 = g24 * (21 / 24);
    const g18 = g24 * (18 / 24);
    return {
      usdToEgp: fallbackUsdEgp,
      currencies: {
        EGP: 1,
        USD: fallbackUsdEgp,
        EUR: fallbackUsdEgp / 0.92,
        SAR: fallbackUsdEgp / 3.75,
        AED: fallbackUsdEgp / 3.6725,
        GBP: fallbackUsdEgp / 0.79,
        KWD: fallbackUsdEgp / 0.307,
        QAR: fallbackUsdEgp / 3.64,
      },
      goldUsdPerOunce: fallbackGoldOz,
      gold24kEgp: Number(g24.toFixed(2)),
      gold21kEgp: Number(g21.toFixed(2)),
      gold18kEgp: Number(g18.toFixed(2)),
      goldPoundEgp: Number((g21 * 8).toFixed(2)),
      updatedAt: new Date().toISOString(),
      source: 'احتياطي محلي (غير متصل)',
      cached: true,
    };
  }

  const usdToEgp = usdRates.EGP;
  const targetCodes = ['USD', 'EUR', 'SAR', 'AED', 'GBP', 'KWD', 'QAR'];
  const currencies: Record<string, number> = { EGP: 1 };

  for (const code of targetCodes) {
    const perUsd = usdRates[code];
    if (typeof perUsd === 'number' && perUsd > 0) {
      currencies[code] = Number((usdToEgp / perUsd).toFixed(4));
    }
  }

  const gold24kEgp = (goldUsdPerOunce / TROY_OUNCE_IN_GRAMS) * usdToEgp;
  const gold21kEgp = gold24kEgp * (21 / 24);
  const gold18kEgp = gold24kEgp * (18 / 24);
  const goldPoundEgp = gold21kEgp * 8;

  const payload: MarketRatesPayload = {
    usdToEgp: Number(usdToEgp.toFixed(4)),
    currencies,
    goldUsdPerOunce: Number(goldUsdPerOunce.toFixed(2)),
    gold24kEgp: Number(gold24kEgp.toFixed(2)),
    gold21kEgp: Number(gold21kEgp.toFixed(2)),
    gold18kEgp: Number(gold18kEgp.toFixed(2)),
    goldPoundEgp: Number(goldPoundEgp.toFixed(2)),
    updatedAt: new Date().toISOString(),
    source: `${fxSource} + ${goldSource}`,
    cached: false,
  };

  cachedRates = payload;
  lastFetchMs = Date.now();
  return payload;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  app.get('/api/market-rates', async (req, res) => {
    try {
      const forceRefresh = req.query.force === '1';
      if (!forceRefresh && cachedRates && Date.now() - lastFetchMs < CACHE_TTL_MS) {
        res.json({ ...cachedRates, cached: true });
        return;
      }
      const data = await fetchLiveMarketRates();
      res.json(data);
    } catch (error) {
      console.error('Market rates error:', error);
      res.status(502).json({ error: 'تعذر جلب أسعار السوق حالياً' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
