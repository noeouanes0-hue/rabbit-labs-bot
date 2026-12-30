# Majeurs — un seul finaliste pour l’examen fictif

Je retiens `robots[0]`, **elan/24/1056/0 à 1×**. Sa pire médiane annuelle atteint +51,56 % sur les trois années de réglage, contre −5,74 % pour BTC au repos d’Agité. Le témoin gagne nettement plus en 2023. Le panier dépend beaucoup d’ETH en 2025 et son creux atteint déjà 30,62 % à 1×. À 2×, perdre 54,13 % depuis un sommet me paraît trop coûteux malgré le rendement. Ces chiffres restent à confirmer hors réglage.

À chaque clôture horaire, sortir si Agité vend. Sinon, investir 50 % en BTC et 50 % en ETH uniquement si la moyenne des 24 dernières clôtures BTC dépasse strictement celle des 1 056 dernières (44 jours). Rééquilibrer à chaque heure active. Si ETH manque, garder sa moitié en espèces. Les deux moyennes incluent la clôture courante. Aucun historique ETH supplémentaire ni état persistant.

Le veto reproduit le test BTC d’Agité avant sélection des vendeurs par volume. Il peut donc bloquer l’achat même si aucun contrat n’est éligible. Sur toutes les heures évaluées, j’ai vérifié que le témoin est exactement le complément de l’activité de `baissier-agite.mjs` index 1 et que le finaliste ne la chevauche jamais.

## Résultats nets sur les perpétuels Binance

Chaque triplet donne en % le rendement médian, le rendement minimal et le creux maximal des 12 départs. Le creux mesure la perte depuis le sommet du capital aux marques horaires. Les extrêmes intrahoraires servent au contrôle de liquidation. Aucune liquidation pour le finaliste, ses deux retraits ou le témoin.

| Année | Levier | Panier | BTC au repos d’Agité | Sans le meilleur | Retiré |
|---|---:|---:|---:|---:|---|
| 2021 | 1× | 73,13 / 71,18 / 30,62 | −5,74 / −6,98 / 58,23 | 18,57 / 17,80 / 15,39 | ETH |
| 2023 | 1× | 51,56 / 49,77 / 20,21 | 94,15 / 92,54 / 22,36 | 19,99 / 19,05 / 12,89 | BTC |
| 2025 | 1× | 54,04 / 54,04 / 18,36 | 8,45 / 7,44 / 26,79 | 6,51 / 6,51 / 7,80 | ETH |
| 2021 | 2× | 127,52 / 122,43 / 54,13 | −51,11 / −52,47 / 86,74 | 33,59 / 31,83 / 29,24 | ETH |
| 2023 | 2× | 103,77 / 98,92 / 38,52 | 225,70 / 220,25 / 40,99 | 40,14 / 37,96 / 24,68 | BTC |
| 2025 | 2× | 117,93 / 117,93 / 34,22 | 2,98 / 1,01 / 48,19 | 12,57 / 12,57 / 15,22 | ETH |

Pour chaque année et levier, j’ai rejoué les deux exclusions et conservé la moins bonne médiane. Le poids supprimé reste en espèces. BTC continue de piloter le signal même quand son achat est exclu. C’est un diagnostic a posteriori. En 2025, ETH seul à demi-poids rapporte 46,71 % à 1× contre 6,51 % pour BTC seul à demi-poids.

## Recherche et plateau

Classement séparé à chaque levier, par pire médiane annuelle décroissante puis par cette valeur divisée par le plus grand creux observé. Le finaliste arrive premier aux deux leviers avec des ratios de 1,684 et 1,917. Le deuxième, 30 h / 45 jours, atteint 50,69 % et 102,65 % en pire année. L’écart paraît trop faible pour distinguer ces durées avec assurance.

Pire médiane annuelle en %, 1× / 2×, sans marge de franchissement.

| Courte | 42 jours | 44 jours | 45 jours |
|---|---:|---:|---:|
| 18 h | 40,45 / 81,22 | 44,31 / 91,23 | 46,39 / 96,58 |
| 24 h | 47,61 / 98,07 | **51,56 / 103,77** | 49,67 / 98,60 |
| 30 h | 47,44 / 92,94 | 47,52 / 93,21 | 50,69 / 102,65 |

**169 essais de réglage dont un doublon, soit 168 configurations distinctes**, plus un témoin et deux exclusions diagnostiques. Premier passage à 1× sans décalage sur 144 combinaisons, puis 25 essais ciblés après observation des résultats. Les quatre paramètres sont le mode, la durée courte, la durée longue et le seuil en %. Tous les modes exigent le croisement haussier et respectent le veto.

- Durées initiales de 6, 24 ou 72 h et de 7, 15, 30 ou 45 jours.
- Calme plafonne la volatilité journalière réalisée sur 72 h à 2,5, 4 ou 6 %. Repli plafonne l’écart du dernier prix à la moyenne courte à −1, 0 ou 1 %.
- Élan impose une avance de la moyenne courte sur la longue supérieure à 0, 2 ou 5 %. Mois exige une avance de la moyenne 24 h sur le cours à J−30 supérieure à 0, 5 ou 10 %.
- Second passage sur Élan à 0 %, avec 12, 18, 24, 30 ou 36 h et 36, 40, 42, 44 ou 45 jours. Le couple 24 h / 45 jours figurait déjà dans la grille.

## Reproduction

`node etude/hausse-majeurs.mjs --tout` imprime le classement complet en environ 3,5 s sous Node 26. Sans option, sortie abrégée. Le banc final effectue 12 312 rejeux, soit 171 variantes × 3 années × 12 décalages × 2 leviers. Les répétitions de contrôle ne constituent pas de nouveaux réglages.

Seules les années 2021, 2023 et 2025 sont chargées. Chaque série démarre après 45 jours d’historique, capital remis à un. Exécution à l’ouverture suivante avec `jouerLevier`, coût de 0,06 % du notionnel échangé, financement historique et maintien de 0,5 %. Médiane haute comme dans l’examen (7e valeur triée sur 12). Les décalages de 0 à 22 h par pas de 2 h modifient surtout le début du rejeu puisque la règle ignore l’horloge. Ils ne donnent pas douze années indépendantes.

Le banc conserve seulement les deux contrats achetables et réutilise les poids par bougie absolue. J’ai vérifié sur l’univers complet les médianes, minima et creux maximaux du finaliste et du témoin aux deux leviers. Les résultats correspondent exactement. Le plateau reste issu des mêmes trois années que la sélection.

POUR CLAUDE : faire passer l’examen aveugle à `etude/hausse-majeurs.mjs`, index 0 figé, en priorité à 1×, puis mesurer le creux du portefeuille combiné avec Agité.
