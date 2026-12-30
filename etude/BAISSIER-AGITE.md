# Agité sur perpétuels Binance, simulation horaire

**Pour quelques heures par jour, l’avantage reste incertain.** Aucun des deux finalistes n’a de moyenne nette positive sur les séances de quatre heures dans chacune des trois années. Moins de la moitié des séances actives sont gagnantes. Les performances annuelles supposent un robot qui tourne aussi quand l’application est fermée.

Je retiens **robots[0], A6**, pour la vitesse. Il clôture 81 à 85 % de ses positions en 24 h au plus, contre 48 à 61 % pour Garde 8 h. Il double environ le notionnel échangé. Le prix de cette vitesse est visible en 2024 à ×2 avec +51,41 % contre +118,78 % pour Garde. En 2025 et 2026 il fait mieux en continu. **robots[1], A18**, est le compromis pour le fonctionnement continu. Il réduit le creux maximal face à Garde chaque année aux deux leviers.

## Règles figées

Chaque heure, comparer la moyenne des 24 dernières clôtures BTC à la clôture 720 h avant la dernière. Vendre si cette moyenne est strictement inférieure et si la racine de la somme des carrés des 72 rendements BTC horaires simples divisée par trois reste ≤ 2,5 % par jour. Le lissage peut autoriser des ventes après un retour du cours instantané au-dessus du niveau de référence. Garde compare directement la dernière clôture à ce niveau toutes les 8 h.

Classer les volumes cumulés sur **6 h ou 18 h** selon le finaliste, BTC inclus, avec volume positif maintenant et au début de la période, comme chez Garde. Vendre les 12 premiers à poids égaux, places manquantes en espèces. Garde vend les 20 premiers sur 24 h. Les trois paramètres exposés sont la taille du panier, la fenêtre de volume et le lissage. Les deux finalistes conservent le même filtre de volatilité et le même horizon de 30 jours. Aucun état de position, aucun achat directionnel. La sortie se fait à la perte du rang ou du signal, avec réentrée possible dès l’heure suivante. Ni gain ni délai de sortie garantis.

## Rejeu continu

Lancer `node etude/baissier-agite.mjs` depuis la racine, environ 11,4 s sous Node 26.13.0. Données locales de charger, 45 jours de chauffe par dossier, 12 décalages de 0 à 22 h par pas de 2 via decaler. jouerLevier à ×2 puis ×3, ouverture suivante, financement historique et 0,06 % par unité échangée, maintien 0,5 %. Aucun supplément de glissement. Aucune liquidation observée, voisins compris.

Chaque cellule donne en % le **rendement médian / minimum / creux maximal**. Médiane haute, 7e rendement trié. Le creux mesure la plus forte baisse du capital depuis un sommet sur les 12 parcours. Les décalages ne fournissent que quatre phases à Garde et une seule aux robots horaires. Pour ces derniers, seuls les bords de la période peuvent changer le résultat. Les 12 valeurs identiques à la précision affichée ne constituent donc pas 12 confirmations indépendantes.

| Année | Levier | Garde 8 h | A6 | A18 |
|---|---|---|---|---|
| 2024 | ×2 | 118,78 / 79,04 / 36,94 | 51,41 / 51,41 / 31,17 | 82,09 / 82,09 / 29,02 |
| 2025 | ×2 | 114,29 / 22,99 / 61,88 | 143,43 / 143,43 / 64,79 | 212,87 / 212,87 / 53,58 |
| 2026 | ×2 | 122,08 / 55,61 / 45,38 | 209,02 / 209,02 / 33,48 | 150,40 / 150,40 / 39,55 |
| 2024 | ×3 | 183,30 / 110,96 / 51,91 | 64,26 / 64,26 / 43,63 | 118,12 / 118,12 / 42,21 |
| 2025 | ×3 | 129,95 / −0,14 / 79,49 | 172,97 / 172,97 / 80,71 | 305,55 / 305,55 / 70,54 |
| 2026 | ×3 | 185,29 / 69,28 / 62,17 | 362,59 / 362,59 / 46,69 | 240,41 / 240,41 / 54,12 |

Garde conserve la meilleure pire médiane annuelle aux deux leviers. En 2025 le creux d’A6 atteint 80,71 % à ×3. Le levier supérieur amplifie fortement le risque.

## Une séance de quatre heures

À chaque heure admissible, repartir à plat avec un capital de 1 si la première cible est active. Suivre quatre cibles horaires, puis solder au dernier prix marqué. Entrée, rééquilibrages, financement et sortie payés. Même règle de liquidation que le moteur. Le script contrôle le calcul des ordres en continu contre jouerLevier à 10⁻¹⁰ près. Les séances se chevauchent et sont regroupées sur les 12 décalages. Les départs à plat sans signal sont exclus des statistiques de gains.

Chaque cellule indique la **part gagnante / moyenne arithmétique nette**, en % du capital pour la moyenne.

