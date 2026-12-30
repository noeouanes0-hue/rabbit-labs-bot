// Cours publics, sans clé. Les symboles sont ramenés au jeton seul (BTC, ETH…).
const H = 3600000, EXCLUS = /^(USDE|USDC|FDUSD|XAU|XAG|PAXG|XAUT|CL|BZ|COPPER|NATGAS|EUR|GBP)/
const attendre = ms => new Promise(r => setTimeout(r, ms))
// Adresse partagée avec d'autres programmes : réessayer si la plateforme répond « trop de demandes ».
async function lire(u) {
  for (let i = 0; ; i++) {
    const r = await fetch(u, { signal: AbortSignal.timeout(15000) })
    if (r.ok) return r.json()
    await r.body?.cancel()
    if (i === 2 || ![429, 500, 502, 503].includes(r.status)) throw Error(new URL(u).host + ' ' + r.status)
    await attendre(700 * 2 ** i + Math.random() * 500)
  }
}
const O = 'https://www.okx.com/api/v5/'
const bybit = async u => { const r = await lire('https://api.bybit.com/v5/market/' + u); if (r.retCode !== 0) throw Error('Bybit ' + r.retCode); return r.result }
const okx = async u => { const r = await lire(O + u); if (r.code !== '0') throw Error('OKX ' + r.code); return r.data }
export const SOURCES = {
  Bybit: {
    async permis() {
      const l = []; let suite = ''
      do { const r = await bybit(`instruments-info?category=linear&limit=1000&cursor=${encodeURIComponent(suite)}`); l.push(...r.list); suite = r.nextPageCursor } while (suite)
      return l.filter(x => x.status === 'Trading' && x.quoteCoin === 'USDT' && x.contractType === 'LinearPerpetual' && x.symbol.endsWith('USDT') && !/stock|commodit|forex|index|metal|etf/i.test(x.symbolType ?? '')).map(x => x.symbol.slice(0, -4))
    },
    cours: async () => (await bybit('tickers?category=linear')).list.filter(t => t.symbol.endsWith('USDT')).map(t => ({ s: t.symbol.slice(0, -4), p: +t.lastPrice, v: +t.turnover24h })),
    // n relevés horaires des positions ouvertes du BTC, le dernier à l'instant fin inclus.
    async paris(n, fin) {
      const p = []; for (let f = fin; n > 0; f -= 200 * H, n -= 200) p.push(bybit(`open-interest?category=linear&symbol=BTCUSDT&intervalTime=1h&limit=200&startTime=${f - (Math.min(200, n) - 1) * H}&endTime=${f}`))
      return (await Promise.all(p)).reverse().flatMap(r => r.list.map(x => [+x.timestamp, +x.openInterest]).reverse())
    },
    // n clôtures horaires finissant à fin.
    async clotures(s, n, fin) {
      const l = []
      while (l.length < n) { const k = (await bybit(`kline?category=linear&symbol=${s}USDT&interval=60&limit=${Math.min(1000, n - l.length)}&end=${(l.at(-1)?.[0] ?? fin) - 1}`)).list; if (!k.length) break; l.push(...k.map(b => [+b[0], +b[4]])) }
      return l.reverse()
    },
    finance: async (s, t) => (await bybit(`funding/history?category=linear&symbol=${s}USDT&limit=200&startTime=${t + 1}&endTime=${Date.now()}`)).list.map(x => ({ t: +x.fundingRateTimestamp, taux: +x.fundingRate })).reverse()
  },
  OKX: {
    permis: async () => (await okx('public/instruments?instType=SWAP')).filter(x => x.state === 'live' && x.instId.endsWith('-USDT-SWAP') && (x.instCategory ?? '1') === '1').map(x => x.instId.slice(0, -10)),
    cours: async () => (await okx('market/tickers?instType=SWAP')).filter(t => t.instId.endsWith('-USDT-SWAP')).map(t => ({ s: t.instId.slice(0, -10), p: +t.last, v: t.volCcy24h * t.last })),
    async clotures(s, n, fin) {
      const l = []
      while (l.length < n) { const k = await okx(`market/history-candles?instId=${s}-USDT-SWAP&bar=1H&limit=${Math.min(300, n - l.length)}&after=${l.at(-1)?.[0] ?? fin}`); if (!k.length) break; l.push(...k.map(b => [+b[0], +b[4]])) }
      return l.reverse()
    },
    finance: async (s, t) => (await okx(`public/funding-rate-history?instId=${s}-USDT-SWAP&limit=100&before=${t}`)).map(x => ({ t: +x.fundingTime, taux: +(x.realizedRate || x.fundingRate) })).reverse()
  }
}
// Seules cryptos autorisées : celles des tests (etude/annees). Les autres plus échangées du moment sont souvent en pleine explosion.
export const TESTEES = new Set('1000FLOKI ADA AEVO ALPHA ANIME ANKR AR AT ATA ATH AVAX AVNT BADGER BAKE BAN BB BEAMX BEL BID BLUAI BNB BOME BSV BTC BTR CAKE CATI CELO CELR CFG CHESS CYBER DAM DEEP DEXE DOGE DUSK EDEN EDU ENJ EPIC ETH F FTM FTT GENIUS GHST GRASS GRIFFAIN GUA H HEMI HFT HIFI HMSTR HOOK ICX ID IDOL IMX JASMY KAIA KAS KDA KERNEL LAB LINK LISTA LQTY LYN MANTA MILK MITO OM ONDO ONE ONG ONT ORBS ORDI PLUME PNUT POPCAT PORTAL PUMP PUMPFUN PYTH RAVE REEF REZ SIGN SNX SOL SOPH STEEM STG STX SUI SUPER SWARMS SYS THETA TRUMP UNFI UNI VIC WIF XLM XNY XRP YALA ZAMA ZEREBRO ZKJ ZRX'.split(' '))
export const crypto = s => TESTEES.has(s) && /^[A-Z0-9]+$/.test(s) && !EXCLUS.test(s)
