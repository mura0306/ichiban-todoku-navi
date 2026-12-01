// 為替・暗号資産価格・BTC手数料・ガス代を取得して public/data/latest.json に保存する。
// GitHub Actions から定期実行する想定。Node.js 20 以上（fetch が標準で使える）。
// 取得に失敗した項目は、前回の値をそのまま残す。
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';

const OUT = new URL('../public/data/latest.json', import.meta.url);

async function getJSON(url, init = {}, ms = 15000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { ...init, signal: ctl.signal, headers: { 'user-agent': 'remit-route-simulator', ...(init.headers || {}) } });
    if (!r.ok) throw new Error(`${url} -> HTTP ${r.status}`);
    return await r.json();
  } finally { clearTimeout(t); }
}

// JSON-RPC で gasPrice（wei）を取得
async function gasPrice(rpc) {
  const j = await getJSON(rpc, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_gasPrice', params: [] }),
  });
  const wei = parseInt(j.result, 16);
  if (!(wei > 0)) throw new Error(`${rpc} -> bad gasPrice`);
  return wei;
}

async function main() {
  let prev = {};
  try { prev = JSON.parse(await readFile(OUT, 'utf8')); } catch { /* 初回 */ }
  const out = { ...prev, generatedAt: new Date().toISOString() };
  const now = () => new Date().toISOString();
  const log = [];

  // 1) 為替（米ドル基準）— ExchangeRate-API の無料エンドポイント（表示時に出典リンクが必要）
  try {
    const j = await getJSON('https://open.er-api.com/v6/latest/USD');
    if (j.result !== 'success') throw new Error('er-api result != success');
    out.fx = { base: 'USD', rates: j.rates, updatedAt: new Date(j.time_last_update_unix * 1000).toISOString(), source: 'https://www.exchangerate-api.com' };
    log.push('fx ok');
  } catch (e) { log.push('fx NG: ' + e.message); }

  // 2) 暗号資産の価格（米ドル）— CoinGecko
  let polUsd = prev.prices && prev.prices.POL;
  try {
    const j = await getJSON('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,solana,ripple,tron,polygon-ecosystem-token&vs_currencies=usd');
    out.prices = {
      BTC: j.bitcoin?.usd, ETH: j.ethereum?.usd, SOL: j.solana?.usd, XRP: j.ripple?.usd, TRX: j.tron?.usd,
      POL: j['polygon-ecosystem-token']?.usd, updatedAt: now(), source: 'https://www.coingecko.com',
    };
    polUsd = out.prices.POL;
    log.push('prices ok');
  } catch (e) { log.push('prices NG: ' + e.message); }

  // 3) BTC の手数料率（sat/vB）— mempool.space
  try {
    const j = await getJSON('https://mempool.space/api/v1/fees/recommended');
    out.btcFee = { fastestFee: j.fastestFee, halfHourFee: j.halfHourFee, hourFee: j.hourFee, economyFee: j.economyFee, updatedAt: now(), source: 'https://mempool.space' };
    log.push('btcFee ok');
  } catch (e) { log.push('btcFee NG: ' + e.message); }

  // 4) ガス代 — 公開RPC（publicnode）から gasPrice を取り、1回の送金にかかる米ドルを計算
  const ethUsd = out.prices?.ETH || prev.prices?.ETH;
  const gas = { ...(prev.gas || {}) };
  let gasOk = false;
  const tryGas = async (name, rpc, units, nativeUsd, key) => {
    try {
      const wei = await gasPrice(rpc);
      if (!(nativeUsd > 0)) throw new Error('no native price');
      gas[key] = +(wei * units / 1e18 * nativeUsd).toFixed(6);
      gas[key + 'Gwei'] = +(wei / 1e9).toFixed(4);
      gasOk = true; log.push(`${name} gas ok`);
    } catch (e) { log.push(`${name} gas NG: ${e.message}`); }
  };
  await tryGas('ethereum', 'https://ethereum-rpc.publicnode.com', 21000, ethUsd, 'ethTransferUsd');
  // Base は L1 のデータ手数料が別途かかるため、少し上乗せした値を使う
  await tryGas('base', 'https://base-rpc.publicnode.com', 65000, ethUsd, 'baseErc20Usd');
  if (gas.baseErc20Usd) gas.baseErc20Usd = +Math.max(gas.baseErc20Usd * 2, 0.002).toFixed(6);
  await tryGas('polygon', 'https://polygon-bor-rpc.publicnode.com', 65000, polUsd, 'polygonErc20Usd');
  if (gasOk) { gas.updatedAt = now(); out.gas = gas; }

  // 5) 取引所の板の買値・売値（公開API）から、片道あたりの価格差（%）を計算する
  //    片道の差 = (売値 − 買値) ÷ 中値 ÷ 2。公開APIがない取引所（SBI VCトレード・BITPOINT・Strike）はアプリ側の目安を使う
  const spreads = { ...(prev.spreads || {}) };
  const half = (bid, ask) => { bid = +bid; ask = +ask; if (!(bid > 0 && ask >= bid)) throw new Error('bad book'); return +((ask - bid) / ((ask + bid) / 2) / 2 * 100).toFixed(4); };
  const book = async (ex, asset, fn) => {
    try { (spreads[ex] = spreads[ex] || {})[asset] = await fn(); log.push(`spread ${ex} ${asset} ok`); }
    catch (e) { log.push(`spread ${ex} ${asset} NG: ${e.message}`); }
  };
  for (const a of ['BTC', 'ETH', 'XRP', 'SOL']) {
    await book('bitbank', a, async () => { const j = await getJSON(`https://public.bitbank.cc/${a.toLowerCase()}_jpy/ticker`); return half(j.data.buy, j.data.sell); });
    await book('cb', a, async () => { const j = await getJSON(`https://api.exchange.coinbase.com/products/${a}-USD/ticker`); return half(j.bid, j.ask); });
    await book('kraken', a, async () => { const j = await getJSON(`https://api.kraken.com/0/public/Ticker?pair=${a === 'BTC' ? 'XBT' : a}USD`); const t = Object.values(j.result)[0]; return half(t.b[0], t.a[0]); });
  }
  for (const a of ['BTC', 'ETH', 'XRP']) {
    await book('gmo', a, async () => { const j = await getJSON(`https://api.coin.z.com/public/v1/ticker?symbol=${a}`); return half(j.data[0].bid, j.data[0].ask); });
  }
  await book('bf', 'BTC', async () => { const j = await getJSON('https://api.bitflyer.com/v1/ticker?product_code=BTC_JPY'); return half(j.best_bid, j.best_ask); });
  await book('coincheck', 'BTC', async () => { const j = await getJSON('https://coincheck.com/api/ticker?pair=btc_jpy'); return half(j.bid, j.ask); });
  await book('cb', 'USDT', async () => { const j = await getJSON('https://api.exchange.coinbase.com/products/USDT-USD/ticker'); return half(j.bid, j.ask); });
  // 韓国の取引所（公開API）
  for (const a of ['BTC', 'ETH', 'XRP', 'SOL', 'USDT']) {
    await book('upbit', a, async () => { const j = await getJSON(`https://api.upbit.com/v1/orderbook?markets=KRW-${a}`); const u = j[0].orderbook_units[0]; return half(u.bid_price, u.ask_price); });
    await book('bithumb', a, async () => { const j = await getJSON(`https://api.bithumb.com/public/orderbook/${a}_KRW?count=1`); return half(j.data.bids[0].price, j.data.asks[0].price); });
  }
  if (Object.keys(spreads).length) { spreads.updatedAt = now(); out.spreads = spreads; }

  // 失敗時は取引所ごとに前回の板と取得時刻を残す。
  const btcBooks = { ...prev.btcBooks };
  const btcSources = [
    ['cb', 'https://api.exchange.coinbase.com/products/BTC-USD/book?level=2', j => {
      if (j.auction_mode) throw new Error('auction mode');
      return [j.bids, j.asks, j.time];
    }],
    ['bitbank', 'https://public.bitbank.cc/btc_jpy/depth', j => {
      const d = j.data;
      if (j.success !== 1 || (d.market_type && d.market_type !== 'NORMAL')) throw new Error('market unavailable');
      return [d.bids, d.asks, d.timestamp];
    }],
    ['upbit', 'https://api.upbit.com/v1/orderbook?markets=KRW-BTC', j => {
      const { orderbook_units: rows, timestamp } = j[0];
      return [
        rows.map(row => [row.bid_price, row.bid_size]),
        rows.map(row => [row.ask_price, row.ask_size]),
        timestamp,
      ];
    }],
  ];
  await Promise.all(btcSources.map(async ([key, url, parse]) => {
    try {
      const [rawBids, rawAsks, stamp] = parse(await getJSON(url));
      const levels = (rows, direction) => rows
        .map(([price, qty]) => [+price, +qty])
        .filter(([price, qty]) => Number.isFinite(price) && price > 0 && Number.isFinite(qty) && qty > 0)
        .sort((a, b) => direction * (a[0] - b[0]))
        .slice(0, 100);
      const bids = levels(rawBids, -1), asks = levels(rawAsks, 1);
      if (!bids.length || !asks.length || bids[0][0] >= asks[0][0]) throw new Error('invalid order book');
      const at = stamp == null ? new Date() : new Date(stamp);
      if (!Number.isFinite(at.getTime())) throw new Error('invalid order book timestamp');
      btcBooks[key] = { bids, asks, updatedAt: at.toISOString() };
      log.push(`BTC book ${key} ok`);
    } catch (e) { log.push(`BTC book ${key} NG: ${e.message}`); }
  }));
  if (Object.keys(btcBooks).length) out.btcBooks = btcBooks;

  // 6) Boltz のスワップ手数料と最低額（BTC⇔ライトニング）
  try {
    const sub = await getJSON('https://api.boltz.exchange/v2/swap/submarine');
    const rev = await getJSON('https://api.boltz.exchange/v2/swap/reverse');
    const s1 = sub.BTC && sub.BTC.BTC, r1 = rev.BTC && rev.BTC.BTC;
    if (!s1 || !r1) throw new Error('no BTC pair');
    out.boltz = { submarinePct: s1.fees.percentage, reversePct: r1.fees.percentage, minSats: Math.max(s1.limits.minimal, r1.limits.minimal), updatedAt: now(), source: 'https://api.boltz.exchange' };
    log.push('boltz ok');
  } catch (e) { log.push('boltz NG: ' + e.message); }

  await mkdir(dirname(OUT.pathname), { recursive: true });
  await writeFile(OUT, JSON.stringify(out, null, 2) + '\n');
  console.log(log.join('\n'));
  if (!out.fx && !out.prices) process.exitCode = 1;
}

main();
