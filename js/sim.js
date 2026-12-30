const noms = `
Lyra Moka Nox Vio Atlas Pixel Sora Kiwi
Lune Tao Iris Paco Zélie Rio Milo Aube
Pim Lou Néo Kira Jade Oslo Écho Jazz
Mochi Loki Nova Floc Ugo Yuki Plume Zig
Bulle Tom Sol Miel Uma Onyx Oli Zoé
Basil Fée Kim Luna Max Noé Rose Tofu
Nina Bao Léo Pop Azur Mia Félix Suki
Yuzu Coco Roux Prune Lila Sam Cleo Oka
Opale Pio Loup Bibi Flore Gus Esté Rex
`.trim().split(/\s+/)

// Capital fictif de tout le labo, en euros, partagé entre les 72 lapins.
export const CAPITAL = 1000
// Unité de compte interne : le centième de centime, car chaque lapin gère environ 14 €.
export const UNITE = 10000
// Effet de levier fictif : il accélère les gains comme les pertes.
export const LEVIER = 10

const strategies = ['Cassure', 'Repli', 'Tendance', 'Momentum', 'Scalping', 'Force relative']

function generateur(graine) {
  let etat = graine >>> 0
  return () => {
    etat = (etat + 0x6d2b79f5) >>> 0
    let x = Math.imul(etat ^ (etat >>> 15), etat | 1)
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

// Marché de démonstration : les cours suivent des tendances durables, volontairement
// favorables aux stratégies des lapins. Ce n'est pas un reflet du marché réel.
function marcheDemo(hasard) {
  const etats = new Map()
  function tendance(e) {
    e.sens = e.sens ? -e.sens : hasard() < 0.5 ? -1 : 1
    // Rappel vers le cours d'origine : les prix restent plausibles après plusieurs jours.
    const ecart = Math.log(e.cours / e.origine)
    if (Math.abs(ecart) > 0.25) e.sens = -Math.sign(ecart)
    e.reste = 60 * (35 + hasard() * 55)
    e.force = 0.7 + hasard() * 0.6
  }
  function coter(a, secondes) {
    const e = etats.get(a)
    if ((e.reste -= secondes) <= 0) tendance(e)
    const choc = 2 * (hasard() + hasard() + hasard() - 1.5)
    const minutes = secondes / 60
    e.cours *= Math.exp(e.sigma * (0.55 * e.sens * e.force * minutes + Math.sqrt(minutes) * choc))
    actualiser(a, Math.round(e.cours * e.echelle) / e.echelle)
    a.hist.at(-1).v += Math.ceil(secondes * (1 + Math.abs(choc) * 10))
  }
  function creer(id, nom, salle, prix, decimales, sigma) {
    const a = { id, symbole: id, nom, salle, prix, ouverture: prix, varPct: 0, decimales, hist: [] }
    const e = { cours: prix, origine: prix, sigma, echelle: 10 ** decimales }
    tendance(e)
    etats.set(a, e)
    for (let i = 0; i < 120; i++) {
      ouvrir(a)
      for (let j = 0; j < 6; j++) coter(a, 10)
    }
    return a
  }
  const actifs = [
    creer('BTC', 'Bitcoin', 'H12', 48400, 2, 0.0011),
    creer('SOL', 'Solana', 'H12', 58.8, 3, 0.0016),
    creer('ETH', 'Ethereum', 'H12', 1900, 2, 0.0014),
    creer('DOGE', 'Dogecoin', 'H24', 0.11, 5, 0.0019),
    creer('WIF', 'Dogwifhat', 'H24', 0.109, 5, 0.0024),
    creer('PEPE', 'Pepe', 'H24', 0.0000041, 10, 0.0022),
    creer('HYPE', 'Hyperliquid', 'H72', 32, 3, 0.002),
    creer('SUI', 'Sui', 'H72', 1.2, 4, 0.0019),
    creer('XRP', 'XRP', 'H72', 1.3, 4, 0.0015)
  ]
  return { actifs, coter }
}

export function ouvrir(a) {
  const p = a.prix
  if (a.hist.length === 120) a.hist.shift()
  a.hist.push({ o: p, h: p, l: p, c: p, v: 0 })
}

export function actualiser(a, prix) {
  a.prix = prix
  a.varPct = (prix / a.ouverture - 1) * 100
  const b = a.hist.at(-1)
  b.c = prix
  b.h = Math.max(b.h, prix)
  b.l = Math.min(b.l, prix)
}

// Le signe indique le sens du signal. Les fenêtres de référence excluent le cours courant.
function signal(strategie, actif, voisin) {
  const { hist, prix } = actif
  function comparer(ecart, seuil, hausse, baisse, neutre) {
    if (ecart > seuil) return [1, hausse]
    if (ecart < -seuil) return [-1, baisse]
    return [0, neutre]
  }
  function moyenne(n) {
    let somme = 0
    for (let i = 2; i <= n + 1; i++) somme += hist.at(-i).c
    return somme / n
  }
  let amplitude = 0
  let haut = -Infinity
  let bas = Infinity
  for (let i = 2; i <= 16; i++) {
    const { h, l } = hist.at(-i)
    haut = Math.max(haut, h)
    bas = Math.min(bas, l)
    amplitude += (h - l) / 15
  }
  switch (strategie) {
    case 'Cassure':
      if (prix > haut) return [1, 'Au-dessus du plus haut des 15 dernières minutes']
      if (prix < bas) return [-1, 'Sous le plus bas des 15 dernières minutes']
      return [0, 'Dans la fourchette des 15 dernières minutes']
    case 'Repli': {
      const court = moyenne(5)
      const fond = court - moyenne(30)
      if (fond > amplitude * 0.8 && prix < court) return [1, 'Repli dans une tendance haussière']
      if (fond < -amplitude * 0.8 && prix > court) return [-1, 'Rebond dans une tendance baissière']
      return [0, 'Pas de repli exploitable']
    }
    case 'Tendance':
      return comparer(moyenne(5) - moyenne(30), amplitude,
        'Moyenne 5 min supérieure à celle sur 30 min', 'Moyenne 5 min inférieure à celle sur 30 min',
        'Moyennes sur 5 et 30 min proches')
    case 'Momentum':
      return comparer(prix - hist.at(-6).c, amplitude,
        'Hausse marquée sur 5 min', 'Baisse marquée sur 5 min', 'Faible variation sur 5 min')
    case 'Scalping': {
      // Une impulsion n'est suivie que si elle va dans le sens du fond.
      const fond = Math.sign(moyenne(5) - moyenne(20))
      const impulsion = prix - hist.at(-2).c
      if (fond > 0 && impulsion > amplitude * 0.4) return [1, 'Impulsion haussière dans le sens du fond']
      if (fond < 0 && impulsion < -amplitude * 0.4) return [-1, 'Impulsion baissière dans le sens du fond']
      return [0, 'Pas d’impulsion nette sur 1 min']
    }
    case 'Force relative': {
      const propre = prix / hist.at(-21).c - 1
      const ecart = propre - (voisin.prix / voisin.hist.at(-21).c - 1)
      const seuil = amplitude * 1.5 / prix
      if (ecart > seuil && propre > 0) return [1, `Plus fort que ${voisin.nom} sur 20 min`]
      if (ecart < -seuil && propre < 0) return [-1, `Plus faible que ${voisin.nom} sur 20 min`]
      return [0, `Performance proche de ${voisin.nom} sur 20 min`]
    }
  }
}

// marche : { actifs, coter(actif, secondes), direct, nom, salles } ; en direct, chaque actif porte sens (-1, 0, 1), levier, raison,
// revision (change à chaque décision du moteur) et « sortie » quand il quitte la sélection ; absent = marché de démonstration.
// frais : part de l'exposition prélevée à l'entrée et à la sortie.
export function creerSim({ graine = 7, debut = Date.now(), marche, frais = 0, compte: sauvegarde, arret = false, miroir = false } = {}) {
  const villes = [
    { id: 'PAR', nom: 'Paris', lat: 48.86, lon: 2.35, tz: 'Europe/Paris', couleur: '#ff6a4d', quartier: 'La Défense' },
    { id: 'NYC', nom: 'New York', lat: 40.71, lon: -74.01, tz: 'America/New_York', couleur: '#ffb52e', quartier: 'Lower Manhattan' },
    { id: 'HKG', nom: 'Hong Kong', lat: 22.28, lon: 114.16, tz: 'Asia/Hong_Kong', couleur: '#9b7bff', quartier: 'Central' }
  ]
  const salles = [
    { id: 'H12', nom: 'Sprint 12 h', couleur: '#ff5a4a' },
    { id: 'H24', nom: 'Journée 24 h', couleur: '#3fe0d8' },
    { id: 'H72', nom: 'Fond 72 h', couleur: '#ffc02e' }
  ]
  const hasard = generateur(graine)
  const { actifs, coter, direct = false, nom: moteur, salles: nomsSalles } = marche ?? marcheDemo(hasard)
  salles.forEach((s, i) => { if (nomsSalles) s.nom = nomsSalles[i] })
  const agents = []
  const comptes = []
  const ecouteurs = new Set()
  const deux = n => String(n).padStart(2, '0')
  const horloges = villes.map(({ id, tz }) => ({
    id, format: new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', hourCycle: 'h23' })
  }))
  const heures = new Map()
  let heureUTC
  let temps = debut
  let cumul = 0
  let seconde = 0

  for (const [rang, ville] of villes.entries()) {
    for (const salle of salles) {
      const instruments = actifs.filter(a => a.salle === salle.id)
      for (let num = 1; num <= 8; num++) {
        const i = agents.length
        // Parts égales, dont la somme vaut exactement CAPITAL.
        const part = Math.floor((CAPITAL * UNITE + i) / 72) / UNITE
        const actif = instruments[(num + 3 * rang) % instruments.length]
        const agent = {
          id: `${ville.id}-${salle.id}-${deux(num)}`, ville: ville.id, salle: salle.id,
          num, nom: noms[i], strategie: direct ? moteur : strategies[(i + 4 + Math.floor(i / 8)) % 6], actif: actif.id,
          capital0: part, capital: part, pnl: 0,
          latent: 0, drawdown: 0, enSeance: false, position: null, decision: null, decisions: []
        }
        agents.push(agent)
        comptes.push({ agent, actif, voisin: instruments[(num + 3 * rang + 1) % instruments.length],
          realise: 0, sommet: part, palier: 0 })
      }
    }
  }

  // Tous les montants internes sont en UNITE.
  for (const c of comptes) {
    const s = sauvegarde?.[c.agent.id]
    if (!s) continue
    c.realise = s.realise
    c.sommet = s.sommet
    c.entree = s.entree
    c.revision = s.revision
    c.finance = s.finance
    // Une position n'est reprise que si le même jeton est encore suivi.
    if (s.position && s.symbole === c.actif.symbole) c.agent.position = s.position
    else c.realise += s.latent
    valoriser(c)
    c.palier = c.agent.pnl
  }

  function valoriser(compte) {
    const { agent, actif, realise } = compte
    const p = agent.position
    const latent = p ? Math.round((p.sens === 'acheteuse' ? 1 : -1) *
      p.expo * UNITE * (actif.prix / p.entree - 1)) + 0 : 0
    const lab = realise + latent
    agent.latent = latent / UNITE
    agent.pnl = lab / UNITE
    agent.capital = (Math.round(agent.capital0 * UNITE) + lab) / UNITE
    compte.sommet = Math.max(compte.sommet, agent.capital)
    agent.drawdown = 100 * (compte.sommet - agent.capital) / compte.sommet
  }

  function annoncer(type, agent, detail) {
    for (const e of ecouteurs) if (e.type === type || e.type === 'mouvement') e.cb(agent, detail)
  }

  // En direct, un seul moteur décide pour tous : les lapins gèrent un pot commun, 1/72 chacun.
  const pot = () => agents.reduce((t, a) => t + a.capital, 0)
  function deciderDirect(compte) {
    const { agent, actif } = compte, p = agent.position
    if (pot() < CAPITAL * 0.05) return [p ? 'Clôturer' : 'Attendre', 'Pot commun épuisé']
    if (p) {
      if (!actif.sens) return ['Clôturer', actif.raison]
      if (actif.sortie || p.sens !== (actif.sens > 0 ? 'acheteuse' : 'vendeuse')) return ['Clôturer', 'Le jeton a quitté la sélection']
      return ['Conserver', actif.raison]
    }
    if (actif.sortie) return ['Attendre', 'Prochain jeton en cours de sélection']
    if (!actif.sens) return ['Attendre', actif.raison]
    return [actif.sens > 0 ? 'Acheter' : 'Vendre', actif.raison]
  }

  const partDuPot = actif => Math.round(pot() / agents.length * actif.levier * UNITE) / UNITE

  // Ramène la position à la taille voulue : le gain latent est encaissé, les frais portent sur l'écart.
  function ajuster(compte) {
    const { agent, actif } = compte, p = agent.position
    const actuelle = p.expo * actif.prix / p.entree, voulue = partDuPot(actif)
    compte.realise += Math.round(agent.latent * UNITE) - Math.round(Math.abs(voulue - actuelle) * UNITE * frais)
    agent.position = { sens: p.sens, entree: actif.prix, expo: voulue }
    valoriser(compte)
  }

  function fermer(compte) {
    const { agent } = compte
    const cout = Math.round(agent.position.expo * UNITE * frais)
    const gain = (Math.round(agent.latent * UNITE) - cout) / UNITE
    compte.realise += Math.round(gain * UNITE)
    agent.position = null
    valoriser(compte)
    return gain
  }

  function entrer(compte, sens, expo) {
    const { agent, actif } = compte
    agent.position = { sens: sens > 0 ? 'acheteuse' : 'vendeuse', entree: actif.prix, expo }
    compte.realise -= Math.round(agent.position.expo * UNITE * frais)
    compte.entree = compte.finance = temps
    compte.revision = actif.revision
    valoriser(compte)
  }

  function noter(agent, action, raison, prix, gain) {
    const decision = { t: temps, action, raison, prix, gain }
    agent.decision = decision
    if (agent.decisions.length === 12) agent.decisions.shift()
    agent.decisions.push(decision)
    annoncer('decision', agent, decision)
  }

  function decider(compte) {
    if (miroir) {
      compte.transition = false
      return noter(compte.agent, compte.agent.position ? 'Conserver' : 'Attendre', compte.raison ?? '', compte.actif.prix, null)
    }
    if (direct) {
      compte.transition = false
      const [action, raison] = deciderDirect(compte)
      let gain = null
      if (action === 'Clôturer') gain = fermer(compte)
      else if (action === 'Acheter' || action === 'Vendre') entrer(compte, compte.actif.sens, partDuPot(compte.actif))
      else if (action === 'Conserver' && compte.revision !== compte.actif.revision) {
        ajuster(compte)
        compte.revision = compte.actif.revision
      }
      return noter(compte.agent, action, raison, compte.actif.prix, gain)
    }
    compte.transition = false
    const { agent, actif, voisin } = compte
    let [sens, raison] = agent.enSeance ? signal(agent.strategie, actif, voisin) : [0, 'Hors séance']
    const p = agent.position
    let action = 'Attendre'
    let gain = null
    if (p) {
      const inverse = sens === (p.sens === 'acheteuse' ? -1 : 1)
      const limite = agent.latent <= -p.expo * 0.012 || agent.latent >= p.expo * 0.03
      if (!agent.enSeance || inverse || limite || temps - compte.entree >= 45 * 60000) {
        action = 'Clôturer'
        if (!agent.enSeance) raison = 'Fin de séance'
        else if (limite) raison = agent.latent > 0 ? 'Objectif de gain atteint' : 'Seuil de perte atteint'
        else if (!inverse) raison = 'Durée maximale de 45 min atteinte'
        gain = fermer(compte)
      } else action = 'Conserver'
    } else if (agent.enSeance && agent.capital < agent.capital0 * 0.05) raison = 'Capital épuisé'
    else if (sens) {
      action = sens > 0 ? 'Acheter' : 'Vendre'
      entrer(compte, sens, Math.round(Math.min(agent.capital, agent.capital0) * (0.25 + agent.num * 0.05) * LEVIER * UNITE) / UNITE)
    }
    noter(agent, action, raison, actif.prix, gain)
  }

  function seances() {
    const h = Math.floor(temps / 3600000)
    if (h === heureUTC) return
    heureUTC = h
    // Les deux places les plus proches de 14 h locales restent ouvertes.
    for (const { id, format } of horloges) heures.set(id, Number(format.format(temps)))
    const distance = id => Math.abs((heures.get(id) + 22) % 24 - 12)
    const repos = villes.reduce((a, b) => distance(a.id) >= distance(b.id) ? a : b)
    for (const c of comptes) {
      const enSeance = c.agent.ville !== repos.id
      c.transition = c.agent.enSeance !== enSeance
      c.agent.enSeance = enSeance
    }
  }

  seances()
  // arret : reprendre un compte en pause sans rouvrir de position.
  if (!arret) for (const c of comptes) decider(c)

  function avancer(dt) {
    if (sim.pause || !Number.isFinite(dt) || dt <= 0) return
    let delta = dt * sim.vitesse * 1000
    if (direct) {
      // Le marché réel impose son horloge. Après une veille, sauter directement au présent.
      const retard = Date.now() - debut - cumul
      if (retard > 90000) {
        cumul += retard
        seconde = Math.floor(cumul / 1000)
        temps = debut + Math.floor(cumul)
        seances()
        return
      }
      delta = retard
    }
    if (!Number.isFinite(delta) || delta <= 0) return
    cumul += delta
    const cible = debut + Math.floor(cumul + 1e-6)
    // À 1200× et 60 images/s, seulement 20 cotations par actif et par image.
    // Traiter aussi l'heure ronde si elle tombe entre deux cotations.
    while (true) {
      const cotation = debut + (seconde + 1) * 1000
      const prochaineHeure = (heureUTC + 1) * 3600000
      const prochain = Math.min(cotation, prochaineHeure)
      if (prochain > cible) break
      temps = prochain
      if (temps === prochaineHeure) seances()
      if (temps === cotation) {
        seconde++
        for (const a of actifs) {
          if (seconde % 60 === 0) ouvrir(a)
          coter(a, 1)
        }
        for (const c of comptes) {
          if (!c.agent.position) continue
          valoriser(c)
          // Un palier de 0,4 % du capital franchi fait réagir le lapin, sans créer de décision.
          const ecart = c.agent.pnl - c.palier
          if (Math.abs(ecart) >= c.agent.capital0 * 0.004) {
            c.palier = c.agent.pnl
            annoncer('palier', c.agent, { t: temps, action: 'Clôturer', gain: ecart, prix: c.actif.prix })
          }
        }
      }
      // Échelonner les décisions des huit lapins de chaque salle sur la minute.
      for (const c of comptes) {
        const a = c.agent
        if (c.transition || (temps === cotation && (direct || a.enSeance) && seconde % 60 === (a.num - 1) * 7)) {
          decider(c)
        }
      }
    }
    temps = cible
  }

  const somme = liste => liste.reduce((s, a) => s + Math.round(a.pnl * UNITE), 0) / UNITE
  const agentsDe = (ville, salle) => agents.filter(a => a.ville === ville && (!salle || a.salle === salle))
  const sim = {
    villes, salles, actifs, agents, direct, frais, vitesse: 1, pause: arret, avancer, agentsDe,
    // Un jeton n'est remplaçable que si aucun lapin n'y a de position ouverte.
    libre: a => !comptes.some(c => c.actif === a && c.agent.position),
    // Financement réel des perpétuels. versements : [{ t, taux, prix }] publiés pour cet actif.
    financeDepuis: a => Math.min(...comptes.filter(c => c.actif === a && c.agent.position).map(c => c.finance)),
    financer(a, versements) {
      for (const c of comptes) {
        if (c.actif !== a || !c.agent.position) continue
        const p = c.agent.position
        for (const { t, taux, prix } of versements) {
          if (t <= c.finance) continue
          c.realise -= Math.round((p.sens === 'acheteuse' ? 1 : -1) * p.expo * prix / p.entree * taux * UNITE)
          c.finance = t
        }
        valoriser(c)
      }
    },
    // Miroir : répartit entre les lapins le solde et les positions d'un compte tenu ailleurs.
    // jetons : [{ s, sens, expo, gain, prix }] au cours du relevé ; la somme des lapins vaut exactement pot à ce cours.
    refleter({ pot, jetons, raison }) {
      const parts = {}, l = new Map(jetons.map(j => [j.s, j]))
      for (const c of comptes) parts[c.actif.symbole] = (parts[c.actif.symbole] ?? 0) + 1
      const places = jetons.filter(j => parts[j.s]), commun = (pot - CAPITAL - places.reduce((t, j) => t + j.gain, 0)) / comptes.length
      for (const c of comptes) {
        const j = l.get(c.actif.symbole), avant = c.agent.position, n = parts[c.actif.symbole], change = (avant?.sens ?? null) !== (j ? (j.sens > 0 ? 'acheteuse' : 'vendeuse') : null)
        const gain = c.agent.latent
        c.raison = raison
        c.realise = Math.round(commun * UNITE)
        if (j) { const valeur = j.expo / n, expo = valeur - j.sens * j.gain / n; c.agent.position = { sens: j.sens > 0 ? 'acheteuse' : 'vendeuse', expo, entree: j.prix * expo / valeur } } else c.agent.position = null
        c.entree ??= temps
        valoriser(c)
        if (change) { c.entree = temps; c.palier = c.agent.pnl; noter(c.agent, j ? (j.sens > 0 ? 'Acheter' : 'Vendre') : 'Clôturer', raison, c.actif.prix, avant ? gain : null) }
      }
    },
    // Ferme toutes les positions au dernier cours connu ; rend leur nombre.
    fermerTout(raison) {
      const ouvertes = comptes.filter(c => c.agent.position)
      for (const c of ouvertes) noter(c.agent, 'Clôturer', raison, c.actif.prix, fermer(c))
      return ouvertes.length
    },
    exporter: () => Object.fromEntries(comptes.map(c => [c.agent.id, {
      realise: c.realise, sommet: c.sommet, entree: c.entree, revision: c.revision, finance: c.finance, case: c.actif.id, symbole: c.actif.symbole,
      latent: Math.round(c.agent.latent * UNITE), position: direct ? c.agent.position : null
    }])),
    get temps() { return temps },
    get eveilles() { return agents.filter(a => a.enSeance).length },
    get pnlTotal() { return somme(agents) },
    pnlVille: ville => somme(agentsDe(ville)),
    pnlSalle: (ville, salle) => somme(agentsDe(ville, salle)),
    agent: id => agents.find(a => a.id === id),
    actif: id => actifs.find(a => a.id === id),
    meilleurs: (n = agents.length) => [...agents].sort((a, b) => b.pnl - a.pnl).slice(0, n),
    heure: id => `${deux(heures.get(id))}:${deux(Math.floor(temps / 60000) % 60)}`,
    on(type, cb) {
      // « mouvement » regroupe décisions et paliers de gain, pour les animations.
      const e = { type, cb }
      ecouteurs.add(e)
      return () => ecouteurs.delete(e)
    }
  }
  return sim
}
