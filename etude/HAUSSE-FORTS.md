# Forts au repos d’Agité

**Je retiens Forts 7 à levier 1 pour l’examen fictif.** Sa pire médiane annuelle est de +18,20 %, contre −5,74 % pour BTC. Forts 6 arrive deuxième des deux finalistes et subit un creux un peu moindre. Les deux reposent sur la même idée, les cumuler apporterait peu de diversification. En 2023, même le premier laisse passer près de 70 points de rendement par rapport à BTC. Aucun résultat hors réglage ici.

## Règle figée

À chaque clôture, appeler exactement Agité [1]. S’il vend, tout rendre à zéro. Sinon reprendre le dernier classement quotidien, calculé à la clôture de la bougie horodatée 00 h UTC (exécution à l’ouverture suivante, normalement 01 h UTC). Aucun historique de positions requis. Un cours courant absent annule la ligne.

| Export | Jours | Jetons par côté | Univers par volume cumulé en USDT | Part vendue |
|---|---:|---:|---:|---:|
| robots[0], Forts 7 | 7 | 12 | 70 | 40 % |
| robots[1], Forts 6 | 6 | 12 | 60 | 40 % |

Sur le même horizon, calculer V, somme des carrés des variations horaires simples. Écarter les historiques incomplets ou sans variation. Garder les plus échangés. Acheter à parts égales les 12 meilleurs rendements cumulés divisés par √V, pour 60 % du capital. Vendre à parts égales les 12 plus grands V, pour 40 %. Les deux sélections peuvent se recouvrir, les lignes se compensent. Le brut est donc au plus 100 %. Le solde nominal de +20 % ne garantit pas une sensibilité positive au marché, car les ventes visent les jetons les plus volatils. Le robot peut aussi intervenir pendant une baisse agitée.

## Rejeu

Lancer `node etude/hausse-forts.mjs` sous Node 26. Seulement 2021, 2023 et 2025, via charger, decaler de 0 à 22 h par pas de 2 h, puis jouerLevier à 1 et 2. Début après 45 jours pour chaque dossier, aucun report de capital. Frais de 0,06 % sur le notionnel échangé, financement historique, maintien à 0,5 %, sans glissement supplémentaire. Les mêmes heures se chevauchent largement entre décalages. La médiane est la 7e valeur triée comme dans examen-levier. Creux maximal de capital en clôture parmi les 12 parcours. Le moteur teste séparément les extrêmes intrahoraires pour la liquidation.

Chaque case donne **médiane / minimum / creux maximal**, en %. BTC est acheté à 100 % à chaque heure libre, avec le même levier. Aucune liquidation des finalistes ou du témoin.

| Année | Levier | Forts 7 | Forts 6 | BTC |
|---|---:|---:|---:|---:|
| 2021 | 1 | 128,72 / 64,69 / 27,14 | 129,74 / 79,26 / 25,04 | −5,74 / −6,98 / 58,23 |
| 2023 | 1 | 24,71 / 4,97 / 23,51 | 18,23 / 8,24 / 19,55 | 94,15 / 92,54 / 22,36 |
| 2025 | 1 | 18,20 / 11,15 / 18,84 | 14,68 / 5,14 / 20,26 | 8,45 / 7,44 / 26,79 |
| 2021 | 2 | 377,64 / 147,12 / 47,85 | 382,74 / 193,94 / 44,73 | −51,11 / −52,47 / 86,74 |
| 2023 | 2 | 51,47 / 7,44 / 42,17 | 36,61 / 14,54 / 36,06 | 225,70 / 220,25 / 40,99 |
| 2025 | 2 | 33,21 / 17,80 / 35,10 | 25,45 / 5,66 / 37,03 | 2,98 / 1,01 / 48,19 |

## Sans meilleur jeton

Pour chaque année, phase et levier, attribuer le gain net en capital à chaque contrat, achats et ventes confondus. Vérifier la somme contre le moteur. Exclure le premier contributeur de la sélection, reconstituer les paniers et rejouer en conservant le signal d’Agité. Cette exclusion utilise le futur uniquement pour le diagnostic. Le script affiche les symboles, qui changent selon la phase. Même convention de lecture, aucune liquidation.

