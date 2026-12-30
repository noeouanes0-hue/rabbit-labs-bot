# Baissier Turbo — deux finalistes figés

**Je présenterais le rapide au concours et garderais le prudent comme référence de robustesse.** Le rapide a gagné au moins 22,8 % sur chacun des 36 parcours visibles. Il a aussi perdu jusqu’à 49 % depuis un sommet en séance. Même le prudent a connu un creux de 41 %. Aucune liquidation observée ne garantit la survie sur les années cachées.

## Classement des finalistes

Rendements nets en %, médiane supérieure des 12 décalages comme dans concours, puis minimum et maximum entre parenthèses. Tri décroissant sur la plus faible médiane annuelle, puis sur la moyenne géométrique des trois facteurs médians moins un. Cette croissance synthétique porte sur trois fenêtres avec remise à un du capital. Chaque fenêtre perd 45 jours de chauffe.

| Rang / index JS | 2024 | 2025 | 2026 | Pire médiane | Croissance | Creux maximal | Levier maximal |
|---|---:|---:|---:|---:|---:|---:|---:|
| 1 · Rapide [1] | 45,6 (22,8 à 52,2) | 103,7 (73,3 à 131,9) | 46,1 (31,3 à 56,0) | 45,6 | 63,0 | 49,0 | 2,28 |
| 2 · Prudent [0] | 31,3 (15,8 à 36,5) | 79,7 (60,0 à 100,6) | 42,0 (30,2 à 48,1) | 31,3 | 49,6 | 41,0 | 1,56 |

Les deux témoins à ×1 permettent de séparer les effets.

| Témoin | 2024 | 2025 | 2026 | Creux maximal |
|---|---:|---:|---:|---:|
| Baissier 30 | −26,1 | 20,6 | 46,7 | 68,7 |
| Vote et achat BTC/ETH | 1,2 | 94,2 | 49,1 | 71,2 |

En 2024, le second témoin descend à −25,7 % sur son pire décalage. Le dimensionnement a donc beaucoup contribué au résultat. Le prudent cède du rendement en 2026 face au robot initial.

## Règle et exécution

Toutes les 12 h, à la clôture précédant 00 h ou 12 h UTC, prendre la moyenne des signes des rendements BTC sur 30, 31 et 32 jours. Un vote positif achète BTC et ETH à parts égales. Un vote négatif vend à parts égales les 20 premiers volumes cumulés sur 24 h, avec les mêmes filtres de volume que Baissier 30. La valeur absolue du vote donne l’exposition de base, un tiers si les votes divergent, un si tous concordent, zéro en cas d’égalité. Un volume horaire nul suspend la ligne sans redistribution.

Les cinq paramètres sont le centre (31 jours), le rayon (1 jour), la fenêtre de risque (14 jours), la fraction (0,40 ou 0,60) et l’exposant du frein (2). La cadence et la taille du panier reprennent celles du témoin.

À chaque clôture i, σ vaut la racine de la somme des carrés des 336 derniers rendements logarithmiques horaires BTC, multipliée sous la racine par 365/14. Le capital C inclut le résultat des positions déjà ouvertes jusqu’à cette clôture. P est son maximum aux clôtures depuis le départ, capital initial compris.

    levier = min(5, fraction / σ) × (C / P)²

Le levier vaut zéro à plat. La formule équivaut à une fraction de Kelly sous l’hypothèse simplificatrice d’un Sharpe annuel de 1 et d’un risque égal à celui du BTC. Ce Sharpe est supposé, sans estimation sur les trois années. La cible de volatilité est indicative, particulièrement pour les ventes d’altcoins. Après une baisse de 20 % aux clôtures, le frein conserve 64 % du levier. Le creux publié inclut aussi les extrêmes horaires.

- Signal i exécuté à l’ouverture i+1, rééquilibrage horaire sur le capital avant frais. Frais de 0,06 % sur le changement de quantité valorisé à l’ouverture. Financement signé de l’heure sur les nouvelles positions selon jouer.
- Contrôle de marge avant rééquilibrage puis aux plus bas des achats et plus hauts des ventes simultanés. Liquidation totale si le capital tombe à 0,5 % ou moins du notionnel absolu aux prix testés. Les sommets de mesure utilisent ouvertures et clôtures. Le bilan s’arrête à la dernière ouverture comme jouer, sans frais de sortie artificiels.
- preparer(m) recalcule les tables sur m. Aucun historique externe ni dépendance à l’ordre des appels. Après modification des tableaux en place, rappeler preparer. Le script compare les signaux et leviers sur des préfixes tronqués, vérifie les deux témoins avec jouer à 10⁻⁸ près et teste deux liquidations synthétiques avec capital encore positif.

## Sélection et limites

**194 configurations distinctes**, témoins compris, soit 6 984 parcours année × décalage dans la grille intégrale. Les répétitions de contrôle et les premiers calculs exploratoires corrigés pour les volumes nuls ne créent pas de configurations supplémentaires. Par ordre de recherche, après dédoublonnage, 28 comparaisons de branches haussières et cadences, 55 variantes de risque et d’horizon du duo, 21 lissages longs, 18 variantes proches, 18 votes à exposition proportionnelle, 53 variantes de robustesse et un témoin final à ×1. Les 12 décalages de 0 à 22 h par pas de 2 h ne donnent que six phases pour la cadence de 12 h. Ils partagent l’essentiel des mêmes cours.

Le premier brut de la grille achète le duo sur signal simple à 30 jours, fraction 1 et frein 1,5. Sa pire médiane atteint 94,5 % avec un creux de 66,2 %. J’écarte cette famille car, à fraction 0,8 et frein 2, passer de 30 à 28 jours fait chuter la pire médiane de +81,1 % à −35,9 %. Les moyennes longues et les filtres de largeur n’ont pas fourni de meilleur compromis.

| Pire médiane en % quand un seul réglage change | Prudent | Rapide |
|---|---:|---:|
| Centre 30 / 31 / 32 jours | 28,3 / 31,3 / 24,0 | 26,2 / 45,6 / 23,2 |
| Risque 12 / 14 / 16 jours | 29,2 / 31,3 / 32,8 | 41,1 / 45,6 / 44,3 |
| Frein 1,5 / 2 / 2,5 | 30,6 / 31,3 / 32,2 | 43,5 / 45,6 / 39,1 |
| Fraction centrale ± 0,10 | 24,0 / 31,3 / 38,7 | 38,7 / 45,6 / 45,2 |

Le plateau est convaincant sur le risque et le frein. Sur l’horizon, le rapide perd près de la moitié de son score en déplaçant le centre d’un jour. Les six voisins de chaque finaliste sur les trois premières lignes restent gagnants sur tous les décalages. La fraction 0,9 atteint 69,3 % de croissance mais abaisse la pire médiane à 38,9 %. Trois années utilisées pour sélectionner les règles laissent un risque réel de surajustement. Aucun glissement ni impact de marché simulé.

## Reproduire depuis la racine

    node etude/baissier-turbo.mjs
    node etude/baissier-turbo.mjs --tout

Environ 7 s et 16 s sous Node 26.13.0, hors réseau. Les dossiers commencent le 29 décembre 2023, le 28 décembre 2024 et le 28 décembre 2025 et finissent le 28 décembre de l’année indiquée. Le mode complet imprime le classement brut de tous les essais. Dans la colonne cible, zéro désigne le témoin à levier fixe 1.

POUR CLAUDE : rien
