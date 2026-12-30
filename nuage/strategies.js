// Portefeuilles fictifs, de la plus ancienne clôture à la dernière.
export const N_STRAT = 721
const moyenne = a => a.reduce((s, x) => s + x, 0) / a.length
function decision(poids, raison) {
  let somme = 0, levier = 0
  for (const p of Object.values(poids)) { somme += p; levier += Math.abs(p) }
  return { sens: Math.abs(somme) < 1e-9 ? 0 : Math.sign(somme), levier, poids, raison }
}

function etat(a) {
  let sens = 0
  for (let i = 72; i < a.length; i++) {
    const avant = a.slice(i - 72, i)
    if (a[i] > Math.max(...avant)) sens = 1
    else if (a[i] < Math.min(...avant)) sens = -1
  }
  return sens
}

function retour(a) {
  const r = a.slice(1).map((x, i) => Math.log(x / a[i])), m = moyenne(r)
  const ecart = Math.sqrt(moyenne(r.map(x => (x - m) ** 2)))
  if (!ecart || r.every(x => x === r[0])) return 0
  const z = Math.log(a.at(-1) / a.at(-25)) / (ecart * Math.sqrt(24))
  return z < -1.5 ? 1 : z > 1.5 ? -1 : 0
}

export function strategies(clo, instant, base) {
  const symboles = Object.keys(clo).sort(), cours = {}
  if (symboles.length !== 8) throw Error('Il faut les clôtures de 8 cryptos')
  for (const s of symboles) {
    const a = clo[s]
    if (!Array.isArray(a) || a.length < N_STRAT) throw Error(s + ' : il faut 721 clôtures horaires')
    for (const x of a) if (!Number.isFinite(x) || x <= 0) throw Error(s + ' : clôture invalide, nombre fini et positif attendu')
    cours[s] = a.slice(-N_STRAT)
  }

  // Le tri stable garde l'ordre alphabétique à hausse égale.
  const fin = N_STRAT - 1 - new Date(instant).getUTCHours()
  function classement(h) {
    const hausse = s => cours[s][fin] / cours[s][fin - h]
    return symboles.slice().sort((a, b) => hausse(b) - hausse(a))
  }
  const mois = classement(672), semaine = classement(168), forces = {}, neutre = {}
  if (base.sens > 0) for (const s of mois.slice(0, 2)) forces[s] = 1
  if (base.sens < 0) for (const s of mois.slice(-4)) forces[s] = -.5
  for (const s of semaine.slice(0, 3)) neutre[s] = 1 / 3
  for (const s of semaine.slice(-3)) neutre[s] = -1 / 3

  const chacun = {}, cassure = {}, rebond = {}
  for (const s of symboles) {
    const a = cours[s]
    // Centrer les cours évite les écarts d'arrondi sur une série constante.
    const ecarts = a.map(x => x - a[0])
    const tendance = Math.sign(moyenne(ecarts.slice(-24)) - moyenne(ecarts))
    const direction = etat(a), inverse = retour(a)
    if (tendance) chacun[s] = tendance * .25
    if (direction) cassure[s] = direction * .25
    if (inverse) rebond[s] = inverse * .25
  }
  return {
    forces: decision(forces, base.sens > 0 ? 'Achat des deux plus fortes sur 28 jours' : base.sens < 0 ? 'Vente des quatre plus faibles sur 28 jours' : 'Marché sans direction'),
    neutre: decision(neutre, 'Achat des trois plus fortes et vente des trois plus faibles sur 7 jours'),
    chacun: decision(chacun, 'La moyenne des 24 dernières clôtures est comparée à celle des 721 dernières'),
    cassure: decision(cassure, 'La dernière sortie de la fourchette des 72 heures donne le sens'),
    rebond: decision(rebond, 'Pari sur un retour après un mouvement inhabituel en 24 heures')
  }
}