| Année | Levier | Forts 7 | Forts 6 |
|---|---:|---:|---:|
| 2021 | 1 | 117,34 / 66,18 / 27,16 | 121,49 / 69,42 / 25,25 |
| 2023 | 1 | 19,85 / 3,97 / 23,02 | 12,37 / 2,68 / 20,53 |
| 2025 | 1 | 13,08 / 2,44 / 21,86 | 5,62 / −2,88 / 19,64 |
| 2021 | 2 | 332,31 / 151,72 / 48,10 | 348,72 / 162,70 / 45,03 |
| 2023 | 2 | 39,81 / 5,40 / 41,42 | 23,38 / 3,00 / 37,59 |
| 2025 | 2 | 24,86 / 0,06 / 35,10 | 6,58 / −9,78 / 35,95 |

En 2025 à levier 2, retirer HUSDT suffit à réduire la marge du pire décalage de Forts 7 à 0,06 %. Avec un creux de près de 48 % en 2021, je ne retiens pas ce levier.

## Sélection et nombre d’essais

Classement séparé par levier, d’abord la pire des trois médianes annuelles, puis la moyenne arithmétique des médianes divisée par le creux maximal tous parcours confondus. Ce ratio favorise les fortes performances de 2021.

| Rang parmi les finalistes et témoin | Pire année L1 | Ratio L1 | Pire année L2 | Ratio L2 |
|---|---:|---:|---:|---:|
| 1. Forts 7 | 18,20 % | 2,11 | 33,21 % | 3,22 |
| 2. Forts 6 | 14,68 % | 2,17 | 25,45 % | 3,31 |
| 3. BTC | −5,74 % | 0,55 | −51,11 % | 0,68 |

- Exploration ponctuelle à levier 1 et décalage 0, sur 7, 14 et 28 jours parmi les 60 volumes dominants. Par horizon, 6 règles de force brute (forts, faibles, vente des faibles, forts contre faibles, BTC contre faibles, forts sous condition de majorité haussière), 5 tris à deux tailles de panier (faible volatilité, faible financement, repli 24 h, force hors dernier jour, force ajustée), 4 paires achat/vente (faible volatilité ou force ajustée contre forte volatilité ou faiblesse ajustée). Soit 60 variantes et 3 passages du témoin, 189 rejeux annuels. Acheter seulement les 12 plus fortes hausses a perdu de 24 à 58 % en 2025. Ces explorations ne sont pas incluses dans le script final.
- Première grille complète de 9 points autour de 7/12/60/40 %. Les deux premiers à levier 1 ont été figés avant d’étendre le contrôle à leurs voisins. Au total 22 réglages de la famille, dont un déjà exploré, soit **81 variantes hors témoin** en comptant les deux étapes. Le script final reproduit 23 × 3 × 12 × 2 = 1 656 parcours avec témoin, plus 144 exclusions, en 18,5 s ici. Les répétitions de vérification ne sont pas de nouveaux réglages. Le premier centre a également subi 72 exclusions exploratoires avec contributeur identifié à levier 1.
- Chaque voisin modifie un seul paramètre de ±1 jour, ±2 lignes, ±10 contrats ou ±5 points de vente. Pour Forts 7, les huit pires médianes vont de 10,79 à 19,67 % à L1 et de 17,16 à 38,93 % à L2. Pour Forts 6, de 10,76 à 19,99 % et de 18,01 à 39,76 %. Le plateau est positif en médiane seulement. Par exemple 8/12/70/40 % tombe à −3,94 % au pire décalage de 2025 à L1.
- Le classement complet imprimé place 6/10/60/40 % en tête à L1 avec 19,99 % et un ratio de 1,77. Les finalistes figés sont 5e et 8e sur 22 à L1. Je conserve les centres contrôlés pour éviter de sélectionner à nouveau sur le même échantillon. Le nombre d’essais et les trois seules années de réglage limitent la confiance.

POUR CLAUDE : examiner les deux exports figés sur les années réservées et l’année cachée, puis mesurer le portefeuille combiné avec Agité, frais de bascule inclus.
