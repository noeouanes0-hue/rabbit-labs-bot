// Un an de bougies 1 h et de financement pour ~110 perpétuels Binance, contrats retirés compris.
// Une ligne par heure : [ouverture ms, o, h, l, c, volume USDT, volume acheteur USDT]
import fs from 'node:fs'
const A = 'https://fapi.binance.com/fapi/v1/', attendre = ms => new Promise(r => setTimeout(r, ms))
async function lire(u) {
  for (let i = 0; i < 6; i++) {
    const r = await fetch(A + u, { signal: AbortSignal.timeout(20000) }).catch(() => null)
    if (r?.ok) { if (+r.headers.get('x-mbx-used-weight-1m') > 1900) await attendre(12000); return r.json() }
    if (r?.status === 418 || r?.status === 429) await attendre(1000 * (+r.headers.get('retry-after') || 30)); else await attendre(1500)
  }
  throw Error(u)
}
const fin = Math.floor(Date.now() / 36e5) * 36e5, debut = fin - 365 * 864e5
const infos = (await lire('exchangeInfo')).symbols.filter(s => s.quoteAsset === 'USDT' && /^[A-Z0-9]+USDT$/.test(s.symbol) && s.onboardDate < fin - 60 * 864e5 && !/^(USDC|XAU|XAG|PAXG|CL|BZ|COPPER|NATGAS|EUR|GBP)/.test(s.symbol))
// Tirage au hasard reproductible, plus les grands coins.
let g = 42; const alea = () => (g = (g * 1103515245 + 12345) % 2147483648) / 2147483648
const grands = ['BTC', 'ETH', 'SOL', 'XRP', 'DOGE', 'BNB', 'ADA', 'AVAX', 'LINK', 'SUI'].map(s => s + 'USDT')
const choix = [...new Set([...grands, ...infos.map(s => [alea(), s.symbol]).sort((a, b) => a[0] - b[0]).map(x => x[1])])].slice(0, 110)
let n = 0; const file = [...choix]
await Promise.all(Array.from({ length: 6 }, async () => {
  while (file.length) {
    const s = file.pop()
    try {
      const l = []
      for (let t = debut; t < fin;) { const k = await lire(`klines?symbol=${s}&interval=1h&limit=1000&startTime=${t}&endTime=${fin - 1}`); if (!k.length) break; l.push(...k); t = k.at(-1)[0] + 36e5 }
      const f = await lire(`fundingRate?symbol=${s}&limit=1000&startTime=${debut}`)
      if (l.length > 500) { fs.writeFileSync(`donnees/${s}.json`, JSON.stringify({ k: l.map(b => [b[0], +b[1], +b[2], +b[3], +b[4], +b[7], +b[10]]), f: f.map(x => [x.fundingTime, +x.fundingRate]) })); n++ }
    } catch (e) { console.log('échec', s, String(e.message).slice(0, 80)) }
  }
}))
fs.writeFileSync('donnees/_fini.json', JSON.stringify({ debut, fin, n, statuts: Object.fromEntries(infos.filter(s => choix.includes(s.symbol)).map(s => [s.symbol, s.status])) }))
console.log('fini', n)
