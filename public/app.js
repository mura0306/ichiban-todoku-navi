// 送金ルート比較シミュレーター
{
const PERSON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="8" r="4.2"/><path d="M3.5 21c.6-4.6 4-7.3 8.5-7.3s7.9 2.7 8.5 7.3z"/></svg>';
document.querySelectorAll('[data-ava]').forEach(e => e.innerHTML = PERSON);
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ===== 国 =====
// bank: 銀行の海外送金（米ドル換算の目安） out=送金手数料 in=受取手数料 fx=両替の上乗せ%
// ex: 暗号資産取引所（目安） trade=売買% in/out=現地通貨の入出金（米ドル換算） assets=扱う資産 ln=ライトニング入出金に対応
const C = {
  US: { n: 'アメリカ', f: '🇺🇸', cur: 'USD', g: 'dev' },
  JP: { n: '日本', f: '🇯🇵', cur: 'JPY', g: 'dev' },
  KR: { n: '韓国', f: '🇰🇷', cur: 'KRW', g: 'dev' },
};
const CGROUPS = {
  dev: '対応している国（公式の手数料を確認できた国から順に追加しています）',
};
const WISE_SRC = ['USD', 'JPY']; // 韓国ウォンからの送金は確認できていないため対象外
const PP_SEND = ['US']; // 日本・韓国の個人アカウントからの海外個人間送金の手数料は確認できていないため対象外
const PP_RECV = ['US', 'JP'];

// ===== 通貨 =====
const FIAT = {
  USD: ['米ドル', '$'], JPY: ['日本円', '¥'], GBP: ['英ポンド', '£'], EUR: ['ユーロ', '€'], CAD: ['カナダドル', 'C$'],
  AUD: ['豪ドル', 'A$'], CHF: ['スイスフラン', 'Fr'], SGD: ['シンガポールドル', 'S$'], KRW: ['韓国ウォン', '₩'],
  HKD: ['香港ドル', '$'], AED: ['UAEディルハム', 'Dh'], SAR: ['サウジリヤル', 'SR'], INR: ['インドルピー', '₹'],
  MXN: ['メキシコペソ', '$'], PHP: ['フィリピンペソ', '₱'], EGP: ['エジプトポンド', '£'], PKR: ['パキスタンルピー', '₨'],
  CNY: ['人民元', '元'], BDT: ['バングラデシュタカ', '৳'], NGN: ['ナイジェリアナイラ', '₦'], VND: ['ベトナムドン', '₫'], BRL: ['ブラジルレアル', 'R$'],
};
const CRYPTO = {
  BTC: { name: 'ビットコイン', sym: '₿', g: 'crypto', ds: 'オンチェーン／ライトニング', usd: 1000 },
  ETH: { name: 'イーサリアム', sym: 'Ξ', g: 'crypto', ds: 'イーサリアムのネットワーク', usd: 1000 },
  SOL: { name: 'ソラナ', sym: 'S', g: 'crypto', ds: '速くて安い送金', usd: 1000 },
  XRP: { name: 'XRP', sym: 'X', g: 'crypto', ds: 'XRPレジャー', usd: 1000 },
  USDC: { name: 'USDC', sym: '$', g: 'stable', ds: '米ドルと1:1（Circle発行）', usd: 1000 },
  USDT: { name: 'USDT', sym: '₮', g: 'stable', ds: '米ドルと1:1。日本・EUなどでは扱いに制限', usd: 1000 },
  JPYC: { name: 'JPYC', sym: '¥', g: 'stable', ds: '日本円と1:1。日本のJPYC EXで発行・償還', usd: 1000 },
};
const GROUPS = { fiat: '法定通貨', crypto: '暗号資産', stable: 'ステーブルコイン' };
const isFiat = a => !!FIAT[a];
function asset(a) {
  if (isFiat(a)) return { name: FIAT[a][0], sym: FIAT[a][1], g: 'fiat', ds: a };
  return CRYPTO[a];
}
const aname = a => asset(a).name;

// ===== 相場（取得できないときの仮の値。米ドル1あたり） =====
const FX0 = { USD: 1, JPY: 155, GBP: 0.75, EUR: 0.87, CAD: 1.38, AUD: 1.52, CHF: 0.8, SGD: 1.3, KRW: 1400, HKD: 7.8, AED: 3.6725, SAR: 3.75, INR: 88, MXN: 18.5, PHP: 58, EGP: 48, PKR: 282, CNY: 7.1, BDT: 122, NGN: 1500, VND: 26000, BRL: 5.4 };
const rate = { fx: { ...FX0 }, BTC: 90000, ETH: 3000, SOL: 150, XRP: 2, TRX: 0.3 };
const src = { fx: null, prices: null, btcFee: null, gas: null };

function px(a) {
  if (a === 'USDC' || a === 'USDT') return 1;
  if (a === 'JPYC') return 1 / rate.fx.JPY;
  if (isFiat(a)) return 1 / rate.fx[a];
  return rate[a];
}
const toUSD = (a, x) => x * px(a);
const fromUSD = (a, u) => u / px(a);

function fmt(a, x) {
  if (!isFinite(x)) return '-';
  if (isFiat(a)) {
    try { return new Intl.NumberFormat('en-US', { style: 'currency', currency: a, currencyDisplay: 'narrowSymbol' }).format(x); }
    catch (e) { return Math.round(x).toLocaleString() + ' ' + a; }
  }
  if (a === 'JPYC') return Math.round(x).toLocaleString('ja-JP') + ' JPYC';
  if (a === 'USDC' || a === 'USDT') return x.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ' + a;
  if (a === 'BTC' && x < 0.001) return Math.round(x * 1e8).toLocaleString() + ' sats';
  if (x > 0 && x < 1) return x.toFixed(Math.min(12, 3 - Math.floor(Math.log10(x)))).replace(/0+$/, '').replace(/\.$/, '') + ' ' + a;
  const d = a === 'XRP' ? 2 : a === 'SOL' ? 4 : 6;
  return (+x.toFixed(d)).toLocaleString('en-US', { maximumFractionDigits: d }) + ' ' + a;
}
// ブラウザの言語設定から表示通貨を決める（例: ja-JP → 日本円）
const REGION_CUR = { US: 'USD', JP: 'JPY', GB: 'GBP', DE: 'EUR', FR: 'EUR', IT: 'EUR', ES: 'EUR', NL: 'EUR', BE: 'EUR', AT: 'EUR', IE: 'EUR', PT: 'EUR', FI: 'EUR', GR: 'EUR',
  CA: 'CAD', AU: 'AUD', NZ: 'NZD', CH: 'CHF', SG: 'SGD', KR: 'KRW', HK: 'HKD', TW: 'TWD', CN: 'CNY', TH: 'THB', MY: 'MYR', ID: 'IDR', VN: 'VND', PH: 'PHP',
  IN: 'INR', PK: 'PKR', BD: 'BDT', AE: 'AED', SA: 'SAR', EG: 'EGP', NG: 'NGN', MX: 'MXN', BR: 'BRL', AR: 'ARS', TR: 'TRY', SE: 'SEK', NO: 'NOK', DK: 'DKK', PL: 'PLN', ZA: 'ZAR' };
const LANG_REGION = { ja: 'JP', ko: 'KR', zh: 'CN', de: 'DE', fr: 'FR', it: 'IT', es: 'ES', pt: 'BR', hi: 'IN', vi: 'VN', th: 'TH', id: 'ID', tr: 'TR', ar: 'AE', en: 'US' };
function browserRegion() {
  for (const l of (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en-US'])) {
    try { const loc = new Intl.Locale(l); const r = loc.region || (loc.maximize && loc.maximize().region) || LANG_REGION[loc.language]; if (r) return r; } catch (e) { /* 次へ */ }
  }
  return 'US';
}
const REGION = browserRegion();
const dispCur = () => { const c = REGION_CUR[REGION]; return c && rate.fx[c] > 0 ? c : 'USD'; };
const fmtCost = u => { const D = dispCur(), v = fromUSD(D, u); return v > 0 && v < (D === 'JPY' ? 1 : 0.01) ? (D === 'JPY' ? '1円未満' : '0.01未満') : fmt(D, v); };
// 金額のあとに、表示通貨での目安を添える
function withLocal(a, x) {
  const D = dispCur();
  const same = a === D || (a === 'JPYC' && D === 'JPY') || ((a === 'USDC' || a === 'USDT') && D === 'USD');
  return same ? fmt(a, x) : `${fmt(a, x)}<span class="loc">≈ ${fmt(D, fromUSD(D, toUSD(a, x)))}</span>`;
}
function human(min) {
  if (min < 1) return '数秒';
  if (min < 60) return '約' + Math.round(min) + '分';
  if (min < 1440) return '約' + Math.round(min / 60) + '時間';
  return '約' + Math.round(min / 1440) + '日';
}
function niceAmount(usd, a) {
  const v = fromUSD(a, usd);
  if (!isFiat(a) && a !== 'JPYC') return +v.toPrecision(2);
  const p = Math.pow(10, Math.max(0, Math.floor(Math.log10(v)) - 1));
  return Math.round(v / p) * p;
}

// ===== 前提（編集可能） =====
// 形式: [キー, 項目, 値, 単位, 根拠, 出典URL, 公式で確認できたか]
const META = [
  ['共通'],
  ['corr', '中継銀行（コルレス）が差し引く手数料', 18, 'USD', '中継銀行の数や銀行ごとに変わり、事前にはわかりません。KB국민은행が「送金人負担」を選んだときに先に受け取る額（USD 18）を目安として使っています', 'https://kbthink.com/fx/overseas-remittance-fees.html', false],
  ['wiseUsdFix', 'Wise：米ドルを送る固定手数料', 7.79, 'USD', 'Wise公式「米ドルで日本へ送る場合：7.79 USD＋両替額の0.36%」。支払い方法や時期で変わります', 'https://wise.com/jp/send-money/send-money-to-japan?lang=en', true],
  ['wiseUsdPct', 'Wise：米ドルを送る変動手数料', 0.36, '%', '同上', 'https://wise.com/jp/send-money/send-money-to-japan?lang=en', true],
  ['wiseJpyFix', 'Wise：日本円を送る固定手数料', 265, 'JPY', 'Wise公式「日本円から米ドル：265円＋両替額の0.73%」', 'https://wise.com/jp/wishes/', true],
  ['wiseJpyPct', 'Wise：日本円を送る変動手数料', 0.73, '%', '同上', 'https://wise.com/jp/wishes/', true],
  ['ppPct', 'PayPal：アメリカからの海外個人間送金', 5, '%', 'PayPal米国の手数料表「5.00%、最低0.99 USD・最高4.99 USD」', 'https://www.paypal.com/us/digital-wallet/paypal-consumer-fees', true],
  ['ppFx', 'PayPal：個人間送金の通貨換算', 4, '%', 'PayPal米国の手数料表「個人間送金の通貨換算は4.00%」', 'https://www.paypal.com/us/digital-wallet/paypal-consumer-fees', true],
  ['ppJpOut', 'PayPal日本：5万円未満の銀行引き出し手数料', 250, 'JPY', '公式ヘルプは「5万円未満は手数料がかかる」とだけ書いていて、金額を確認できていません（250円で仮置き）', 'https://www.paypal.com/jp/cshelp/article/paypal%E3%82%A2%E3%82%AB%E3%82%A6%E3%83%B3%E3%83%88%E3%81%8B%E3%82%89%E8%B3%87%E9%87%91%E3%82%92%E5%BC%95%E3%81%8D%E5%87%BA%E3%81%99%E3%81%AB%E3%81%AF%E3%81%A9%E3%81%86%E3%81%99%E3%82%8C%E3%81%B0%E3%82%88%E3%81%84%E3%81%A7%E3%81%99%E3%81%8B-help394', false],
  ['bankXfer', '日本の銀行振込手数料（取引所・JPYC EXへの入金）', 150, 'JPY', '使う銀行で0円〜数百円と違うため、決めようがありません（150円で仮置き）', '', false],
  ['jpTT', '日本の銀行の為替手数料（銀行を指定しないとき）', 1, '円', 'みずほ銀行は「1米ドルあたり1円」と明記。ほかの銀行は銀行ごとの値を使います', 'https://www.mizuhobank.co.jp/setsumeisho/pdf/gaikoku_soukin_hishimuke.pdf', true],
  ['usBankFx', 'アメリカの銀行の両替の上乗せ', 3, '%', 'Chase・Bank of America・Wells Fargo・Citiはいずれも「為替レートに上乗せがある」とだけ書いていて、率を公表していません（3%で仮置き）', 'https://www.bankofamerica.com/salesservices/deposits/resources/personal-schedule-fees/', false],
  ['krBankFx', '韓国の銀行の両替の上乗せ', 1.75, '%', '韓国の銀行の送金レートの幅を公式ページで確認できていません（1.75%で仮置き）', '', false],
  ['取引所（アメリカ）'],
  ['cbTrade', 'Coinbase：売買手数料', 0.6, '%', 'Coinbase Advancedのテイカーは0.05〜0.60%（取引量が少ない人は0.60%）', 'https://help.coinbase.com/en/pro/trading-and-funding/trading-rules-and-fees/fees', true],
  ['cbUsdt', 'Coinbase：USDTの売買', 0.1, '%', '確認できていません', '', false],
  ['cbLN', 'Coinbase：ライトニング送金', 0.2, '%', '確認できていません', '', false],
  ['krTrade', 'Kraken：売買手数料', 0.8, '%', 'Kraken Proの最初の段階（Tier 1）のテイカー', 'https://www.kraken.com/pro/fees', true],
  ['krLN', 'Kraken：ライトニング出金', 0.1, '%', 'Krakenの出金手数料表「Lightning：0.1%・最低0.00001 BTC」', 'https://support.kraken.com/hc/en-us/articles/360000767986-Cryptocurrency-withdrawal-fees-and-minimums', true],
  ['strikeTrade', 'Strike：BTCの売買手数料', 0.89, '%', 'Strikeの手数料段階（月5,000ドル未満は0.89%）', 'https://strike.me/support/what-are-the-trading-fees/', true],
  ['取引所（日本）'],
  ['sbiTrade', 'SBI VCトレード：BTC・ETH・XRPの売買', 0.05, '%', '公式ページの記載が食い違っています（VCTRADE Proの紹介ページは「無料」、移管案内ページは「テイカー0.05%」）。高いほうの0.05%を使っています', 'https://www.sbivc.co.jp/bpj_vct', false],
  ['sbiSpread', 'SBI VCトレード：SOLの販売所スプレッド', 1, '%', 'SOLは販売所のみ。販売所の価格差は公表されていません（1%で仮置き）', '', false],
  ['sbiUsdc', 'SBI VCトレード：USDCの販売所スプレッド', 0.5, '%', 'USDCは販売所のみ。価格差は公表されていません（0.5%で仮置き）', '', false],
  ['bfIn', 'bitFlyer：クイック入金', 330, 'JPY', 'ドコモSMTBネット銀行以外からのクイック入金', 'https://bitflyer.com/ja-jp/s/commission', true],
  ['bfTrade', 'bitFlyer：かんたん取引所の売買', 0.15, '%', '「0.01〜0.15%」の上限（取引量が少ない人の値）', 'https://bitflyer.com/ja-jp/s/commission', true],
  ['bfOutLo', 'bitFlyer：日本円出金（3万円未満）', 550, 'JPY', '三井住友銀行以外への出金', 'https://bitflyer.com/ja-jp/s/commission', true],
  ['bfOutHi', 'bitFlyer：日本円出金（3万円以上）', 770, 'JPY', '同上', 'https://bitflyer.com/ja-jp/s/commission', true],
  ['bfBtcSend', 'bitFlyer：BTCの外部送付', 0.0004, 'BTC', 'bitFlyerの手数料表', 'https://bitflyer.com/ja-jp/s/commission', true],
  ['gmoTrade', 'GMOコイン：取引所の売買', 0.05, '%', '取引所（現物）のテイカー0.05%（BTC・ETH・XRP）', 'https://coin.z.com/jp/corp/guide/fees/', true],
  ['exLN', 'その他の取引所：ライトニング出金', 0.05, '%', '確認できていません', '', false],
  ['ネットワーク（自動取得あり）'],
  ['satvb', 'BTCのオンチェーン手数料率', 3, 'sat/vB', 'mempool.spaceの「30分以内」の推奨値を自動取得', 'https://mempool.space', true],
  ['vbytes', 'BTC 1回の送金のデータ量', 141, 'vB', 'SegWit（P2WPKH）の1入力2出力の計算値（10.5＋68＋31×2）', '', true],
  ['ethUsd', 'イーサリアム：1回の送金', 0.1, 'USD', '21,000ガス（送金に必要な量はプロトコルで固定）×公開ノードから取得したガス価格', 'https://ethereum.org/en/developers/docs/gas/', true],
  ['usdcUsd', 'USDC（Base）：1回の送金', 0.01, 'USD', 'トークン送金は65,000ガスと仮定（実際は数万ガスで変動。BaseはL1のデータ手数料も別にかかる）', '', false],
  ['jpycUsd', 'JPYC（Polygon）：1回の送金', 0.01, 'USD', 'トークン送金は65,000ガスと仮定×公開ノードのガス価格', '', false],
  ['lnPct', 'ライトニングの経路手数料（割合）', 0.01, '%', '経路のノードごとに違い、ネットワーク全体の公式統計がありません（0.01%で仮置き）', '', false],
  ['lnBase', 'ライトニングの経路手数料（固定）', 10, 'sats', '同上（10 satsで仮置き）', '', false],
  ['boltzSub', 'Boltz：オンチェーン→ライトニング', 0.1, '%', 'BoltzのAPIから自動取得（取得できないときの値は未確認）', 'https://api.docs.boltz.exchange/swap-limits-and-fees.html', false],
  ['boltzRev', 'Boltz：ライトニング→オンチェーン', 0.5, '%', 'BoltzのAPIから自動取得（取得できないときはBreezの説明にある0.5%）', 'https://doc.breez.technology/What-are-the-Breez-Fees.html', false],
  ['boltzMin', 'Boltz：スワップの最低額', 25000, 'sats', 'BoltzのAPIから自動取得（取得できないときの値は未確認）', 'https://api.docs.boltz.exchange/swap-limits-and-fees.html', false],
  ['exMinUsd', 'Coinbaseの最小取引額', 1, 'USD', '以前の調査でCoinbaseのヘルプから確認した値（出典URLを記録できていません）', '', false],
  ['solRent', 'SOL：新しいウォレットに必要な最低残高', 0.00089088, 'SOL', 'データ0バイトのアカウントのレント免除額（890,880 lamports）。出典URLを記録できていません', '', false],
  ['xrpReserve', 'XRP：新しいウォレットに必要な最低残高', 1, 'XRP', 'XRP Ledgerのベースリザーブ（2024年12月から1 XRP）', 'https://xrpl.org/docs/concepts/accounts/reserves', true],
];
const P = {};
META.forEach(m => { if (m.length > 1) P[m[0]] = m[2]; });
const AUTO = new Set(); // 自動取得で上書きされたキー

// ===== ネットワーク =====
const CHAIN = { BTC: 'ビットコイン', ETH: 'イーサリアム', SOL: 'ソラナ', XRP: 'XRPレジャー', USDC: 'Base', USDT: 'Tron', JPYC: 'Polygon' };
// 日本の取引所はUSDCをイーサリアムで入出庫する想定。日本がからむときはUSDCもイーサリアムで送る
let USDC_CHAIN = 'Base';
const chainName = a => a === 'USDC' && USDC_CHAIN === 'ETH' ? 'イーサリアム' : CHAIN[a];
// 1ブロック（1回の承認）にかかる時間（分）。ビットコインはCoinbaseヘルプの「約10分」、それ以外は各チェーンの設計上の値（未確認の目安）
const BLOCK_MIN = { BTC: 10, ETH: 0.2, SOL: 0.4 / 60, XRP: 4 / 60, USDT: 3 / 60, JPYC: 2 / 60 };
const blockMin = a => a === 'USDC' ? (USDC_CHAIN === 'ETH' ? BLOCK_MIN.ETH : 2 / 60) : BLOCK_MIN[a];
// 取引所が入金を反映するまでに求める承認回数（公式ページで確認できたものだけ）
const CONF = {
  cb: { BTC: 2, ETH: 14 }, // Coinbase：「Ethereumとその他のERC20は14回」→ イーサリアム上のUSDCも14回
  kraken: { BTC: 3 },
  bitbank: { BTC: 2, XRP: 6, ETH: 24 },
};
// Solana：1署名5,000 lamports（公式）／XRP：10 drops（公式）／Tron：USDT送金は64,285エネルギー×100 sun（Dwellirの実測。新しいアドレスあては130,285）
const netUSD = a => ({ BTC: P.satvb * P.vbytes / 1e8 * rate.BTC, ETH: P.ethUsd, SOL: 0.000005 * rate.SOL, XRP: 0.00001 * rate.XRP, USDC: USDC_CHAIN === 'ETH' ? P.ethUsd * 65000 / 21000 : P.usdcUsd, USDT: 64285 * 100 / 1e6 * rate.TRX, JPYC: P.jpycUsd }[a]);

// ===== 取引所・発行体 =====
// 取引所・発行体。src=出典、unv=公式で確認できていない点（「数字の根拠」パネルに表示）
// inp/out は入出金にかかる時間（分）を返す。時間が確認できないものは r.tu() で「時間未確認」にする
const yen = r => toUSD(r.asset, r.amt) * rate.fx.JPY;
const won = r => toUSD(r.asset, r.amt) * rate.fx.KRW;
const EX = {
  // ---- アメリカ ----
  cb: { full: 'Coinbase（取引所）', c: 'US', ln: true, lnFee: () => P.cbLN,
    src: 'https://help.coinbase.com/en/pro/trading-and-funding/trading-rules-and-fees/fees', unv: ['ライトニング送金の手数料', 'USDTの売買コスト', 'ACH入出金にかかる日数'],
    inp: r => { r.fix('USD', 0, '銀行からACH入金（無料）'); r.tu('CoinbaseのACH入金'); return 1440; },
    out: r => { r.fix('USD', 0, 'ACHで銀行へ出金（無料）'); r.tu('CoinbaseのACH出金'); return 2880; },
    trade: a => a === 'USDC' ? 0 : a === 'USDT' ? P.cbUsdt : P.cbTrade,
    send: (r, a) => {
      if (a === 'USDC') return r.fix('USD', 0, 'USDCの出金（ネットワーク手数料はCoinbase負担）');
      if (a === 'USDT') r.pct(0.01, 'USDT出金の処理手数料（未確認）');
      r.fix('USD', netUSD(a), 'ネットワーク手数料（Coinbaseが徴収・金額は未確認）');
    },
    dep: (r, a) => r.fix('USD', 0, a + 'の入金（無料）') },
  kraken: { full: 'Kraken（取引所）', c: 'US', ln: true, lnFee: () => P.krLN,
    src: 'https://www.kraken.com/pro/fees', unv: ['ACH入出金の手数料', 'BTC以外の出金手数料'],
    inp: r => { r.fix('USD', 0, '銀行からACH入金（手数料は未確認）'); r.tu('KrakenのACH入金'); return 1440; },
    out: r => { r.fix('USD', 0, 'ACHで銀行へ出金（手数料は未確認）'); r.tu('KrakenのACH出金'); return 2880; },
    trade: () => P.krTrade, tradeLabel: () => 'Kraken Pro',
    send: (r, a) => a === 'BTC' ? r.fix('BTC', 0.000015, 'KrakenのBTC出金手数料') : r.fix('USD', netUSD(a), 'ネットワーク手数料（Krakenが徴収・金額は未確認）'),
    dep: (r, a) => r.fix('USD', 0, a + 'の入金（無料）') },
  strike: { full: 'Strike（ビットコイン専用アプリ）', c: 'US', ln: true, lnFee: () => 0,
    src: 'https://strike.me/support/what-are-the-trading-fees/', unv: ['無料のオンチェーン出金（Flexible）にかかる時間', 'ACH入出金にかかる日数'],
    inp: r => { r.need(r.amt >= 5, 'Strikeへの入金は$5から'); r.fix('USD', 0, '銀行から入金（無料）'); r.tu('Strikeへの入金'); return 1440; },
    out: r => { r.need(r.amt >= 1, 'Strikeの出金は$1から'); r.fix('USD', 0, '銀行へ出金（標準・無料）'); r.tu('Strikeからの出金'); return 4320; },
    trade: () => P.strikeTrade, tradeLabel: () => 'Strikeの売買手数料',
    send: r => { r.tu('Strike Flexible出金の待ち時間'); r.fix('BTC', 0, 'オンチェーン出金（Flexible：無料）'); },
    dep: (r, a) => r.fix('USD', 0, a + 'の入金（無料）') },
  // ---- 日本 ----
  sbi: { full: 'SBI VCトレード（取引所）', c: 'JP',
    src: 'https://www.sbivc.co.jp/services/service-overview', unv: ['取引所の売買手数料（公式ページ間で「無料」と「テイカー0.05%」が食い違う）', 'SOL・USDCの販売所スプレッド', '入庫の承認回数'],
    inp: r => { r.need(yen(r) >= 999.5, 'SBI VCトレードのクイック入金は1,000円から'); r.fix('JPY', 0, '日本円のクイック入金（無料・即時反映）'); return 1; },
    out: r => { r.need(yen(r) >= 999.5, 'SBI VCトレードの日本円出金は1,000円から'); r.fix('JPY', 0, '日本円の出金（無料・最大3営業日）'); return 4320; },
    trade: a => ['BTC', 'ETH', 'XRP'].includes(a) ? P.sbiTrade : a === 'USDC' ? P.sbiUsdc : P.sbiSpread,
    tradeLabel: a => ['BTC', 'ETH', 'XRP'].includes(a) ? '取引所のテイカー・公式の記載が食い違うため未確認' : '販売所のスプレッド・未確認',
    send: (r, a) => r.fix('USD', 0, a + 'の出庫（無料）'),
    dep: (r, a) => r.fix('USD', 0, a + 'の入庫（無料）') },
  bf: { full: 'bitFlyer（取引所）', c: 'JP',
    src: 'https://bitflyer.com/ja-jp/s/commission', unv: ['入出金・入庫にかかる時間'],
    inp: r => { r.fix('JPY', P.bfIn, '日本円のクイック入金'); r.tu('bitFlyerへの入金'); return 30; },
    out: r => { r.fix('JPY', r.amt >= 30000 ? P.bfOutHi : P.bfOutLo, 'bitFlyerの日本円出金手数料'); r.tu('bitFlyerからの出金'); return 1440; },
    trade: () => P.bfTrade, tradeLabel: () => 'かんたん取引所',
    send: r => r.fix('BTC', P.bfBtcSend, 'bitFlyerのBTC外部送付手数料'),
    dep: (r, a) => r.fix('USD', 0, a + 'の入金（無料）') },
  gmo: { full: 'GMOコイン（取引所）', c: 'JP',
    src: 'https://coin.z.com/jp/corp/guide/fees/', unv: ['入出金・入庫にかかる時間'],
    inp: r => { r.fix('JPY', 0, '日本円の即時入金（無料）'); r.tu('GMOコインへの入金'); return 10; },
    out: r => { r.need(yen(r) >= 9999.5, 'GMOコインの日本円出金は1回1万円から'); r.fix('JPY', 0, '日本円の出金（無料）'); r.tu('GMOコインからの出金'); return 1440; },
    trade: () => P.gmoTrade, tradeLabel: () => '取引所（板）',
    send: (r, a) => r.fix('USD', 0, a + 'の送付（無料）'),
    dep: (r, a) => r.fix('USD', 0, a + 'の預入（無料）') },
  bitbank: { full: 'bitbank（取引所）', c: 'JP',
    src: 'https://bitbank.cc/guide/deposit', unv: ['日本円出金にかかる時間'],
    inp: r => { r.fix('JPY', P.bankXfer, '銀行振込手数料（使う銀行による・仮置き）'); return 60; },
    out: r => { r.need(yen(r) >= 999.5, 'bitbankの日本円出金は1,000円から'); r.fix('JPY', r.amt >= 30000 ? 770 : 550, 'bitbankの日本円出金手数料'); r.tu('bitbankからの出金'); return 1440; },
    trade: a => a === 'BTC' ? 0.10 : 0.12, tradeLabel: () => '取引所（板）',
    send: (r, a) => r.fix(a, { BTC: 0.0006, ETH: 0.005, XRP: 0.1, SOL: 0.009 }[a] || 0, `bitbankの${a}出金手数料`),
    dep: (r, a) => r.fix('USD', 0, a + 'の入金（無料）') },
  coincheck: { full: 'Coincheck（取引所）', c: 'JP',
    src: 'https://coincheck.com/ja/article/112', unv: ['BTCの送金手数料（ネットワークの混雑で変わる「変動型」で、0.0005 BTCは一例）', '入出金・入庫にかかる時間'],
    inp: r => { r.fix('JPY', P.bankXfer, '銀行振込手数料（使う銀行による・仮置き）'); r.tu('Coincheckへの入金'); return 60; },
    out: r => { r.fix('JPY', 407, 'Coincheckの日本円出金手数料'); r.tu('Coincheckからの出金'); return 1440; },
    trade: () => 0, tradeLabel: () => '取引所（板）',
    send: r => r.fix('BTC', 0.0005, 'CoincheckのBTC送金手数料（変動型・一例のため未確認）'),
    dep: (r, a) => r.fix('USD', 0, a + 'の入金（無料）') },
  bitpoint: { full: 'BITPOINT（取引所）', c: 'JP',
    src: 'https://www.sbivc.co.jp/bpj_vct', note: 'BITPOINTのサービスはSBI VCトレードへの移管が案内されています。', unv: ['最小注文数量・最小入出金数量', '取引所の売買手数料', '入出金・入庫にかかる時間'],
    inp: r => { r.fix('JPY', 0, '日本円の即時入金（無料）'); r.tu('BITPOINTへの入金'); return 10; },
    out: r => { r.fix('JPY', 330, '日本円の出金手数料（月1回目は無料）'); r.tu('BITPOINTからの出金'); return 2880; },
    trade: () => 0.05, tradeLabel: () => 'テイカー0.05%と仮定・未確認', // 確認できない値は、確認済みの他社より安くならないように置く
    send: (r, a) => r.fix('USD', 0, a + 'の出金（無料）'),
    dep: (r, a) => r.fix('USD', 0, a + 'の入金（無料）') },
  jpyc: { full: 'JPYC EX（発行・償還）', c: 'JP', mint: true,
    src: '', unv: ['発行・償還の手数料・上限（以前の調査で確認・出典URLを記録できていません）', '発行・償還にかかる時間'],
    inp: r => { r.fix('JPY', P.bankXfer, '銀行振込手数料（使う銀行による・仮置き）'); r.tu('JPYCの発行'); return 60; },
    out: r => { r.fix('JPY', 0, '償還金の振込（無料）'); r.tu('JPYCの償還'); return 1440; },
    trade: () => 0,
    send: r => r.fix('USD', P.jpycUsd, 'ガス代（Polygon）'),
    dep: r => r.fix('USD', P.jpycUsd, '償還用アドレスへ送るガス代') },
  // ---- 韓国 ----
  upbit: { full: 'Upbit（取引所）', c: 'KR',
    src: 'https://support.upbit.com/hc/ko/articles/900006050706', unv: ['暗号資産の出金手数料（資産ごとの表を確認できていない）', '入出金にかかる時間', '日米の取引所との間で送れるか（トラベルルールの連携先）'],
    note: '韓国の取引所は、相手の取引所がトラベルルールで連携していないと送受信できません（日米の取引所と送れるかは未確認）。また韓国内の価格は海外と差（キムチプレミアム）が出ることがありますが、この計算には入れていません。',
    inp: r => { r.fix('KRW', 0, 'ウォンの入金（無料）'); r.tu('Upbitへの入金'); return 10; },
    out: r => { r.fix('KRW', 1000, 'ウォンの出金手数料'); r.tu('Upbitからの出金'); return 60; },
    trade: () => 0.05, tradeLabel: () => 'ウォン市場',
    send: (r, a) => r.fix('USD', netUSD(a), `${a}の出金手数料（未確認・ネットワーク手数料で代用）`),
    dep: (r, a) => r.fix('USD', 0, a + 'の入金（無料）') },
  bithumb: { full: 'Bithumb（取引所）', c: 'KR',
    src: 'https://support.bithumb.com/hc/ko/articles/51131554420377', unv: ['ウォンの出金手数料', '暗号資産の出金手数料（2026年3月で割引終了後の値）', '入出金にかかる時間', '日米の取引所との間で送れるか（トラベルルールの連携先）'],
    note: '韓国の取引所は、相手の取引所がトラベルルールで連携していないと送受信できません（日米の取引所と送れるかは未確認）。売買手数料0.04%は「国内最低手数料」の申し込みが必要です。',
    inp: r => { r.fix('KRW', 0, 'ウォンの入金（未確認）'); r.tu('Bithumbへの入金'); return 10; },
    out: r => { r.fix('KRW', 1000, 'ウォンの出金手数料（未確認）'); r.tu('Bithumbからの出金'); return 60; },
    trade: () => 0.04, tradeLabel: () => 'ウォン市場・要申し込み',
    send: (r, a) => r.fix('USD', netUSD(a), `${a}の出金手数料（未確認・ネットワーク手数料で代用）`),
    dep: (r, a) => r.fix('USD', 0, a + 'の入金（未確認）') },
};
// 取引所ごとの最小数量（公式ページで確認できたものだけ）
const MINS = {
  sbi: { order: { BTC: 0.00000001, ETH: 0.00001, XRP: 1, SOL: 0.001, USDC: 1 }, dep: { BTC: 0.00000546, XRP: 0.000001 }, wd: { BTC: 0.00000547, XRP: 10, SOL: 0.000000001, USDC: 0.000001 } },
  bf: { order: { BTC: 0.001 }, wd: { BTC: 0.001 } },
  gmo: { order: { BTC: 0.00001 }, wd: { BTC: 0.02, ETH: 0.1, XRP: 50 } },
  bitbank: { order: { BTC: 0.0001, ETH: 0.0001, XRP: 0.0001 }, dep: { BTC: 0.0001, XRP: 0.1, ETH: 0.001 }, wd: { BTC: 0.0001, ETH: 0.001, XRP: 20, SOL: 0.001 } },
  coincheck: { order: { BTC: 0.001 } },
  bitpoint: { order: {} },
  kraken: { order: {}, wd: { BTC: 0.000218 } },
  upbit: { order: {} },
  bithumb: { order: {} },
};
// 国ごと・資産ごとに使える取引所（複数あるときはルートごとに一番多く届くものを選ぶ）
const RAMP_OPTS = {
  US: { BTC: ['cb', 'kraken', 'strike'], ETH: ['cb', 'kraken'], SOL: ['cb', 'kraken'], XRP: ['cb', 'kraken'], USDC: ['cb', 'kraken'], USDT: ['cb', 'kraken'] },
  JP: { BTC: ['sbi', 'bf', 'gmo', 'bitbank', 'coincheck', 'bitpoint'], ETH: ['sbi', 'gmo', 'bitbank', 'bitpoint'], XRP: ['sbi', 'gmo', 'bitbank', 'bitpoint'], SOL: ['sbi', 'bitbank'], USDC: ['sbi'], JPYC: ['jpyc'] },
  KR: { BTC: ['upbit', 'bithumb'], ETH: ['upbit', 'bithumb'], XRP: ['upbit', 'bithumb'], SOL: ['upbit', 'bithumb'], USDT: ['upbit', 'bithumb'] },
};
const RAMP = {};
Object.entries(RAMP_OPTS).forEach(([c, m]) => { RAMP[c] = {}; Object.entries(m).forEach(([a, ks]) => RAMP[c][a] = ks[0]); });

// ===== 銀行（公式ページで確認した海外送金・受取の手数料） =====
// out=海外送金手数料（その国の通貨） in=海外からの受取手数料 tt=両替の上乗せ（円／1ドル） ttOk=ttを公式で確認できたか
const BANKS = {
  JP: [
    { id: 'mufg', name: '三菱UFJ銀行', out: 3000, jpyExtra: { pct: 0.05, min: 2500 }, in: 1500, tt: 1, ttOk: false, src: 'https://www.bk.mufg.jp/tesuuryou/gaitame.html', unv: ['為替手数料の幅（公式ページに記載なし。1円で仮置き）', '外貨のまま受け取るときの外貨取扱手数料'] },
    { id: 'smbc', name: '三井住友銀行', out: 3500, jpyExtra: { pct: 0.05, min: 2500 }, in: 1500, lift: { pct: 0.05, min: 2500 }, tt: 1, ttOk: false, src: 'https://www.smbc.co.jp/kojin/otetsuduki/sonota/kaigai/', unv: ['為替手数料の幅（1円で仮置き）'] },
    { id: 'mizuho', name: 'みずほ銀行', out: 5000, in: 2500, lift: { pct: 0.05, min: 2500 }, tt: 1, ttOk: true, src: 'https://www.mizuhobank.co.jp/tetsuduki/gaikoku_soukin/index.html', unv: [] },
    { id: 'rakuten', name: '楽天銀行', out: 750, jpyExtra: { fix: 3000 }, in: 2450, tt: 1, ttOk: false, src: 'https://www.rakuten-bank.co.jp/gaikokusoukin/', unv: ['為替手数料の幅（1円で仮置き）'] },
    { id: 'yucho', name: 'ゆうちょ銀行', out: 3000, tt: 2, ttOk: true, canRecv: false, src: 'https://www.jp-bank.japanpost.jp/setumeisho/pdf/overseas_sokin.pdf', unv: ['海外からの受け取り（この計算では扱っていません）'] },
    { id: 'sony', name: 'ソニー銀行', canSend: false, in: 0, tt: 0.15, ttOk: false, note: '外貨での受取は手数料無料', src: 'https://sonybank.net/disclosure/press/2013.html', unv: ['為替コスト（0.15円で仮置き）', '海外への送金（この計算では扱っていません）'] },
  ],
  US: [
    { id: 'chase', name: 'Chase', out: 40, in: 15, src: 'https://www.chase.com/personal/fees/total-checking', unv: ['両替の上乗せ率'] },
    { id: 'bofa', name: 'Bank of America', out: 45, in: 15, src: 'https://www.bankofamerica.com/salesservices/deposits/resources/personal-schedule-fees/', unv: ['両替の上乗せ率'] },
    { id: 'wells', name: 'Wells Fargo', out: 30, in: 0, src: 'https://www.wellsfargo.com/mobile-online-banking/service-fees/', unv: ['両替の上乗せ率'] },
    { id: 'citi', name: 'Citi', out: 35, in: 15, outOk: false, src: 'https://www.citi.com/online-services/wire-transfers', unv: ['送金・受取手数料（口座の種類で変わり、標準口座の金額を確認できていない）', '両替の上乗せ率'] },
  ],
  KR: [
    { id: 'kb', name: 'KB국민은행', out: r => (toUSD(r.asset, r.amt) <= 5000 ? 3000 : 5000) + 5000, in: 10000, src: 'https://kbthink.com/fx/overseas-remittance-fees.html', unv: ['両替の上乗せ率'] },
  ],
};
let BANK_PICK = {};
Object.entries(MINS).forEach(([k, m]) => {
  const ex = EX[k], send0 = ex.send, dep0 = ex.dep, nm = ex.full.replace(/（.*）/, '');
  ex.send = (r, a) => { if (m.wd && m.wd[a] != null) r.need(r.amt >= m.wd[a], `${nm}の${a}の最小出庫数量（${m.wd[a]} ${a}）に届かない`); return send0(r, a); };
  ex.dep = (r, a) => { if (m.dep && m.dep[a] != null) r.need(r.amt >= m.dep[a], `${nm}の${a}の最小入庫数量（${m.dep[a]} ${a}）に届かない`); return dep0(r, a); };
});
// 入金の承認回数：公式で確認できた取引所は「承認回数×1ブロックの時間」を足す。それ以外は時間未確認
Object.entries(EX).forEach(([k, ex]) => {
  if (ex.mint) return;
  const dep0 = ex.dep;
  ex.dep = (r, a) => {
    const n = k === 'cb' && a === 'USDC' && USDC_CHAIN === 'ETH' ? 14 : CONF[k] && CONF[k][a];
    if (n) { const t = (n - 1) * blockMin(a); r.min += t; r.cur.timeLabel = `入金に承認${n}回（${human(n * blockMin(a))}）`; }
    else r.tu(`${ex.full.replace(/（.*）/, '')}が求める${a}の承認回数`);
    return dep0(r, a);
  };
});
Object.entries(C).forEach(([c, d]) => {
  if (RAMP_OPTS[c]) return;
  if (!d.ex) { if (!RAMP[c]) RAMP[c] = {}; return; }
  const k = 'ex_' + c, cfg = d.ex;
  EX[k] = { full: cfg.name + '（取引所）', c, ln: !!cfg.ln, cfg,
    inp: r => { r.fix('USD', cfg.in, '現地通貨の入金'); return 60; },
    out: r => { r.fix('USD', cfg.out, '現地通貨の出金'); return 1440; },
    trade: () => cfg.trade,
    send: (r, a) => r.fix('USD', netUSD(a), 'ネットワーク手数料（取引所が徴収・目安）'),
    dep: (r, a) => r.fix('USD', 0, a + 'の入金') };
  RAMP[c] = {};
  cfg.assets.forEach(a => RAMP[c][a] = k);
});

// ===== 計算エンジン =====
class Run {
  constructor(asset, amt) { this.asset = asset; this.amt = amt; this.steps = []; this.min = 0; this.cur = null; this.uses = new Set(); this.unk = new Set(); this.tunk = new Set(); }
  // 時間がわからない部分を記録する
  tu(what) { this.tunk.add(what); if (this.cur) this.cur.tunk = true; return this; }
  node(icon, name, place, time = 0, timeLabel = '', extra = {}) {
    this.snap();
    this.cur = Object.assign({ icon, name, place, fees: [], timeLabel }, extra);
    this.steps.push(this.cur);
    this.min += time;
    return this;
  }
  snap() { if (this.cur) this.cur.after = { asset: this.asset, amt: this.amt }; }
  _take(u, label, kind) {
    if (/未確認|仮置き/.test(label)) this.unk.add(label);
    const have = toUSD(this.asset, this.amt);
    const t = Math.max(0, Math.min(u, have));
    this.amt -= fromUSD(this.asset, t);
    if (u > have + 1e-12) this.dead = true;
    this.cur.fees.push({ label, usd: t, kind });
    return this;
  }
  fix(cur, x, label) { return this._take(toUSD(cur, x), label, x === 0 ? 'free' : ''); }
  pct(p, label, o = {}) {
    let u = toUSD(this.asset, this.amt) * p / 100;
    if (o.min != null) u = Math.max(u, toUSD(o.cur, o.min));
    if (o.max != null) u = Math.min(u, toUSD(o.cur, o.max));
    return this._take(u, label, p === 0 ? 'free' : '');
  }
  conv(to, spreadPct, label) {
    if (/未確認|仮置き/.test(label)) this.unk.add(label);
    const u = toUSD(this.asset, this.amt);
    const lost = u * spreadPct / 100;
    if (to !== this.asset) this.xfers = (this.xfers || 0) + 1;
    this.amt = fromUSD(to, u - lost);
    this.asset = to;
    this.cur.fees.push({ label, usd: lost, kind: spreadPct === 0 ? 'free' : 'fx' });
    return this;
  }
  // 条件を満たさないとこのルートは使えない（最低金額など）
  need(ok, reason) { if (!ok && !this.blocked) this.blocked = reason; return this; }
  done() { this.snap(); return this; }
}

const fiat = c => C[c].cur;
const bankSpread = c => c === 'JP' ? P.jpTT / rate.fx.JPY * 100 : c === 'US' ? P.usBankFx : P.krBankFx;
const bankSpreadLabel = c => c === 'JP' ? '銀行で両替（1ドルあたり約' + P.jpTT + '円）' : `銀行で両替（上乗せ${c === 'US' ? P.usBankFx : P.krBankFx}%・未確認）`;

// --- 部品 ---
function personS(r, A) { r.node('', '送る人', A, 0, '', { person: 's' }); }
function personR(r, B) { r.node('', '受け取る人', B, 0, '', { person: 'r' }); }
function bankNode(r, who, c, time = 0, tl = '') { r.node('🏦', who + 'の銀行口座', c, time, tl); }
function walletNode(r, who, a, place) {
  const ln = a === 'LN';
  if (who === '受け取る人' && a === 'XRP') r.need(r.amt >= P.xrpReserve, '受け取るウォレットが新しい場合、1 XRP以上でないと有効化できない');
  if (who === '受け取る人' && a === 'SOL') r.need(r.amt >= P.solRent, '受け取るウォレットが新しい場合、約0.00089 SOL以上でないと受け取れない');
  r.node(ln ? '⚡' : '👛', who + 'の' + (ln ? 'ライトニングウォレット' : aname(a) + 'ウォレット'), place || 'self');
}
function ensureLocalFiat(r, c) {
  if (r.asset !== fiat(c)) r.conv(fiat(c), bankSpread(c), bankSpreadLabel(c));
}
function toEx(r, k) {
  const ex = EX[k]; r.uses.add(k);
  ensureLocalFiat(r, ex.c);
  r.node('🏢', ex.full, ex.c);
  const t = ex.inp(r); r.min += t; r.cur.timeLabel = t >= 1440 ? '入金に' + human(t) : '';
}
function minCheck(r, k, verb, a, qty) {
  const ex = EX[k], usd = toUSD(r.asset, r.amt);
  const mo = MINS[k] && MINS[k].order;
  if (mo && mo[a] != null) r.need(qty >= mo[a], `${ex.full.replace(/（.*）/, '')}の${a}の最小注文数量（${mo[a]} ${a}）に届かない`);
  else if (mo && !isFiat(a)) (r.unknownMin = r.unknownMin || new Set()).add(`${ex.full.replace(/（.*）/, '')}の${a}`);
  if (ex.mint) { const y = usd * rate.fx.JPY; r.need(y >= 3000 && y <= 1000000, `JPYCの${verb}は1回3,000円〜100万円`); return; }
  if (k === 'cb' || k.startsWith('ex_')) r.need(usd >= P.exMinUsd, `${ex.full.replace(/（.*）/, '')}の最小取引額（約${fmtCost(P.exMinUsd)}）に届かない`);
}
// 板の買値と売値の差（片道・%）。公開APIで取れた値があればそれを使い、なければ目安
const SPREAD_DEF = {
  JP: { BTC: 0.03, ETH: 0.05, XRP: 0.08, SOL: 0.15 },
  US: { BTC: 0.01, ETH: 0.02, XRP: 0.04, SOL: 0.03, USDT: 0.01 },
  KR: { BTC: 0.03, ETH: 0.05, XRP: 0.05, SOL: 0.1, USDT: 0.05 },
};
let SPREAD_LIVE = {};
let BTC_BOOKS = {};
const BTC_BOOK_EXCHANGES = new Set(['cb', 'bitbank', 'upbit']);
const BTC_BOOK_MAX_AGE = 12 * 60 * 60 * 1000; // 定期更新の2回分
const exchangeName = key => EX[key].full.replace(/（.*）/, '');

function btcBookFill(k, side, amount) {
  const book = BTC_BOOKS[k];
  const age = book ? Date.now() - Date.parse(book.updatedAt) : NaN;
  if (!(age >= -60000 && age <= BTC_BOOK_MAX_AGE) || !Array.isArray(book[side])) return null;
  let remaining = amount, output = 0;
  for (const [price, qty] of book[side]) {
    const capacity = side === 'asks' ? price * qty : qty;
    const used = Math.min(remaining, capacity);
    output += side === 'asks' ? used / price : used * price;
    remaining -= used;
    if (remaining === 0) return { output, updatedAt: book.updatedAt };
  }
  return null;
}

function useBtcBook(r, k, buying) {
  const cur = fiat(EX[k].c);
  const takerPct = EX[k].trade('BTC');
  const amount = buying ? r.amt / (1 + takerPct / 100) : r.amt;
  const fill = btcBookFill(k, buying ? 'asks' : 'bids', amount);
  if (!fill) {
    r.unk.add(exchangeName(k) + 'のBTC板（取得不可・期限切れ・板の数量不足のいずれか）');
    r.bookFallback = true;
    return false;
  }
  if (buying) minCheck(r, k, '発行', 'BTC', fill.output);
  const valueBefore = toUSD(r.asset, amount);
  if (buying) r.fix(cur, r.amt - amount, 'BTCの購入手数料');
  r.asset = buying ? 'BTC' : cur;
  r.amt = fill.output;
  r.xfers = (r.xfers || 0) + 1;
  r.cur.btcTrade = {
    avg: buying ? amount / fill.output : fill.output / amount,
    currency: cur,
    updatedAt: fill.updatedAt,
    valueChange: toUSD(r.asset, r.amt) - valueBefore,
  };
  r.usedBtcBook = true;
  if (!buying) r.pct(takerPct, 'BTCの売却手数料');
  return true;
}
function spreadOf(k, a) {
  const ex = EX[k];
  if (!ex || ex.mint || !SPREAD_DEF[ex.c]) return null;
  if (a === 'USDC' && k === 'cb') return null;              // 1:1の交換
  if (k === 'sbi' && (a === 'SOL' || a === 'USDC')) return null; // 販売所（スプレッドは別に計算済み）
  const live = SPREAD_LIVE[k] && SPREAD_LIVE[k][a];
  if (live >= 0) return { v: live, label: '板の買値と売値の差（公開APIから取得）' };
  const d = SPREAD_DEF[ex.c][a];
  return d != null ? { v: d, label: '板の買値と売値の差（仮置き・未確認）' } : null;
}
function spreadCost(r, k, a) { const sp = spreadOf(k, a); if (sp && sp.v > 0) r.pct(sp.v, sp.label); }
function buy(r, k, a) {
  const ex = EX[k];
  if (a === 'BTC' && BTC_BOOK_EXCHANGES.has(k) && r.amt > 0 && useBtcBook(r, k, true)) return;
  minCheck(r, k, '発行', a, fromUSD(a, toUSD(r.asset, r.amt)));
  r.conv(a, ex.trade(a), ex.mint ? 'JPYCを発行（1円＝1JPYC・手数料無料）' : (a === 'USDC' && k === 'cb' ? 'USD→USDCに交換（1:1・無料）' : a + 'を購入' + (ex.tradeLabel ? `（${ex.tradeLabel(a)}）` : '（売買コスト）')));
  spreadCost(r, k, a);
}
function sell(r, k) {
  const ex = EX[k], a = r.asset;
  minCheck(r, k, '償還', a, r.amt);
  if (!r.blocked && a === 'BTC' && BTC_BOOK_EXCHANGES.has(k) && r.amt > 0 && useBtcBook(r, k, false)) return;
  spreadCost(r, k, a);
  r.conv(fiat(ex.c), ex.trade(a), ex.mint ? '日本円に償還（1:1・手数料無料）' : (a === 'USDC' && k === 'cb' ? 'USDC→USDに交換（1:1・無料）' : a + 'を売却' + (ex.tradeLabel ? `（${ex.tradeLabel(a)}）` : '（売買コスト）')));
}
function withdraw(r, k, who) {
  const ex = EX[k];
  bankNode(r, who, ex.c);
  const t = ex.out(r); r.min += t; r.cur.timeLabel = '出金・着金 ' + human(t);
}
// 他社への直接送付と韓国取引所の外部送付・入庫は相手先や名義の確認が必要。
function checkTransfer(r, sender, recipient) {
  if ((sender && recipient && sender !== recipient) ||
      [sender, recipient].some(key => key && EX[key].c === 'KR')) {
    r.transferUnverified = true;
  }
}

function netHop(r, a, exKey) {
  if (a === 'BTC') r.need(r.amt * 1e8 >= 546, 'ビットコインのオンチェーン送金は546sats未満だと送れない（ダスト制限）');
  const bm = blockMin(a);
  r.node('⛓️', chainName(a) + '（ブロックチェーン）', 'net', bm, '1回の承認 ' + human(bm));
  if (a !== 'BTC') r.tu(chainName(a) + 'の承認時間');
  if (exKey) {
    r.tu(exchangeName(exKey) + 'の暗号資産の出庫処理時間');
    EX[exKey].send(r, a);
  } else r.fix('USD', netUSD(a), 'ネットワーク手数料' + (a === 'BTC' ? '（マイナーへ）' : a === 'USDC' && USDC_CHAIN !== 'ETH' ? '（未確認）' : ''));
}
function finishFiat(r, R) {
  if (r.asset !== R) r.conv(R, bankSpread(r.cur.place), bankSpreadLabel(r.cur.place));
}
function senderToCarrier(r, S, A, X) {
  personS(r, A);
  if (S === X) { walletNode(r, '送る人', X); return null; }
  if (isFiat(S)) {
    const k = RAMP[A][X]; if (!k) return false;
    bankNode(r, '送る人', A); toEx(r, k); buy(r, k, X); return k;
  }
  const ks = RAMP[A][S], kx = RAMP[A][X]; if (!ks || !kx) return false;
  walletNode(r, '送る人', S); netHop(r, S, null); checkTransfer(r, null, ks);
  r.node('🏢', EX[ks].full, A); r.uses.add(ks); EX[ks].dep(r, S); sell(r, ks);
  if (ks !== kx) { withdraw(r, ks, '送る人'); toEx(r, kx); }
  buy(r, kx, X); return kx;
}
function carrierToRecipient(r, X, B, R) {
  if (R === X) { walletNode(r, '受け取る人', X, B); personR(r, B); return true; }
  const kx = RAMP[B][X]; if (!kx) return false;
  r.node('🏢', EX[kx].full, B); r.uses.add(kx); EX[kx].dep(r, X); sell(r, kx);
  if (isFiat(R)) { withdraw(r, kx, '受け取る人'); finishFiat(r, R); }
  else {
    const ky = RAMP[B][R]; if (!ky) return false;
    if (ky !== kx) { withdraw(r, kx, '受け取る人'); toEx(r, ky); }
    buy(r, ky, R); if (ky !== 'jpyc') { netHop(r, R, ky); checkTransfer(r, ky, null); } walletNode(r, '受け取る人', R, B);
  }
  personR(r, B); return true;
}
function senderToBank(r, S, A) {
  personS(r, A);
  if (isFiat(S)) { bankNode(r, '送る人', A); return true; }
  const ks = RAMP[A][S]; if (!ks) return false;
  walletNode(r, '送る人', S); netHop(r, S, null); checkTransfer(r, null, ks);
  r.node('🏢', EX[ks].full, A); r.uses.add(ks); EX[ks].dep(r, S); sell(r, ks);
  withdraw(r, ks, '送る人'); return true;
}
function bankToRecipient(r, B, R) {
  if (isFiat(R)) { finishFiat(r, R); personR(r, B); return true; }
  const ky = RAMP[B][R]; if (!ky) return false;
  toEx(r, ky); buy(r, ky, R); if (ky !== 'jpyc') { netHop(r, R, ky); checkTransfer(r, ky, null); } walletNode(r, '受け取る人', R, B); personR(r, B); return true;
}

// ===== ルート =====
const CARRIERS = [
  { id: 'BTC', name: 'ビットコイン（オンチェーン）', short: 'BTC', kind: 'crypto', note: '国境をまたぐのはビットコインのネットワークだけ。手数料は金額ではなく送金データのサイズで決まるので、大きな額ほど割安です。' },
  { id: 'ETH', name: 'イーサリアム', short: 'ETH', kind: 'crypto', note: 'ガス代は混雑で変わります。送金中に価格が動くリスクがあります。' },
  { id: 'SOL', name: 'ソラナ', short: 'SOL', kind: 'crypto', note: 'ネットワーク手数料はごくわずかで、数秒で届きます。' },
  { id: 'XRP', name: 'XRP', short: 'XRP', kind: 'crypto', note: '手数料はごくわずかで数秒で届きます。取引所あてに送るときは宛先タグの入力を忘れずに。' },
  { id: 'USDC', name: 'USDC（Base）', short: 'USDC', kind: 'stable', note: '米ドルと1:1なので、送っている最中に価格が動きません。' },
  { id: 'USDT', name: 'USDT（Tron）', short: 'USDT', kind: 'stable', note: '世界でいちばん流通しているステーブルコイン。新興国ではP2Pでの利用も多いですが、ここでは取引所で換金する場合だけを計算しています。' },
  { id: 'JPYC', name: 'JPYC（Polygon）', short: 'JPYC', kind: 'stable', note: '日本円と1:1。JPYC EXで発行・償還でき、手数料は無料（銀行振込手数料とガス代は自己負担）。1回の発行・償還は3,000円〜100万円の範囲です。' },
];
function exNotes(r) {
  const n = [];
  r.uses.forEach(k => { const t = EX[k] && EX[k].note; if (t && !n.includes(t)) n.push(t); });
  return n.length ? ' ' + n.join(' ') : '';
}

// ルートごとに、関係する国・資産の取引所（と銀行）の組み合わせを全部試し、いちばん多く届くものを採用する
const ROUTE_IDS = () => ['swift', 'wise', 'paypal', ...CARRIERS.map(c => c.id), 'ln'];
function routePairs(id, S, A, R, B) {
  const p = [];
  const add = (c, a) => { const ks = RAMP_OPTS[c] && RAMP_OPTS[c][a]; if (ks && ks.length > 1 && !p.some(x => x.c === c && x.a === a)) p.push({ c, a, ks }); };
  if (!isFiat(S)) add(A, S);
  if (!isFiat(R)) add(B, R);
  if (CARRIERS.some(c => c.id === id)) { add(A, id); add(B, id); }
  if (id === 'ln') { add(A, 'BTC'); add(B, 'BTC'); }
  return p;
}
function bankOpts(c, side) {
  const L = BANKS[c]; if (!L) return [null];
  const ok = L.filter(b => side === 's' ? b.canSend !== false : b.canRecv !== false);
  const sel = side === 's' ? st.bankA : st.bankB;
  if (sel) { const b = L.find(x => x.id === sel); return b && ok.includes(b) ? [b] : []; }
  return ok;
}
const referenceRoute = x => !!(x.run.transferUnverified || x.run.bookFallback || x.unverified);
const compareRoutes = (a, b) => (!!a.dead - !!b.dead) || (referenceRoute(a) - referenceRoute(b)) || (b.outUSD - a.outUSD);
const compareTimes = (a, b) => (!!a.tunk.length - !!b.tunk.length) || (a.min - b.min);
function buildRoutes(S, A, R, B, amt) {
  const list = [], na = [];
  ROUTE_IDS().forEach(id => {
    const pairs = routePairs(id, S, A, R, B);
    let combos = [{}];
    pairs.forEach(v => { combos = combos.flatMap(cm => v.ks.map(k => ({ ...cm, [v.c + '.' + v.a]: k }))); });
    let banks = [{}];
    if (id === 'swift' && !(!isFiat(S) && !isFiat(R) && S === R)) {
      const sa = bankOpts(A, 's'), sb = bankOpts(B, 'r');
      if (!sa.length || !sb.length) {
        const nm = !sa.length ? BANKS[A].find(b => b.id === st.bankA) : BANKS[B].find(b => b.id === st.bankB);
        na.push(`銀行の海外送金（SWIFT）：${nm ? nm.name : '選んだ銀行'}は${!sa.length ? '海外への送金' : '海外からの受け取り'}をこのシミュレーターでは扱っていません`);
        return;
      }
      banks = sa.flatMap(x => sb.map(y => ({ A: x, B: y })));
    }
    const saved = pairs.map(v => RAMP[v.c][v.a]);
    let best = null, firstNa = null;
    combos.forEach(cm => banks.forEach(bk => {
      Object.entries(cm).forEach(([key, k]) => { const [c, a] = key.split('.'); RAMP[c][a] = k; });
      BANK_PICK = bk;
      const res = buildRoutesOnce(S, A, R, B, amt, id);
      if (!firstNa) firstNa = res.na;
      const x = res.list[0];
      if (x && (!best || compareRoutes(x, best) < 0)) best = x;
    }));
    pairs.forEach((v, i) => { RAMP[v.c][v.a] = saved[i]; });
    BANK_PICK = {};
    if (best) list.push(best); else if (firstNa) firstNa.forEach(n => { if (!na.includes(n)) na.push(n); });
  });
  list.sort(compareRoutes);
  return { list, na };
}
function buildRoutesOnce(S, A, R, B, amt, only) {
  const list = [], na = [];
  const bothCrypto = !isFiat(S) && !isFiat(R);
  const target = isFiat(R) ? R : fiat(B);

  if (!(bothCrypto && S === R)) {
    // SWIFT
    if (!only || only === 'swift') (() => {
      const r = new Run(S, amt);
      if (!senderToBank(r, S, A)) return;
      const bA = BANK_PICK.A, bB = BANK_PICK.B;
      const ttPct = (b, a) => b.tt / (rate.fx.JPY / (rate.fx[a] || 1)) * 100;
      const ttLbl = (b, what) => `${b.name}${what}（1ドルあたり約${b.tt}円${b.ttOk ? '' : '・未確認'}）`;
      r.cur.name = `送る人の銀行口座（${bA.name}）`;
      const outFee = typeof bA.out === 'function' ? bA.out(r) : bA.out;
      r.fix(fiat(A), outFee, `${bA.name}の海外送金手数料（ネット経由）` + (bA.outOk === false ? '・未確認' : ''));
      if (A === 'JP') {
        // 日本の銀行は、相手の通貨に換えて（外貨建てで）送るのがふつう。両替は送金側の銀行のTTSで行う
        if (r.asset === 'JPY' && target !== 'JPY') r.conv(target, ttPct(bA, target), ttLbl(bA, 'で' + aname(target) + 'に両替'));
        else if (r.asset === 'JPY' && bA.jpyExtra) {
          if (bA.jpyExtra.fix) r.fix('JPY', bA.jpyExtra.fix, '円のまま送る手数料（円貨送金手数料）');
          else r.pct(bA.jpyExtra.pct, '円のまま送る手数料（円為替取扱手数料）', { min: bA.jpyExtra.min, cur: 'JPY' });
        }
      } else if (A === 'KR' && r.asset === 'KRW' && target !== 'KRW') r.conv(target, P.krBankFx, `${bA.name}で${aname(target)}に両替（上乗せ${P.krBankFx}%・未確認）`);
      r.node('🌐', '中継銀行（コルレス銀行）', 'net', 1440, 'SWIFT網').fix('USD', P.corr, '中継銀行が差し引く手数料（事前にわからない・未確認）').tu('中継銀行を通る日数');
      bankNode(r, '受け取る人', B, 2160, '着金・確認');
      r.tu('銀行の着金までの日数');
      r.cur.name = `受け取る人の銀行口座（${bB.name}）`;
      if (B === 'JP') {
        r.fix('JPY', bB.in, `${bB.name}の被仕向送金手数料` + (bB.note ? `（${bB.note}）` : ''));
        if (r.asset !== target) r.conv(target, ttPct(bB, r.asset), ttLbl(bB, 'の為替手数料'));
        else if (bB.lift) r.pct(bB.lift.pct, '両替なしで受け取る手数料（リフティングチャージ等）', { min: bB.lift.min, cur: 'JPY' });
      } else if (B === 'KR') {
        r.fix('KRW', bB.in, `${bB.name}の海外送金受取手数料（外貨建て）`);
        if (r.asset !== target) r.conv(target, P.krBankFx, `${bB.name}の両替（上乗せ${P.krBankFx}%・未確認）`);
      } else {
        r.fix('USD', bB.in, `${bB.name}の海外からの受取手数料` + (bB.outOk === false ? '・未確認' : ''));
        if (r.asset !== target) r.conv(target, P.usBankFx, `${bB.name}の両替（上乗せ${P.usBankFx}%・未確認）`);
      }
      if (!bankToRecipient(r, B, R)) return;
      list.push({ id: 'swift', name: '銀行の海外送金（SWIFT）', short: '銀行（SWIFT）', kind: 'fiat', run: r.done(),
        note: '一番伝統的なルート。中継銀行が何行はさまるかで手数料と日数が変わり、着金額が事前に読みにくいのが弱点です。' });
    })();
    // Wise
    if (!only || only === 'wise') (() => {
      const r = new Run(S, amt);
      if (!senderToBank(r, S, A)) return;
      const srcCur = r.asset;
      if (!WISE_SRC.includes(srcCur) || !(srcCur === 'USD' ? A === 'US' : A === 'JP')) { na.push(`Wise：${C[A].n}から${aname(srcCur)}で送る手数料を確認できていないため対象外`); return; }
      r.node('💸', 'Wise（国際送金サービス）', 'net', 1440, '公式の目安は数分〜1日').tu('Wiseの着金時間');
      if (srcCur === 'USD') r.fix('USD', P.wiseUsdFix, 'Wise 固定手数料').pct(P.wiseUsdPct, 'Wise 変動手数料');
      else r.fix('JPY', P.wiseJpyFix, 'Wise 固定手数料').pct(P.wiseJpyPct, 'Wise 変動手数料');
      if (r.asset !== target) r.conv(target, 0, '両替（ミッドマーケットレート・上乗せなし）');
      if (target === 'KRW') r.need(r.amt <= 6400000, 'Wiseで韓国の個人口座へ送れるのは1回640万ウォンまで');
      bankNode(r, '受け取る人', B); r.fix(target, 0, 'Wiseの現地口座から国内送金で着金');
      if (!bankToRecipient(r, B, R)) return;
      list.push({ id: 'wise', name: 'Wise（送金サービス）', short: 'Wise', kind: 'fiat', run: r.done(),
        note: '各国にある現地口座同士の国内送金を組み合わせるので、SWIFTの中継銀行を通りません。為替は上乗せなしで、手数料が明示されます。手数料は送金額・支払い方法・時期で変わるので、実際の金額はWiseの画面で確認してください。' });
    })();
    // PayPal
    if ((!only || only === 'paypal') && PP_SEND.includes(A) && PP_RECV.includes(B)) (() => {
      if (isFiat(R) && R !== fiat(B)) return;
      const r = new Run(S, amt);
      if (!senderToBank(r, S, A)) return;
      ensureLocalFiat(r, A);
      r.node('🅿️', `PayPal（${C[A].n}のアカウント）`, A, 1).fix(fiat(A), 0, '銀行口座から支払い（無料）')
        .pct(P.ppPct, '海外個人間送金の手数料（最低$0.99・最高$4.99）', { min: 0.99, max: 4.99, cur: 'USD' });
      if (r.asset !== fiat(B)) r.conv(fiat(B), P.ppFx, '通貨換算（4.00%）');
      r.node('🅿️', `受け取る人のPayPal（${C[B].n}）`, B).fix(fiat(B), 0, '個人間の受け取り（無料）');
      if (B === 'JP') { bankNode(r, '受け取る人', B, 4320, '標準振替 3〜6営業日'); r.fix('JPY', r.amt < 50000 ? P.ppJpOut : 0, r.amt < 50000 ? '銀行への引き出し手数料（金額は未確認）' : '銀行への引き出し（5万円以上は無料）'); }
      else { bankNode(r, '受け取る人', B, 1440, '標準振替'); r.fix('USD', 0, '銀行への引き出し（標準・無料）'); r.tu('PayPal米国の標準振替の日数'); }
      if (!bankToRecipient(r, B, R)) return;
      list.push({ id: 'paypal', name: 'PayPal（個人間送金）', short: 'PayPal', kind: 'fiat', run: r.done(),
        note: '手数料自体は上限が低いものの、通貨換算のスプレッドが大きく、金額が増えるほど効いてきます。国ごとの細かい条件はPayPalの規約で確認してください。' });
    })();
  }

  const jpycOK = A === 'JP' || B === 'JP' || S === 'JPYC' || R === 'JPYC';
  USDC_CHAIN = A === 'JP' || B === 'JP' ? 'ETH' : 'Base';
  const NA_WHY = {};
  // 同じ暗号資産どうしなら直接送るだけ。それ以外は、どの資産を経由すると一番安いかを全部試す
  const cands = (bothCrypto && S === R ? CARRIERS.filter(c => c.id === S) : CARRIERS).filter(c => c.id !== 'JPYC' || jpycOK);
  cands.filter(c => !only || c.id === only).forEach(c => {
    const X = c.id;
    const r = new Run(S, amt);
    const sendEx = senderToCarrier(r, S, A, X);
    const cname = X === 'USDC' ? `USDC（${USDC_CHAIN === 'ETH' ? 'イーサリアム' : 'Base'}）` : c.name;
    if (sendEx === false) { na.push(`${cname}：${C[A].n}で${aname(S)}を${c.short}に換えられる業者を想定していません${NA_WHY[A + '.' + X] || ''}`); return; }
    if (sendEx === 'jpyc') walletNode(r, '送る人', X);
    netHop(r, X, sendEx === 'jpyc' ? null : sendEx);
    checkTransfer(r, sendEx, R === X ? null : RAMP[B][X]);
    if (!carrierToRecipient(r, X, B, R)) { na.push(`${cname}：${C[B].n}で${c.short}を${aname(R)}に換えられる業者を想定していません${NA_WHY[B + '.' + X] || ''}`); return; }
    let note = c.note + exNotes(r);
    if (X === 'USDC' && USDC_CHAIN === 'ETH') note += ' 日本の取引所（SBI VCトレード）はUSDCをイーサリアムで入出庫する想定のため、ガス代はイーサリアムで計算しています。';
    list.push({ id: X, name: cname, short: c.short, kind: c.kind, run: r.done(), note });
  });

  // ライトニング
  const lnOK = a => isFiat(a) || a === 'BTC';
  if ((!only || only === 'ln') && lnOK(S) && lnOK(R)) (() => {
    const r = new Run(S, amt);
    personS(r, A);
    if (S === 'BTC') {
      walletNode(r, '送る人', 'LN');
      r.node('⚡', 'ライトニングネットワーク', 'net', 0.05, '数秒').pct(P.lnPct, '経路の手数料（仮置き・未確認）').fix('BTC', P.lnBase / 1e8, '経路の基本料金（仮置き・未確認）').tu('ライトニングの送金時間');
    } else {
      const k = RAMP[A].BTC;
      if (!k) { na.push(`ビットコイン（ライトニング）：${C[A].n}で${aname(S)}をBTCに換えられる業者を想定していません`); return; }
      bankNode(r, '送る人', A); toEx(r, k); buy(r, k, 'BTC');
      if (EX[k].ln) r.node('⚡', 'ライトニングネットワーク', 'net', 0.05, '数秒').pct(EX[k].lnFee ? EX[k].lnFee() : P.exLN, `${EX[k].full.replace(/（.*）/, '')}のライトニング送金手数料` + (k === 'kraken' || k === 'strike' ? '' : '（未確認）')).tu('ライトニングの出庫・送金時間');
      else {
        netHop(r, 'BTC', k);
        r.need(r.amt * 1e8 >= P.boltzMin, `オンチェーン→LNのスワップは最低${P.boltzMin.toLocaleString()} sats`); r.node('🔄', 'スワップ（オンチェーン→LN）', 'net', 30, 'スワップ待ち').pct(P.boltzSub, 'スワップ手数料（Boltz' + (AUTO.has('boltzSub') ? '・自動取得' : '・未確認') + '）').tu('スワップにかかる時間');
        r.node('⚡', 'ライトニングネットワーク', 'net', 0.05, '数秒').pct(P.lnPct, '経路の手数料（仮置き・未確認）').fix('BTC', P.lnBase / 1e8, '経路の基本料金（仮置き・未確認）').tu('ライトニングの送金時間');
      }
    }
    checkTransfer(r, S === 'BTC' ? null : RAMP[A].BTC, R === 'BTC' ? null : RAMP[B].BTC);
    if (R === 'BTC') walletNode(r, '受け取る人', 'LN', B);
    else {
      const k = RAMP[B].BTC;
      if (!k) { na.push(`ビットコイン（ライトニング）：${C[B].n}でBTCを${aname(R)}に換えられる業者を想定していません`); return; }
      r.uses.add(k);
      if (EX[k].ln) { r.node('🏢', EX[k].full, B).fix('BTC', 0, 'ライトニングで入金').tu('ライトニング入金の反映時間'); }
      else {
        r.need(r.amt * 1e8 >= P.boltzMin, `LN→オンチェーンのスワップは最低${P.boltzMin.toLocaleString()} sats`); r.node('🔄', 'スワップ（LN→オンチェーン）', 'net', 30, 'スワップ・承認待ち').tu('スワップにかかる時間').pct(P.boltzRev, 'スワップ手数料（Boltz' + (AUTO.has('boltzRev') ? '・自動取得' : '・未確認') + '）').fix('USD', netUSD('BTC'), 'オンチェーン手数料');
        r.node('🏢', EX[k].full, B); EX[k].dep(r, 'BTC');
      }
      sell(r, k); withdraw(r, k, '受け取る人'); finishFiat(r, R);
    }
    personR(r, B);
    let note = 'ライトニングは数秒・数satsで届き、少額ほどオンチェーンより有利です。ただしライトニングに対応していない取引所を使う側ではスワップ（約0.5%＋オンチェーン手数料）をはさむので、法定通貨どうしの送金ではかえって割高になることがあります。';
    list.push({ id: 'ln', name: 'ビットコイン（ライトニング）', short: 'BTC ⚡', kind: 'crypto', run: r.done(), note: note + exNotes(r) });
  })();

  for (let i = list.length - 1; i >= 0; i--) {
    if (list[i].run.blocked) { na.push(`${list[i].name}：この金額では使えません（${list[i].run.blocked}）`); list.splice(i, 1); }
  }
  const inUSD = toUSD(S, amt);
  list.forEach(x => {
    x.outAmt = x.run.amt; x.outAsset = x.run.asset;
    x.outUSD = toUSD(x.outAsset, x.outAmt);
    x.costUSD = inUSD - x.outUSD;
    x.costPct = inUSD > 0 ? x.costUSD / inUSD * 100 : 0;
    x.keep = 100 - x.costPct;
    x.netCost = x.run.steps.filter(st2 => st2.place === 'net').reduce((t, st2) => t + st2.fees.reduce((u, f) => u + f.usd, 0), 0);
    x.min = x.run.min; x.dead = x.run.dead; x.xfers = x.run.xfers || 0;
    x.unk = [...x.run.unk]; x.tunk = [...x.run.tunk];
    if (x.run.transferUnverified) x.note += ' <span class="warn">送付可否未確認。相手先の取引所、対応ネットワーク、口座名義などの条件を確認してください。</span>';
    if (x.unk.length || x.tunk.length) x.note += ` <span class="warn">この経路には、公式で確認できていない数字が含まれます（${[...x.unk.map(u => u.replace(/（.*$/, '')), ...x.tunk.map(t => t + 'の時間')].slice(0, 6).join('・')}${x.unk.length + x.tunk.length > 6 ? 'など' : ''}）。</span>`;
    x.via = [...new Set(x.run.steps.filter(s2 => s2.icon === '🏢' || /（.+銀行|（Chase|（Bank of|（Wells|（Citi/.test(s2.name)).map(s2 => s2.icon === '🏢' ? s2.name.replace(/（.*）/, '') : s2.name.replace(/^.*（(.*)）$/, '$1')))];
    x.unverified = !!(x.run.unknownMin && inUSD * rate.fx.JPY < 10000);
    if (x.unverified) x.note += ` <span class="warn">${[...x.run.unknownMin].join('・')}の最小注文数量は確認できていません。少額では注文できない可能性があります。</span>`;
  });
  list.sort(compareRoutes);
  return { list, na };
}

// ===== 状態 =====
const st = { send: 'USD', recv: 'JPY', from: 'US', to: 'JP', sort: 'cheap', unit: 'asset', bankA: '', bankB: '' };

// ===== 金額の入力単位（送る通貨 / 表示通貨 / sats） =====
const sameMoney = (a, b) => a === b || ((a === 'JPYC' || a === 'JPY') && (b === 'JPYC' || b === 'JPY')) || (['USD', 'USDC', 'USDT'].includes(a) && ['USD', 'USDC', 'USDT'].includes(b));
function fixUnit() {
  if (st.unit === 'sats' && st.send !== 'BTC') st.unit = 'asset';
  if (st.unit === 'disp' && sameMoney(dispCur(), st.send)) st.unit = 'asset';
}
const unitCode = () => st.unit === 'disp' ? dispCur() : st.unit === 'sats' ? 'sats' : st.send;
function getAmt() {
  const v = +$('amount').value || 0;
  if (st.unit === 'disp') return fromUSD(st.send, toUSD(dispCur(), v));
  if (st.unit === 'sats') return v / 1e8;
  return v;
}
// 米ドル換算の額を、今の入力単位で欄に入れる（nice=true なら切りのいい数字に）
function setAmtUSD(usd, nice) {
  fixUnit();
  let v;
  if (st.unit === 'sats') v = Math.round(fromUSD('BTC', usd) * 1e8);
  else {
    const a = st.unit === 'disp' ? dispCur() : st.send;
    v = nice ? niceAmount(usd, a) : fromUSD(a, usd);
    if (!nice) v = isFiat(a) || a === 'JPYC' || a === 'USDC' || a === 'USDT' ? Math.round(v * 100) / 100 : +v.toPrecision(8);
    if (nice && (st.unit === 'disp' || isFiat(a))) v = Math.round(v);
  }
  if (st.unit === 'sats' && nice) v = +v.toPrecision(2);
  $('amount').value = v;
}
function renderUnitSeg() {
  fixUnit();
  const opts = [['asset', st.send]];
  if (!sameMoney(dispCur(), st.send)) opts.push(['disp', aname(dispCur()) + 'で入力']);
  if (st.send === 'BTC') opts.push(['sats', 'sats']);
  $('unitSeg').innerHTML = opts.length > 1 ? opts.map(([k, l]) => `<button class="${st.unit === k ? 'on' : ''}" data-u="${k}">${esc(l)}</button>`).join('') : '';
  $('unitSeg').querySelectorAll('button').forEach(b => b.onclick = () => {
    if (st.unit === b.dataset.u) return;
    const usd = toUSD(st.send, getAmt());
    st.unit = b.dataset.u;
    setAmtUSD(usd, false);
    renderUnitSeg(); calc();
  });
  $('unit').textContent = unitCode();
}

// ===== 入力画面 =====
// 暗号資産のロゴ（cryptocurrency-icons / CC0-1.0）
const LOGO = {
  BTC: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAzMiAzMiI+PGcgZmlsbD0ibm9uZSIgZmlsbC1ydWxlPSJldmVub2RkIj48Y2lyY2xlIGN4PSIxNiIgY3k9IjE2IiByPSIxNiIgZmlsbD0iI0Y3OTMxQSIvPjxwYXRoIGZpbGw9IiNGRkYiIGZpbGwtcnVsZT0ibm9uemVybyIgZD0iTTIzLjE4OSAxNC4wMmMuMzE0LTIuMDk2LTEuMjgzLTMuMjIzLTMuNDY1LTMuOTc1bC43MDgtMi44NC0xLjcyOC0uNDMtLjY5IDIuNzY1Yy0uNDU0LS4xMTQtLjkyLS4yMi0xLjM4NS0uMzI2bC42OTUtMi43ODNMMTUuNTk2IDZsLS43MDggMi44MzljLS4zNzYtLjA4Ni0uNzQ2LS4xNy0xLjEwNC0uMjZsLjAwMi0uMDA5LTIuMzg0LS41OTUtLjQ2IDEuODQ2czEuMjgzLjI5NCAxLjI1Ni4zMTJjLjcuMTc1LjgyNi42MzguODA1IDEuMDA2bC0uODA2IDMuMjM1Yy4wNDguMDEyLjExLjAzLjE4LjA1N2wtLjE4My0uMDQ1LTEuMTMgNC41MzJjLS4wODYuMjEyLS4zMDMuNTMxLS43OTMuNDEuMDE4LjAyNS0xLjI1Ni0uMzEzLTEuMjU2LS4zMTNsLS44NTggMS45NzggMi4yNS41NjFjLjQxOC4xMDUuODI4LjIxNSAxLjIzMS4zMThsLS43MTUgMi44NzIgMS43MjcuNDMuNzA4LTIuODRjLjQ3Mi4xMjcuOTMuMjQ1IDEuMzc4LjM1N2wtLjcwNiAyLjgyOCAxLjcyOC40My43MTUtMi44NjZjMi45NDguNTU4IDUuMTY0LjMzMyA2LjA5Ny0yLjMzMy43NTItMi4xNDYtLjAzNy0zLjM4NS0xLjU4OC00LjE5MiAxLjEzLS4yNiAxLjk4LTEuMDAzIDIuMjA3LTIuNTM4em0tMy45NSA1LjUzOGMtLjUzMyAyLjE0Ny00LjE0OC45ODYtNS4zMi42OTVsLjk1LTMuODA1YzEuMTcyLjI5MyA0LjkyOS44NzIgNC4zNyAzLjExem0uNTM1LTUuNTY5Yy0uNDg3IDEuOTUzLTMuNDk1Ljk2LTQuNDcuNzE3bC44Ni0zLjQ1Yy45NzUuMjQzIDQuMTE4LjY5NiAzLjYxIDIuNzMzeiIvPjwvZz48L3N2Zz4=',
  ETH: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAzMiAzMiI+PGcgZmlsbD0ibm9uZSIgZmlsbC1ydWxlPSJldmVub2RkIj48Y2lyY2xlIGN4PSIxNiIgY3k9IjE2IiByPSIxNiIgZmlsbD0iIzYyN0VFQSIvPjxnIGZpbGw9IiNGRkYiIGZpbGwtcnVsZT0ibm9uemVybyI+PHBhdGggZmlsbC1vcGFjaXR5PSIuNjAyIiBkPSJNMTYuNDk4IDR2OC44N2w3LjQ5NyAzLjM1eiIvPjxwYXRoIGQ9Ik0xNi40OTggNEw5IDE2LjIybDcuNDk4LTMuMzV6Ii8+PHBhdGggZmlsbC1vcGFjaXR5PSIuNjAyIiBkPSJNMTYuNDk4IDIxLjk2OHY2LjAyN0wyNCAxNy42MTZ6Ii8+PHBhdGggZD0iTTE2LjQ5OCAyNy45OTV2LTYuMDI4TDkgMTcuNjE2eiIvPjxwYXRoIGZpbGwtb3BhY2l0eT0iLjIiIGQ9Ik0xNi40OTggMjAuNTczbDcuNDk3LTQuMzUzLTcuNDk3LTMuMzQ4eiIvPjxwYXRoIGZpbGwtb3BhY2l0eT0iLjYwMiIgZD0iTTkgMTYuMjJsNy40OTggNC4zNTN2LTcuNzAxeiIvPjwvZz48L2c+PC9zdmc+',
  SOL: 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMzIiIGhlaWdodD0iMzIiIHZpZXdCb3g9IjAgMCAzMiAzMiIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIj48Y2lyY2xlIGZpbGw9IiM2NkY5QTEiIGN4PSIxNiIgY3k9IjE2IiByPSIxNiIvPjxwYXRoIGQ9Ik05LjkyNSAxOS42ODdhLjU5LjU5IDAgMDEuNDE1LS4xN2gxNC4zNjZhLjI5LjI5IDAgMDEuMjA3LjQ5N2wtMi44MzggMi44MTVhLjU5LjU5IDAgMDEtLjQxNS4xNzFINy4yOTRhLjI5MS4yOTEgMCAwMS0uMjA3LS40OThsMi44MzgtMi44MTV6bTAtMTAuNTE3QS41OS41OSAwIDAxMTAuMzQgOWgxNC4zNjZjLjI2MSAwIC4zOTIuMzE0LjIwNy40OThsLTIuODM4IDIuODE1YS41OS41OSAwIDAxLS40MTUuMTdINy4yOTRhLjI5MS4yOTEgMCAwMS0uMjA3LS40OTdMOS45MjUgOS4xN3ptMTIuMTUgNS4yMjVhLjU5LjU5IDAgMDAtLjQxNS0uMTdINy4yOTRhLjI5MS4yOTEgMCAwMC0uMjA3LjQ5OGwyLjgzOCAyLjgxNWMuMTEuMTA5LjI2LjE3LjQxNS4xN2gxNC4zNjZhLjI5MS4yOTEgMCAwMC4yMDctLjQ5OGwtMi44MzgtMi44MTV6IiBmaWxsPSIjRkZGIi8+PC9nPjwvc3ZnPg==',
  XRP: 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMzIiIGhlaWdodD0iMzIiIHZpZXdCb3g9IjAgMCAzMiAzMiIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIj48Y2lyY2xlIGN4PSIxNiIgY3k9IjE2IiByPSIxNiIgZmlsbD0iIzIzMjkyRiIvPjxwYXRoIGQ9Ik0yMy4wNyA4aDIuODlsLTYuMDE1IDUuOTU3YTUuNjIxIDUuNjIxIDAgMDEtNy44OSAwTDYuMDM1IDhIOC45M2w0LjU3IDQuNTIzYTMuNTU2IDMuNTU2IDAgMDA0Ljk5NiAwTDIzLjA3IDh6TTguODk1IDI0LjU2M0g2bDYuMDU1LTUuOTkzYTUuNjIxIDUuNjIxIDAgMDE3Ljg5IDBMMjYgMjQuNTYyaC0yLjg5NUwxOC41IDIwYTMuNTU2IDMuNTU2IDAgMDAtNC45OTYgMGwtNC42MSA0LjU2M3oiIGZpbGw9IiNGRkYiLz48L2c+PC9zdmc+',
  USDC: 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMzIiIGhlaWdodD0iMzIiIHZpZXdCb3g9IjAgMCAzMiAzMiIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIj48Y2lyY2xlIGZpbGw9IiMzRTczQzQiIGN4PSIxNiIgY3k9IjE2IiByPSIxNiIvPjxnIGZpbGw9IiNGRkYiPjxwYXRoIGQ9Ik0yMC4wMjIgMTguMTI0YzAtMi4xMjQtMS4yOC0yLjg1Mi0zLjg0LTMuMTU2LTEuODI4LS4yNDMtMi4xOTMtLjcyOC0yLjE5My0xLjU3OCAwLS44NS42MS0xLjM5NiAxLjgyOC0xLjM5NiAxLjA5NyAwIDEuNzA3LjM2NCAyLjAxMSAxLjI3NWEuNDU4LjQ1OCAwIDAwLjQyNy4zMDNoLjk3NWEuNDE2LjQxNiAwIDAwLjQyNy0uNDI1di0uMDZhMy4wNCAzLjA0IDAgMDAtMi43NDMtMi40ODlWOS4xNDJjMC0uMjQzLS4xODMtLjQyNS0uNDg3LS40ODZoLS45MTVjLS4yNDMgMC0uNDI2LjE4Mi0uNDg3LjQ4NnYxLjM5NmMtMS44MjkuMjQyLTIuOTg2IDEuNDU2LTIuOTg2IDIuOTc0IDAgMi4wMDIgMS4yMTggMi43OTEgMy43NzggMy4wOTUgMS43MDcuMzAzIDIuMjU1LjY2OCAyLjI1NSAxLjYzOSAwIC45Ny0uODUzIDEuNjM4LTIuMDExIDEuNjM4LTEuNTg1IDAtMi4xMzMtLjY2Ny0yLjMxNi0xLjU3OC0uMDYtLjI0Mi0uMjQ0LS4zNjQtLjQyNy0uMzY0aC0xLjAzNmEuNDE2LjQxNiAwIDAwLS40MjYuNDI1di4wNmMuMjQzIDEuNTE4IDEuMjE5IDIuNjEgMy4yMyAyLjkxNHYxLjQ1N2MwIC4yNDIuMTgzLjQyNS40ODcuNDg1aC45MTVjLjI0MyAwIC40MjYtLjE4Mi40ODctLjQ4NVYyMS4zNGMxLjgyOS0uMzAzIDMuMDQ3LTEuNTc4IDMuMDQ3LTMuMjE3eiIvPjxwYXRoIGQ9Ik0xMi44OTIgMjQuNDk3Yy00Ljc1NC0xLjctNy4xOTItNi45OC01LjQyNC0xMS42NTMuOTE0LTIuNTUgMi45MjUtNC40OTEgNS40MjQtNS40MDIuMjQ0LS4xMjEuMzY1LS4zMDMuMzY1LS42MDd2LS44NWMwLS4yNDItLjEyMS0uNDI0LS4zNjUtLjQ4NS0uMDYxIDAtLjE4MyAwLS4yNDQuMDZhMTAuODk1IDEwLjg5NSAwIDAwLTcuMTMgMTMuNzE3YzEuMDk2IDMuNCAzLjcxNyA2LjAxIDcuMTMgNy4xMDIuMjQ0LjEyMS40ODggMCAuNTQ4LS4yNDMuMDYxLS4wNi4wNjEtLjEyMi4wNjEtLjI0M3YtLjg1YzAtLjE4Mi0uMTgyLS40MjQtLjM2NS0uNTQ2em02LjQ2LTE4LjkzNmMtLjI0NC0uMTIyLS40ODggMC0uNTQ4LjI0Mi0uMDYxLjA2MS0uMDYxLjEyMi0uMDYxLjI0M3YuODVjMCAuMjQzLjE4Mi40ODUuMzY1LjYwNyA0Ljc1NCAxLjcgNy4xOTIgNi45OCA1LjQyNCAxMS42NTMtLjkxNCAyLjU1LTIuOTI1IDQuNDkxLTUuNDI0IDUuNDAyLS4yNDQuMTIxLS4zNjUuMzAzLS4zNjUuNjA3di44NWMwIC4yNDIuMTIxLjQyNC4zNjUuNDg1LjA2MSAwIC4xODMgMCAuMjQ0LS4wNmExMC44OTUgMTAuODk1IDAgMDA3LjEzLTEzLjcxN2MtMS4wOTYtMy40Ni0zLjc3OC02LjA3LTcuMTMtNy4xNjJ6Ii8+PC9nPjwvZz48L3N2Zz4=',
  USDT: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAzMiAzMiI+PGcgZmlsbD0ibm9uZSIgZmlsbC1ydWxlPSJldmVub2RkIj48Y2lyY2xlIGN4PSIxNiIgY3k9IjE2IiByPSIxNiIgZmlsbD0iIzI2QTE3QiIvPjxwYXRoIGZpbGw9IiNGRkYiIGQ9Ik0xNy45MjIgMTcuMzgzdi0uMDAyYy0uMTEuMDA4LS42NzcuMDQyLTEuOTQyLjA0Mi0xLjAxIDAtMS43MjEtLjAzLTEuOTcxLS4wNDJ2LjAwM2MtMy44ODgtLjE3MS02Ljc5LS44NDgtNi43OS0xLjY1OCAwLS44MDkgMi45MDItMS40ODYgNi43OS0xLjY2djIuNjQ0Yy4yNTQuMDE4Ljk4Mi4wNjEgMS45ODguMDYxIDEuMjA3IDAgMS44MTItLjA1IDEuOTI1LS4wNnYtMi42NDNjMy44OC4xNzMgNi43NzUuODUgNi43NzUgMS42NTggMCAuODEtMi44OTUgMS40ODUtNi43NzUgMS42NTdtMC0zLjU5di0yLjM2Nmg1LjQxNFY3LjgxOUg4LjU5NXYzLjYwOGg1LjQxNHYyLjM2NWMtNC40LjIwMi03LjcwOSAxLjA3NC03LjcwOSAyLjExOCAwIDEuMDQ0IDMuMzA5IDEuOTE1IDcuNzA5IDIuMTE4djcuNTgyaDMuOTEzdi03LjU4NGM0LjM5My0uMjAyIDcuNjk0LTEuMDczIDcuNjk0LTIuMTE2IDAtMS4wNDMtMy4zMDEtMS45MTQtNy42OTQtMi4xMTciLz48L2c+PC9zdmc+',
};
const symBox = a => { const m = asset(a); return LOGO[a] ? `<span class="sym logo"><img src="${LOGO[a]}" alt=""></span>` : `<span class="sym g-${m.g}">${esc(m.sym)}</span>`; };
function assetOptions(country) {
  const fiats = [...new Set([fiat(country), 'USD'])];
  const stable = ['USDC', 'USDT'];
  if (st.from === 'JP' || st.to === 'JP') stable.push('JPYC');
  return { fiat: fiats, crypto: ['BTC', 'ETH', 'SOL', 'XRP'], stable };
}
function renderControls() {
  const cp = (c, lead) => `<span class="flagbox">${C[c].f}</span><span><span class="gp">${lead}</span><br><span class="nm">${C[c].n}</span></span><span class="chg">変更 ›</span>`;
  $('pickFrom').innerHTML = cp(st.from, 'どこから');
  $('pickTo').innerHTML = cp(st.to, 'どこへ');
  const pk = (a, lead) => { const m = asset(a); return `${symBox(a)}<span><span class="gp">${lead}・${GROUPS[m.g]}</span><br><span class="nm">${esc(m.name)}</span></span><span class="chg">変更 ›</span>`; };
  $('pickSend').innerHTML = pk(st.send, '送るもの');
  $('pickRecv').innerHTML = pk(st.recv, '受け取るもの');
  renderUnitSeg();
  $('rlabA').textContent = `1米ドル＝何${aname(fiat(st.from))}`;
  $('rlabB').textContent = `1米ドル＝何${aname(fiat(st.to))}`;
  $('r-fxA').value = +rate.fx[fiat(st.from)].toPrecision(6);
  $('r-fxB').value = +rate.fx[fiat(st.to)].toPrecision(6);
  $('rowA').style.display = fiat(st.from) === 'USD' ? 'none' : '';
  $('rowB').style.display = fiat(st.to) === 'USD' || fiat(st.to) === fiat(st.from) ? 'none' : '';
}
function openSheet(title, hint, groups, onPick) {
  $('sheetTitle').textContent = title;
  $('sheetHint').textContent = hint;
  $('sheetBody').innerHTML = groups.map(g => `<div class="ggrp"><div class="gt">${esc(g.label)}</div><div class="opts">` +
    g.items.map(it => `<button class="opt ${it.on ? 'on' : ''}" data-k="${esc(it.key)}">${it.icon}<span><span class="nm">${esc(it.name)}</span><br><span class="ds">${esc(it.ds)}</span></span></button>`).join('') +
    '</div></div>').join('');
  $('sheetBody').querySelectorAll('.opt').forEach(b => b.onclick = () => { onPick(b.dataset.k); closeSheet(); refresh(); });
  $('sheetBg').classList.add('on'); $('sheet').classList.add('on');
  setTimeout(() => { const on = $('sheetBody').querySelector('.opt.on'); on && on.focus(); }, 50);
}
function closeSheet() { $('sheetBg').classList.remove('on'); $('sheet').classList.remove('on'); }
function countrySheet(key) {
  const other = key === 'from' ? st.to : st.from;
  const groups = Object.entries(CGROUPS).map(([g, label]) => ({
    label,
    items: Object.entries(C).filter(([c, d]) => d.g === g && c !== other).map(([c, d]) => ({
      key: c, on: st[key] === c, icon: `<span class="flagbox">${d.f}</span>`, name: d.n,
      ds: `${aname(d.cur)}・` + (c === 'US' ? '銀行4行・取引所3社' : c === 'JP' ? '銀行6行・取引所6社・JPYC' : '銀行1行・取引所2社（未確認の項目が多い）'),
    })),
  }));
  openSheet(key === 'from' ? '送る人はどの国にいますか？' : '受け取る人はどの国にいますか？',
    '主要先進国と、世界銀行の推計で送金の受け取りが多い国を中心に並べています。', groups, c => {
      const prevFiat = fiat(st[key]);
      st[key] = c;
      if (key === 'from') st.bankA = ''; else st.bankB = '';
      const aKey = key === 'from' ? 'send' : 'recv';
      if (isFiat(st[aKey]) && st[aKey] === prevFiat) st[aKey] = fiat(c);
      if (key === 'from' && isFiat(st.send)) setAmtUSD(1000, true);
    });
}
function assetSheet(key) {
  const country = key === 'send' ? st.from : st.to;
  const opts = assetOptions(country);
  const groups = Object.entries(opts).map(([g, list]) => ({
    label: GROUPS[g],
    items: list.map(a => ({ key: a, on: st[key] === a, icon: symBox(a), name: aname(a), ds: g === 'fiat' ? a + (a === fiat(country) ? '（' + C[country].n + 'の通貨）' : '') : asset(a).ds })),
  }));
  openSheet(key === 'send' ? '何を送りますか？' : '相手は何で受け取りますか？',
    key === 'send' ? '送る人が今持っているものを選んでください。' : '相手の手元に最終的に届くものを選んでください。', groups, a => {
      st[key] = a;
      if (key === 'send') setAmtUSD(1000, true);
    });
}

// ===== 価値をいちばん保てる受け取り方 =====
// 受け取る国で、現地通貨に換えられる（換金できる）ものか
const cashable = (a, B) => isFiat(a) || !!(RAMP[B] && RAMP[B][a]);
function cashWarn(a, B) {
  if (cashable(a, B)) return '';
  const why = a === 'JPYC'
    ? 'JPYCを日本円に戻せるのは日本のJPYC EXだけで、マイナンバーカードによる本人確認と日本の銀行口座が必要です。DEXでUSDCなどに交換する手もありますが、流動性が小さく、このシミュレーターでは計算していません。'
    : `${C[B].n}では${aname(a)}を現地通貨に換えられる業者を想定していません。`;
  return `<div class="cwarn"><b>⚠ ${C[B].n}では換金しにくい受け取り方です</b><br>${why}</div>`;
}
// 受け取るものごとに、いちばん得なルートの結果を出す
function receiveOptions(S, A, B, amt) {
  const o = assetOptions(B);
  return [...o.fiat, ...o.crypto, ...o.stable].map(R2 => {
    const b = buildRoutes(S, A, R2, B, amt).list.find(x => !x.dead);
    return b ? { R: R2, route: b, cash: cashable(R2, B) } : null;
  }).filter(Boolean).sort((a, b) => b.route.keep - a.route.keep);
}
// ===== 早見表：送るもの × 受け取るもの =====
const mxAssets = (c, opts) => [fiat(c), ...opts.crypto, ...opts.stable];
let mxTimer = null;
function mxCompare(S, R, mineKey, val) {
  const cur = val[S + '|' + R];
  if (!mineKey) return '';
  const best = val[mineKey], bestR = mineKey.split('|')[1];
  if (bestR === R) return `<div class="mxstar"><i class="mdot"></i>${esc(aname(S))}の受け取り候補：<b>${esc(aname(R))}</b>（${best.keep.toFixed(2)}%）</div>`;
  if (!cur) return `<div class="mxstar"><i class="mdot"></i>受け取り候補：<b>${esc(aname(bestR))}</b>（${best.keep.toFixed(2)}%）</div>`;
  const dk = best.keep - cur.keep, dm = cur.min - best.min;
  const faster = !best.tunk && !cur.tunk && dm >= 5 ? `${human(dm)}早く` : '';
  let how;
  if (dk >= 0.05) how = `約${dk.toFixed(1)}ポイント多く` + (faster ? `、しかも${faster}` : '');
  else if (dk <= -0.05) how = `価値は約${(-dk).toFixed(1)}ポイント少なく、${faster || '所要時間は結果を参照して'}`;
  else how = faster ? `ほぼ同じ価値のまま、${faster}` : 'ほぼ同じ価値で';
  return `<div class="mxstar"><i class="mdot"></i>受け取るものを変えるなら：<b>${esc(aname(bestR))}</b>で受け取ると、今の${esc(aname(R))}より${how}届きます（${best.keep.toFixed(2)}%・${best.tunk ? '時間の一部が未確認' : human(best.min)}）。</div>`;
}
const shortTime = m => m < 1 ? '数秒' : m < 60 ? Math.round(m) + '分' : m < 1440 ? Math.round(m / 60) + '時間' : Math.round(m / 1440) + '日';
const speedCls = m => m < 60 ? 'fast' : m < 1440 ? 'mid' : 'slow';
function renderAlt(S, A, R, B, amt) {
  clearTimeout(mxTimer);
  mxTimer = setTimeout(() => renderMatrix(S, A, R, B, amt), 120);
}
function renderMatrix(S, A, R, B, amt) {
  const usd = toUSD(S, amt);
  if (!(usd > 0)) { $('alt').innerHTML = ''; return; }
  const rows = mxAssets(A, assetOptions(A)), cols = mxAssets(B, assetOptions(B));
  if (!rows.includes(S)) rows.push(S);
  if (!cols.includes(R)) cols.push(R);
  const val = {};
  rows.forEach(s => cols.forEach(r => {
    // 所要時間を確認できた候補同士で、受取率の差が0.3ポイント以内なら速い方を採用する。
    const alive = buildRoutes(s, A, r, B, usd / toUSD(s, 1)).list.filter(y => !y.dead);
    const top = alive[0];
    const x = top && !top.tunk.length && !referenceRoute(top)
      ? alive.filter(y => !referenceRoute(y) && !y.tunk.length && y.keep >= top.keep - 0.3).sort(compareTimes)[0]
      : top;
    val[s + '|' + r] = x ? { keep: x.keep, min: x.min, unv: referenceRoute(x), unk: x.unk.length > 0, tunk: x.tunk.length > 0, name: x.short || x.name } : null;
  }));
  const all = Object.values(val).filter(Boolean).map(v => v.keep);
  const okCells = Object.entries(val).filter(([k, v]) => v && cashable(k.split('|')[1], B) && !v.unv);
  const myCells = okCells.filter(([k]) => k.split('|')[0] === S);
  const myMax = Math.max(...myCells.map(([, v]) => v.keep));
  const bestValue = myCells.find(([, value]) => value.keep === myMax);
  const mine = bestValue && !bestValue[1].tunk
    ? myCells.filter(([, value]) => !value.tunk && value.keep >= myMax - 0.3).sort((a, b) => a[1].min - b[1].min || b[1].keep - a[1].keep)[0]
    : bestValue;
  const mineKey = mine && mine[0];
  const lo = Math.min(...all), hi = Math.max(...all);
  const head = cols.map(r => `<th class="${cashable(r, B) ? '' : 'nc'}" title="${esc(aname(r))}">${symBox(r)}<b>${r}${cashable(r, B) ? '' : '⚠'}</b></th>`).join('');
  const body = rows.map(s => {
    const rowBest = Math.max(...cols.filter(r => cashable(r, B) && val[s + '|' + r] && !val[s + '|' + r].unv).map(r => val[s + '|' + r].keep));
    return `<tr><th class="rh" title="${esc(aname(s))}">${symBox(s)}<b>${s}</b></th>` + cols.map(r => {
      const v = val[s + '|' + r];
      if (!v) return '<td class="na"><span>—</span></td>';
      const t = Math.max(0, Math.min(1, (v.keep - 97) / 3));
      const cls = [s === S && r === R ? 'now' : '', s + '|' + r === mineKey ? 'mine' : '', !v.unv && v.keep === rowBest && cashable(r, B) ? 'best' : '', cashable(r, B) ? '' : 'nc', v.unv ? 'unv' : ''].join(' ');
      return `<td class="${cls}" style="--t:${t.toFixed(2)}"><button data-s="${s}" data-r="${r}" title="${esc(aname(s))}→${esc(aname(r))}：${v.keep.toFixed(2)}%・${human(v.min)}（${esc(v.name)}）"><span class="mk">${(Math.floor(v.keep * 10 + 1e-9) / 10).toFixed(1)}${v.unk || v.unv ? '<sup>※</sup>' : ''}</span><span class="mt ${v.tunk ? '' : speedCls(v.min)}">${shortTime(v.min)}${v.tunk ? '?' : ''}</span></button></td>`;
    }).join('') + '</tr>';
  }).join('');
  $('alt').innerHTML = `<section class="sec">
    <div class="sec-h"><h2>早見表：何で送って、何で受け取る？</h2><span class="sec-sub">${fmtCost(usd)}分を送ったとき、届く価値（%）と届くまでの時間</span></div>
    <div class="mxwrap"><table class="mx">
      <thead><tr><th class="cap0"></th><th class="capx" colspan="${cols.length}">受け取る人に届くもの →</th></tr>
      <tr><th class="capy">送る人の<br>手元 ↓</th>${head}</tr></thead>
      <tbody>${body}</tbody>
    </table></div>
    ${mxCompare(S, R, mineKey, val)}
    <p class="fine">縦は送る人の手元にあるもの（すでに持っている前提）、横は受け取る人の手元に届くもの。色は届く価値の絶対値で、100%に近いほど濃く、97%以下は薄いままです。時間の文字が紫のものは1時間以内に届きます。<b>※</b>は公式で確認できていない数字を含むもの、時間の<b>?</b>は時間の一部が確認できていないものです（どれが未確認かは各ルートの詳細と「数字の根拠」に書いています）。取引所が暗号資産を出庫する処理の時間は、多くの取引所が公表していないため入れていません。黄色い点は上の文で挙げた組み合わせです。時間を確認できた候補同士で価値の差が0.3ポイント以内なら速いルートを選びます。<b>太字</b>はその行でいちばん多く届く組み合わせ、枠つきが今の選択。⚠は${esc(C[B].n)}で現金に換えにくいものです。マスをタップするとその組み合わせのルートを表示します。</p>
  </section>`;
  $('alt').querySelectorAll('.mx button').forEach(b => b.onclick = () => {
    const s2 = b.dataset.s;
    if (s2 !== st.send) { st.send = s2; setAmtUSD(usd, false); }
    st.recv = b.dataset.r; refresh();
    $('out').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

// ===== 結果画面 =====
const NET_KIND = { '⛓️': '🌍 ブロックチェーン', '🌐': '🌍 銀行どうしの送金網（SWIFT）', '💸': '🌍 Wiseの送金網', '⚡': '🌍 ライトニング（ビットコインの上の送金網）', '🔄': '🌍 ブロックチェーン⇔ライトニングの交換' };
const placeLabel = (p, s) => p === 'net' ? (s && NET_KIND[s.icon]) || '🌍 国をまたいで運ぶ部分' : p === 'self' ? '自分で管理' : C[p].f + ' ' + C[p].n;
const KB = { fiat: '<span class="badge b-fiat">銀行・送金サービス</span>', crypto: '<span class="badge b-crypto">暗号資産</span>', stable: '<span class="badge b-stable">ステーブルコイン</span>' };
const KCOL = { fiat: 'var(--fiat)', crypto: 'var(--crypto)', stable: 'var(--stable)' };

function renderBanks() {
  [['A', st.from, 's'], ['B', st.to, 'r']].forEach(([k, c, side]) => {
    const L = (BANKS[c] || []).filter(b => side === 's' ? b.canSend !== false : b.canRecv !== false);
    $('bank' + k + 'Wrap').style.display = L.length ? '' : 'none';
    if (!L.length) return;
    $('bank' + k).innerHTML = `<option value="">指定しない（いちばん安い銀行で計算）</option>` + L.map(b => `<option value="${b.id}">${esc(b.name)}</option>`).join('');
    $('bank' + k).value = st['bank' + k] || '';
  });
}
function calc() {
  renderBanks();
  const amt = getAmt();
  const { send: S, recv: R, from: A, to: B } = st;
  const inUSD = toUSD(S, amt);
  const D = dispCur();
  $('amtHint').textContent = amt <= 0 ? '' : st.unit !== 'asset' ? `＝ ${fmt(S, amt)} を送る` + (S === 'BTC' && st.unit !== 'sats' ? `（${Math.round(amt * 1e8).toLocaleString()} sats）` : '') + (D !== 'USD' && !sameMoney(S, 'USD') ? ` / ${fmt('USD', inUSD)}` : '') : amt > 0 ? `≈ ${fmt(D, fromUSD(D, inUSD))}` + (D !== 'USD' ? ` / ${fmt('USD', inUSD)}` : '') + (S === 'BTC' ? ` / ${Math.round(amt * 1e8).toLocaleString()} sats` : '') : '';
  $('rateSum').textContent = `BTC $${Math.round(rate.BTC).toLocaleString()} / ETH $${Math.round(rate.ETH).toLocaleString()}`;

  const out = $('out');
  if (amt <= 0) { out.innerHTML = '<div class="empty">金額を入力してください</div>'; $('bestEst').innerHTML = ''; $('alt').innerHTML = ''; return; }

  const { list, na } = buildRoutes(S, A, R, B, amt);
  const alive = list.filter(x => !x.dead);
  const rated = alive.filter(x => !referenceRoute(x));
  const best = rated[0];
  const estimate = best || alive[0];
  const fastest = rated.filter(x => !x.tunk.length).sort(compareTimes)[0];
  let est = estimate ? `<div><span class="estl">${esc(aname(R))}で受け取るなら、${best ? 'いちばん得なルートで' : '参考試算'}</span><b>${withLocal(estimate.outAsset, estimate.outAmt)}</b><div class="keep">送った価値の <b>${estimate.keep.toFixed(2)}%</b> が届く・${estimate.name}経由</div>${estimate.run.transferUnverified ? '<div class="keep warn">送付可否未確認</div>' : ''}${estimate.run.bookFallback ? '<div class="keep warn">BTCの板が利用できないため参考価格で計算</div>' : ''}${estimate.unverified ? `<div class="keep warn">※ ${esc((estimate.via || []).join('・'))}の最低額を確認できていません。この金額では実際には送れない可能性があります。</div>` : ''}</div>` : `<div class="estl">この金額で${esc(aname(R))}を届けられるルートはありません。下の「使えない理由」を確認してください。</div>`;
  est += cashWarn(R, B);
  $('bestEst').innerHTML = est;
  renderAlt(S, A, R, B, amt);

  const sorted = st.sort === 'fast'
    ? [...list].sort((a, b) => (!!a.dead - !!b.dead) || (referenceRoute(a) - referenceRoute(b)) || compareTimes(a, b) || (b.outUSD - a.outUSD))
    : list;
  const q = `${C[A].f} ${C[A].n}の${aname(S)} <b>${withLocal(S, amt)}</b> <span class="qarr">→</span> ${C[B].f} ${C[B].n}で${aname(R)}を受け取る`;
  let h = `<section class="sec">
    <div class="sec-h"><h2>ルート検索の結果</h2><div class="sortseg">${[['cheap', '多く届く順'], ['fast', '早い順']].map(([k, l]) => `<button class="${st.sort === k ? 'on' : ''}" data-s="${k}">${l}</button>`).join('')}</div></div>
    <div class="query">${q}</div>`;
  if (inUSD * rate.fx.JPY < 1000) h += `<div class="cwarn small"><b>少額の送金について</b><br>金額が小さいと、手数料で目減りするだけでなく、取引所の最小注文数量・最小入出金額に届かないことがあります。このシミュレーターに入れてあるのは、公式に確認できた最低額（日本の取引所6社とKrakenの最小注文数量・最小出金数量・日本円の最低出金額、Coinbaseの最小取引額$1、Strikeの最低出金$1、Boltzの25,000sats、JPYCの3,000円、XRP・SOLの新しいウォレットに必要な最低残高）だけです。実際に送る前に、使うサービスの最低額を確認してください。</div>`;
  if (!list.length) h += `<div class="empty">この金額・組み合わせで使えるルートが見つかりませんでした。</div>${na.length ? `<div class="na"><b>使えない理由</b><br>${na.map(esc).join('<br>')}</div>` : ''}`;
  const head = sorted.slice(0, 3), rest = sorted.slice(3);
  head.forEach((x, i) => { h += routeCard(x, i + 1, false, best, fastest, S, amt); });
  if (list.length && (rest.length || na.length)) {
    h += `<details class="more"><summary>${rest.length ? `ほかのルートを見る（${rest.length}件）` : `使えないルートを見る（${na.length}件）`}</summary>`;
    rest.forEach((x, i) => { h += routeCard(x, i + 4, false, best, fastest, S, amt); });
    if (na.length) h += `<div class="na"><b>使えないルート</b><br>${na.map(esc).join('<br>')}</div>`;
    h += '</details>';
  }
  h += '</section>';
  out.innerHTML = h;
  out.querySelectorAll('[data-t]').forEach(b => b.onclick = () => b.closest('.rc').classList.toggle('open'));
  out.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { st.sort = b.dataset.s; calc(); });
}

// 乗換案内ふうのルートカード
const stopName = n => n.replace(/（[^）]*）/g, '').replace(/^(送る人|受け取る人)の/, '').replace('銀行口座', '銀行').replace(/^.*ウォレット$/, 'ウォレット').replace('ネットワーク', '') || n;
function routeCard(x, rank, open, best, fastest, S, amt) {
  const badges = [];
  if (x === best) badges.push('<span class="badge b-cheap">安</span>');
  if (x === fastest) badges.push('<span class="badge b-fast">早</span>');
  badges.push(KB[x.kind]);
  if (x.run.transferUnverified) badges.push('<span class="badge b-warn">送付可否未確認</span>');
  if (x.run.bookFallback) badges.push('<span class="badge b-warn">BTC板の参考試算</span>');
  if (x.unverified) badges.push('<span class="badge b-warn">最低額が未確認</span>');
  if (x.unk && x.unk.length) badges.push('<span class="badge b-warn">未確認の数字あり</span>');
  const stops = x.run.steps;
  const line = stops.map((s, i) => {
    const cls = s.person ? 'p' + s.person : s.place === 'net' ? 'net' : 'land';
    const seg = i < stops.length - 1 ? `<i class="seg ${stops[i + 1].place === 'net' || s.place === 'net' ? 'net' : 'land'}"></i>` : '';
    return `<span class="stop ${cls}"><b></b><em>${esc(s.person ? (s.person === 's' ? '送る人' : '受け取る人') : stopName(s.name))}</em></span>${seg}`;
  }).join('');
  return `<article class="rc ${open ? 'open' : ''} ${rank === 1 ? 'first' : ''} ${x.dead ? 'dead' : ''}">
    <button class="rc-h" data-t aria-expanded="${open}">
      <span class="rank">${rank}</span>
      <span class="rc-main">
        <span class="rc-name">${x.name}${badges.join('')}</span>
        ${x.via && x.via.length ? `<span class="rc-via">使う会社：${x.via.map(esc).join(' → ')}</span>` : ''}
        <span class="rc-kv"><span>${x.run.usedBtcBook ? '差引コスト' : '手数料'} <b class="cost">${fmtCost(x.costUSD)}</b></span><span>${human(x.min)}${x.tunk && x.tunk.length ? '<i class="q" title="時間の一部が未確認">?</i>' : ''}</span><span>両替 ${x.xfers}回</span></span>
      </span>
      <span class="rc-get"><small>相手に届く</small><b>${x.dead ? '<span class="warn">届かない</span>' : withLocal(x.outAsset, x.outAmt)}</b><small>価値の${x.dead ? 0 : x.keep.toFixed(2)}%</small></span>
    </button>
    <div class="tline">${line}</div>
    <div class="flow">${flowHTML(x, S, amt)}</div>
    <button class="rc-toggle" data-t><span class="o">経路の詳細を見る</span><span class="c">詳細を閉じる</span><span class="chev">▼</span></button>
  </article>`;
}

function flowHTML(x, S, amt) {
  let h = '';
  x.run.steps.forEach(s => {
    const fees = s.fees.map(f => {
      const cls = f.usd === 0 ? 'free' : f.kind === 'fx' ? 'fx' : '';
      return `<div class="fee ${cls}"><span>${esc(f.label)}</span><span class="fv">${f.usd === 0 ? '無料' : '−' + fmtCost(f.usd)}</span></div>`;
    }).join('');
    const trade = s.btcTrade;
    const book = trade ? `<div class="after">BTC板の平均約定価格：${fmt(trade.currency, trade.avg)} / BTC（${timeAgo(trade.updatedAt)}）<br>参考相場との差：${trade.valueChange < 0 ? '−' : '+'}${fmtCost(Math.abs(trade.valueChange))}</div>` : '';
    let body;
    if (s.person === 's') body = `<div class="after">手元から送り出す：<b>${withLocal(S, amt)}</b></div>`;
    else if (s.person === 'r') body = x.dead ? '<div class="after warn">手数料で途中で残高がなくなり、届きません</div>' : `<div class="handed">相手の手元に届く：<b>${withLocal(s.after.asset, s.after.amt)}</b></div>`;
    else body = book + (fees ? `<div class="fees">${fees}</div>` : '') + (s.after ? `<div class="after">ここを出る時点：<b>${withLocal(s.after.asset, s.after.amt)}</b></div>` : '');
    h += `<div class="step">
      <div class="dot ${s.person ? 'p' + s.person : s.place}">${s.person ? PERSON : s.icon}</div>
      <div class="sbody">
        <div><span class="sname">${esc(s.name)}</span><span class="splace">${placeLabel(s.place, s)}</span>${s.timeLabel ? `<span class="time">⏱ ${esc(s.timeLabel)}</span>` : ''}</div>
        ${body}
      </div>
    </div>`;
  });
  if (!x.dead && !x.run.usedBtcBook && x.costUSD > 0) {
    const share = Math.min(100, x.netCost / x.costUSD * 100);
    h += `<div class="note">コスト ${fmtCost(x.costUSD)} のうち、国をまたいで運ぶ部分（ブロックチェーン・ライトニング・中継銀行など）は <b>${fmtCost(x.netCost)}</b>（${share.toFixed(0)}%）。残りは両端の取引所・銀行での両替や入出金の費用です。</div>`;
  }
  h += `<div class="note">${x.note}</div>`;
  return h;
}

// ===== 前提パネル =====
function renderAssume() {
  const g = $('agrid');
  const link = (u, t = '出典') => u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${t}</a>` : '';
  const tag = ok => ok ? '<span class="ok">公式で確認</span>' : '<span class="ng">未確認</span>';
  let h = '<div class="agroup">編集できる前提（書き換えると再計算します）</div>';
  h += META.map(m => m.length === 1 ? `<div class="agroup sub">${m[0]}</div>`
    : item(m[0], m[1], P[m[0]], m[3], `${AUTO.has(m[0]) ? '<span class="ok">自動取得済み</span> ' : tag(m[6]) + ' '}${esc(m[4])} ${link(m[5])}`)).join('');
  h += '<div class="agroup">取引所（手数料は経路の詳細に表示）</div>';
  h += Object.values(EX).map(ex => `<div class="srow"><b>${esc(ex.full)}</b> ${link(ex.src, '手数料の出典')}${ex.unv && ex.unv.length ? `<div class="src"><span class="ng">未確認</span> ${ex.unv.map(esc).join('／')}</div>` : '<div class="src"><span class="ok">公式で確認</span></div>'}</div>`).join('');
  h += '<div class="agroup">銀行</div>';
  h += Object.entries(BANKS).map(([c, L]) => L.map(b => `<div class="srow"><b>${C[c].f} ${esc(b.name)}</b> ${link(b.src, '手数料の出典')}<div class="src">${b.out != null && b.canSend !== false ? `送金 ${typeof b.out === 'function' ? '5,000ドル以下 8,000ウォン／超 10,000ウォン（送金手数料＋電信料）' : fmt(fiat(c), b.out)}` : '送金は対象外'}・${b.in != null && b.canRecv !== false ? `受取 ${fmt(fiat(c), b.in)}` : '受取は対象外'}</div>${b.unv && b.unv.length ? `<div class="src"><span class="ng">未確認</span> ${b.unv.map(esc).join('／')}</div>` : ''}</div>`).join('')).join('');
  h += `<div class="agroup">時間の根拠</div>
    <div class="srow"><div class="src">
    ・ビットコインの1ブロックは約10分（${link('https://help.coinbase.com/en/coinbase/getting-started/crypto-education/glossary/block', 'Coinbaseヘルプ')}）。イーサリアム12秒・XRP約4秒・Solana約0.4秒・Tron約3秒・Base／Polygon約2秒は各チェーンの設計上の目安で、<span class="ng">未確認</span>です。<br>
    ・取引所が入金を反映するまでの承認回数：Coinbase BTC 2回・ETH 14回（${link('https://help.coinbase.com/en/coinbase/getting-started/crypto-education/glossary/confirmations', 'Coinbase')}）、Kraken BTC 3回（${link('https://support.kraken.com/articles/203325283-cryptocurrency-deposit-processing-times', 'Kraken')}）、bitbank BTC 2回・XRP 6回・ETH 24回（${link('https://bitbank.cc/guide/deposit', 'bitbank')}）。それ以外の取引所は<span class="ng">未確認</span>で、早見表では時間に「?」を付けています。<br>
    ・取引所の出庫処理にかかる時間は、ほとんどの取引所が公表していないため入れていません。<br>
    ・日本円の出金：SBI VCトレードは最大3営業日（公式）。PayPal日本の標準振替は3〜6営業日（${link('https://www.paypal.com/jp/cshelp/article/paypal%E3%82%A2%E3%82%AB%E3%82%A6%E3%83%B3%E3%83%88%E3%81%8B%E3%82%89%E8%B3%87%E9%87%91%E3%82%92%E5%BC%95%E3%81%8D%E5%87%BA%E3%81%99%E3%81%AB%E3%81%AF%E3%81%A9%E3%81%86%E3%81%99%E3%82%8C%E3%81%B0%E3%82%88%E3%81%84%E3%81%A7%E3%81%99%E3%81%8B-help394', 'PayPal')}）。銀行の海外送金・ACH・各取引所の入出金の日数は<span class="ng">未確認</span>の目安です。
    </div></div>`;
  h += `<div class="agroup">自動で取得している数字</div>
    <div class="srow"><div class="src">為替（ExchangeRate-API）、暗号資産・TRXの価格（CoinGecko）、BTCの手数料率（mempool.space）、イーサリアム・Base・Polygonのガス価格（公開ノード）、取引所の板の買値・売値（bitbank・Coinbase・Kraken・GMOコイン・bitFlyer・Coincheck・Upbit・Bithumbの公開API）、Boltzのスワップ手数料と最低額（Boltz API）。6時間ごとに更新します。Coinbase・bitbank・UpbitのBTCは12時間以内の板から平均約定価格を計算します。使える板がないときは参考試算になります。取得できなかったその他の項目は上の値を使います。</div></div>`;
  g.innerHTML = h;
  g.querySelectorAll('input').forEach(inp => inp.oninput = () => { P[inp.dataset.k] = +inp.value || 0; calc(); });
}
function item(k, label, val, unit, srcHtml) {
  return `<div class="aitem"><div>${esc(label)}${srcHtml ? `<div class="src">${srcHtml}</div>` : ''}</div><div style="display:flex;gap:4px;align-items:center"><input type="number" step="any" data-k="${esc(k)}" value="${+val}" aria-label="${esc(label)}"><span class="src">${esc(unit)}</span></div></div>`;
}

// ===== データの自動取得 =====
const timeAgo = iso => {
  if (!iso) return '';
  const m = (Date.now() - new Date(iso).getTime()) / 60000;
  return m < 2 ? 'たった今' : m < 60 ? Math.round(m) + '分前' : m < 1440 ? Math.round(m / 60) + '時間前' : Math.round(m / 1440) + '日前';
};
function renderStatus() {
  const parts = [];
  parts.push(src.fx ? `為替 ${timeAgo(src.fx.at)}（<a href="https://www.exchangerate-api.com" target="_blank" rel="noopener">Rates By Exchange Rate API</a>）` : '為替：仮の値');
  parts.push(src.prices ? `暗号資産の価格 ${timeAgo(src.prices.at)}（CoinGecko）` : '暗号資産の価格：仮の値');
  parts.push(src.btcFee ? `BTC手数料 ${timeAgo(src.btcFee.at)}（mempool.space）` : 'BTC手数料：仮の値');
  if (src.gas) parts.push(`ガス代 ${timeAgo(src.gas.at)}`);
  parts.push(`表示通貨：${aname(dispCur())}（ブラウザの言語設定から）`);
  $('dataStatus').innerHTML = (src.fx || src.prices ? '<span class="live">●</span> ' : '<span class="off">●</span> ') + parts.join(' ／ ');
}
function applyData(j) {
  if (!j) return;
  if (j.fx && j.fx.rates) {
    Object.keys(j.fx.rates).forEach(k => { const v = +j.fx.rates[k]; if (v > 0) rate.fx[k] = v; });
    src.fx = { at: j.fx.updatedAt };
  }
  if (j.prices) {
    ['BTC', 'ETH', 'SOL', 'XRP'].forEach(k => { const v = +j.prices[k]; if (v > 0) rate[k] = v; });
    src.prices = { at: j.prices.updatedAt };
  }
  if (j.btcBooks) BTC_BOOKS = j.btcBooks;
  if (j.spreads) { SPREAD_LIVE = j.spreads; src.spreads = { at: j.spreads.updatedAt }; }
  if (j.prices && +j.prices.TRX > 0) rate.TRX = +j.prices.TRX;
  if (j.boltz) {
    if (j.boltz.submarinePct >= 0) { P.boltzSub = +j.boltz.submarinePct; AUTO.add('boltzSub'); }
    if (j.boltz.reversePct >= 0) { P.boltzRev = +j.boltz.reversePct; AUTO.add('boltzRev'); }
    if (j.boltz.minSats > 0) { P.boltzMin = +j.boltz.minSats; AUTO.add('boltzMin'); }
  }
  if (j.btcFee && +j.btcFee.halfHourFee > 0) { P.satvb = +j.btcFee.halfHourFee; AUTO.add('satvb'); src.btcFee = { at: j.btcFee.updatedAt }; }
  if (j.gas) {
    [['ethTransferUsd', 'ethUsd'], ['baseErc20Usd', 'usdcUsd'], ['polygonErc20Usd', 'jpycUsd']].forEach(([a, b]) => {
      const v = +j.gas[a]; if (v > 0) { P[b] = v; AUTO.add(b); }
    });
    src.gas = { at: j.gas.updatedAt };
  }
}
async function getJSON(url, ms = 6000) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try { const r = await fetch(url, { signal: ctl.signal, cache: 'no-store' }); if (!r.ok) throw 0; return await r.json(); }
  finally { clearTimeout(t); }
}
async function loadData() {
  // 1) サーバーに置いた最新データ（GitHub Actionsが更新）
  try { applyData(await getJSON('data/latest.json')); } catch (e) { /* 無ければ仮の値のまま */ }
  refresh();
  // 2) 価格とBTC手数料はブラウザから直接、最新を取りにいく
  const now = new Date().toISOString();
  await Promise.allSettled([
    getJSON('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,solana,ripple&vs_currencies=usd').then(j => {
      applyData({ prices: { BTC: j.bitcoin && j.bitcoin.usd, ETH: j.ethereum && j.ethereum.usd, SOL: j.solana && j.solana.usd, XRP: j.ripple && j.ripple.usd, updatedAt: now } });
    }),
    getJSON('https://mempool.space/api/v1/fees/recommended').then(j => applyData({ btcFee: { halfHourFee: j.halfHourFee, updatedAt: now } })),
    src.fx ? null : getJSON('https://open.er-api.com/v6/latest/USD').then(j => {
      if (j.result === 'success') applyData({ fx: { rates: j.rates, updatedAt: new Date(j.time_last_update_unix * 1000).toISOString() } });
    }),
  ]);
  refresh();
}
function refresh() { renderControls(); renderAssume(); renderStatus(); calc(); }

// ===== イベント =====
// 初期値：OSの言語が日本語なら「日本→アメリカ・10万円」、それ以外は「アメリカ→日本・10ドル」
const OS_JA = /^ja\b/i.test((navigator.languages && navigator.languages[0]) || navigator.language || '');
Object.assign(st, OS_JA ? { from: 'JP', to: 'US', send: 'JPY', recv: 'USD' } : { from: 'US', to: 'JP', send: 'USD', recv: 'JPY' }, { unit: 'asset' });
fixUnit(); $('amount').value = OS_JA ? 100000 : 1000;
$('amount').oninput = calc;
$('r-fxA').oninput = e => { const v = +e.target.value; if (v > 0) { rate.fx[fiat(st.from)] = v; calc(); } };
$('r-fxB').oninput = e => { const v = +e.target.value; if (v > 0) { rate.fx[fiat(st.to)] = v; calc(); } };
['BTC', 'ETH', 'SOL', 'XRP'].forEach(a => $('r-' + a).oninput = e => { const v = +e.target.value; if (v > 0) { rate[a] = v; calc(); } });
$('pickFrom').onclick = () => countrySheet('from');
$('pickTo').onclick = () => countrySheet('to');
$('pickSend').onclick = () => assetSheet('send');
$('pickRecv').onclick = () => assetSheet('recv');
$('sheetBg').onclick = closeSheet; $('sheetX').onclick = closeSheet;
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
$('swapBtn').onclick = () => {
  [st.from, st.to] = [st.to, st.from];
  [st.send, st.recv] = [st.recv, st.send];
  st.bankA = st.bankB = '';
  setAmtUSD(1000, true);
  refresh();
};
$('rates').addEventListener('toggle', () => ['BTC', 'ETH', 'SOL', 'XRP'].forEach(a => $('r-' + a).value = +rate[a].toPrecision(6)));
['A', 'B'].forEach(k => { $('bank' + k).onchange = e => { st['bank' + k] = e.target.value; calc(); }; });
refresh();
loadData();
}