| Année | Levier | Garde 8 h | A6 | A18 |
|---|---|---|---|---|
| 2024 | ×2 | 48,33 / +0,073 | 48,22 / −0,001 | 48,72 / +0,049 |
| 2025 | ×2 | 45,13 / −0,074 | 46,92 / −0,010 | 46,59 / +0,012 |
| 2026 | ×2 | 48,16 / −0,053 | 48,02 / +0,029 | 47,62 / −0,021 |
| 2024 | ×3 | 48,08 / +0,104 | 48,05 / −0,006 | 48,47 / +0,068 |
| 2025 | ×3 | 44,78 / −0,112 | 46,81 / −0,017 | 46,44 / +0,016 |
| 2026 | ×3 | 48,10 / −0,081 | 47,72 / +0,043 | 47,37 / −0,032 |

Sur 2024, 2025 et 2026 respectivement, seuls 15,75 %, 35,20 % et 26,08 % des départs possibles sont actifs pour les deux Agité, contre 15,61 %, 35,36 % et 26,28 % pour Garde. La rotation augmente surtout quand le régime permet déjà de vendre.

## Échanges et gains réalisés

Moyennes par jour calendaire après chauffe, jours inactifs inclus. Une ouverture et une fermeture comptent pour deux changements. Les ordres incluent aussi les ajustements horaires du moteur, même minimes au-delà de 10⁻¹². Le panier réduit entraîne moins de ces petits ordres. Le notionnel est la somme des montants absolus divisés chacun par le capital avant l’ordre horaire. Les deux dernières colonnes portent sur les lignes clôturées, puis sur celles de durée ≤ 24 h, avec leur résultat net cumulé à ×2, ajustements compris.

| Année | Robot | Changements/j | Ordres/j | Notionnel/j ×2 / ×3 | ≤ 24 h (%) | Dont gagnantes (%) |
|---|---|---:|---:|---:|---:|---:|
| 2024 | Garde | 3,43 | 76,75 | 0,48 / 0,78 | 47,98 | 53,44 |
| 2024 | A6 | 5,69 | 48,28 | 1,07 / 1,67 | 80,73 | 51,44 |
| 2024 | A18 | 3,81 | 47,34 | 0,76 / 1,20 | 67,11 | 49,01 |
| 2025 | Garde | 5,97 | 172,79 | 0,92 / 1,52 | 55,73 | 48,00 |
| 2025 | A6 | 9,57 | 106,23 | 1,91 / 3,00 | 82,93 | 47,03 |
| 2025 | A18 | 6,84 | 104,86 | 1,44 / 2,30 | 75,25 | 48,90 |
| 2026 | Garde | 5,73 | 129,11 | 0,76 / 1,23 | 61,16 | 53,79 |
| 2026 | A6 | 8,31 | 79,34 | 1,56 / 2,42 | 84,87 | 52,67 |
| 2026 | A18 | 5,65 | 78,01 | 1,11 / 1,75 | 76,37 | 55,91 |

## Plateau et décompte

Six voisins par finaliste, un changement à la fois, panier 10 ou 14, volume ±2 h, lissage 20 ou 28 h. Fourchettes des médianes annuelles en %, avec la médiane de Garde en regard. Toutes restent positives mais la dispersion en 2025 est importante.

| Année | Levier | Garde | Voisins A6 | Voisins A18 |
|---|---|---:|---:|---:|
| 2024 | ×2 | 118,78 | 40,35 à 52,50 | 71,51 à 90,63 |
| 2025 | ×2 | 114,29 | 98,00 à 141,37 | 134,20 à 254,23 |
| 2026 | ×2 | 122,08 | 171,37 à 256,80 | 130,61 à 173,71 |
| 2024 | ×3 | 183,30 | 46,83 à 66,03 | 98,73 à 133,89 |
| 2025 | ×3 | 129,95 | 99,19 à 168,71 | 160,75 à 391,41 |
| 2026 | ×3 | 185,29 | 281,30 à 472,65 | 200,55 à 290,29 |

**131 variantes distinctes hors Garde.** Présélection exploratoire sur les trois dossiers à ×2 sans décalage, 130 évaluations dont six répétitions. Les cinq séries ont couvert respectivement 16 variantes de panier, volume et sortie après baisse sur 4 h, 26 de lissage du prix ancien ou de rotation par rendement et volatilité, 34 de lissage récent, seuil de volatilité et rang, 26 de volume, lissage et sortie après baisse sur 24 h, puis 28 de volume court et panier. Exemple à départ identique en 2025, vendre les 12 plus forts rebonds sur 4 h parmi les 20 volumes donne −71,0 % contre +23,0 % pour Garde.

Le banc final rejoue les deux choix figés, les douze voisins dont sept inédits et Garde, soit 1 080 parcours continus par exécution. Le script reproduit ce banc, pas les grilles exploratoires. Les trois années ont servi à sélectionner les règles. Le contrôle réservé reste indispensable.

POUR CLAUDE : rien
