# Baissier 30 avec garde de volatilité

Je retiens **le 8 h** pour l'examen caché. Le **12 h** conserve la cadence d'origine et permet d'isoler l'effet du filtre. Les deux ont été figés avant la dernière extension du test de voisinage. Ils sont très proches et les cumuler apporterait peu de diversification.

## Règle

À chaque clôture de décision UTC, vendre seulement si BTC est sous sa clôture d'il y a 30 jours et si sa volatilité réalisée sur 72 h ne dépasse pas 2,5 % par jour. Pour les 72 rendements horaires simples, prendre la racine de la somme des carrés divisée par trois. Une forte secousse dans les deux sens peut donc interrompre les ventes jusqu'à sa sortie de la fenêtre. La quatrième valeur est la cadence de 8 ou 12 h. Le robot reste à plat si un test échoue.

Même panier de 20 volumes sur 24 h que Baissier 30, BTC inclus, avec un maximum de 5 % vendu par ligne. On laisse les places vides en espèces si des données manquent. Entre décisions, les poids cibles restent fixes sauf volume horaire absent ou nul. Aucun état à reconstruire. Le filtre peut laisser passer un rebond progressif et sortir avec plusieurs heures de retard.

## Résultats fictifs

Par dossier, 8 760 h, 45 jours de chauffe, exécution à l'ouverture suivante, financement inclus et 0,06 % par montant échangé. Les dossiers vont de fin décembre à fin décembre. Les chiffres sont en %. La médiane est la 7e valeur sur 12 dans l'ordre croissant comme dans concours.mjs. Le creux est celui de ce rejeu. Les minima et maxima sont calculés séparément.

| Robot | Année | Rendement médian | Pire départ | Creux | Creux maximal |
|---|---:|---:|---:|---:|---:|
| Initial | 2024 | −26,1 | −48,4 | 57,4 | — |
| Initial | 2025 | 20,6 | 4,5 | 49,8 | — |
| Initial | 2026 | 46,7 | 22,8 | 16,8 | — |
| 8 h | 2024 | 54,67 | 39,64 | 16,30 | 19,52 |
| 8 h | 2025 | 62,30 | 23,00 | 30,38 | 35,85 |
| 8 h | 2026 | 56,60 | 30,56 | 18,16 | 24,49 |
| 12 h | 2024 | 54,08 | 41,12 | 16,64 | 16,88 |
| 12 h | 2025 | 66,21 | 12,80 | 33,50 | 38,96 |
| 12 h | 2026 | 50,32 | 34,87 | 15,26 | 21,11 |

Classement des finalistes par minimum des trois médianes, puis moyenne des trois rendements médians divisée par le plus grand des trois creux correspondants.

1. **8 h** avec 54,67 % et un ratio de 1,90.
2. **12 h** avec 50,32 % et un ratio de 1,70.

### Tests séparés

Chaque paire indique la médiane puis le minimum. À coût normal, pour chaque départ, identifier le meilleur contributeur net puis rejouer en annulant son poids sans redistribution. La dernière colonne donne aussi la soustraction simple de concours.mjs sur le départ médian initial. L'identification a posteriori ne sert qu'au diagnostic.

| Robot | Année | Coût 0,12 % | Sans meilleur | Meilleur du départ médian | Soustraction |
|---|---:|---:|---:|---|---:|
| 8 h | 2024 | 48,11 / 33,99 | 47,30 / 34,45 | BOME | 47,97 |
| 8 h | 2025 | 49,72 / 12,99 | 55,38 / 17,86 | POPCAT | 56,51 |
| 8 h | 2026 | 46,21 / 21,97 | 45,50 / 25,59 | EDEN | 47,89 |
| 12 h | 2024 | 48,37 / 35,63 | 46,73 / 34,89 | BOME | 47,65 |
| 12 h | 2025 | 55,38 / 4,75 | 60,41 / 8,83 | SUI | 60,99 |
| 12 h | 2026 | 41,11 / 27,14 | 38,46 / 24,36 | EDEN | 39,99 |

### Que se passe-t-il pendant les reprises ?

En composant seulement les rendements horaires du moteur pour lesquels BTC était déjà en hausse sur les 24 h à la clôture du signal, les médianes 2024 / 2025 / 2026 passent de −2,5 / +4,4 / −5,8 % à +24,5 / +30,2 / +5,0 % en 8 h et +19,3 / +35,5 / +8,6 % en 12 h. Cette définition exclut le début de certains retournements. Elle montre aussi que les pertes de 2024 dépassaient largement celles des seules heures de reprise ainsi définies.

## Sensibilité et sélection

Pire médiane annuelle en %, en changeant une seule valeur à la fois, dans l'ordre des valeurs indiquées.

| Valeurs | 8 h | 12 h |
|---|---|---|
| BTC 27 / 29 / 30 / 31 / 33 jours | −4,2 / 28,8 / 54,7 / 32,8 / 16,6 | −5,0 / 22,0 / 50,3 / 28,2 / 16,7 |
| Volatilité 48 / 60 / 72 / 84 / 96 h | 10,5 / 33,4 / 54,7 / 43,5 / 53,5 | 16,1 / 42,3 / 50,3 / 44,9 / 52,6 |
| Plafond 2,25 / 2,4 / 2,5 / 2,6 / 2,75 % | 30,0 / 20,2 / 54,7 / 47,9 / 39,5 | 35,0 / 28,3 / 50,3 / 49,2 / 33,9 |

À règle centrale, les cadences 4 / 6 / 8 / 12 h donnent 43,1 / 44,5 / 54,7 / 50,3 %. Le plateau est convaincant sur la cadence et de 72 à 96 h pour la volatilité. La hauteur du résultat à 30 jours est fragile, même si les voisins immédiats restent positifs. Les variantes 96 h aux cadences 8 et 12 h arrivent deuxième et troisième des 40 contrôles avec 53,51 et 52,59 %. Je conserve les deux finalistes déjà choisis.

**193 configurations candidates distinctes** plus le témoin. Toutes évaluées sur trois dossiers et douze décalages. Décompte des recherches successives, hors répétitions et tests de résistance du même réglage.

- 18 combinaisons de panier, couverture BTC et tendance.
- 18 tests de reprise, amplitude de baisse, financement ou sélection des jetons.
- 21 tests de reprise sur moyenne ou depuis un point bas.
- 25 tests de largeur de marché.
- 36 tests de rebond et distance au sommet.
- 20 filtres de volatilité à cadence 6 h puis 16 variantes horaires.
- 15 nouveaux voisins puis 24 supplémentaires aux cadences 8 et 12 h.

Les essais sont adaptatifs et les trois années ont servi à sélectionner. Les décalages de 0 à 22 h par pas de 2 h donnent seulement quatre phases en 8 h et six en 12 h. En 2025 le 12 h descend jusqu'à +4,75 % à frais doublés. Le creux médian 2026 du 8 h augmente légèrement face au témoin. Je considère le filtre comme prometteur, avec un risque de surajustement important. Il ne garantit aucune suppression des pertes.

## Reproduction

Lancer `node etude/baissier-garde.mjs` pour les finalistes, les tests de résistance et le classement local des 40 réglages, environ 33 s ici. Les colonnes du classement sont jours BTC / heures de volatilité / plafond décimal / cadence, puis 2024, 2025, 2026, pire année et ratio. Les explorations abandonnées ne sont pas incluses dans le script. Pour vérifier séparément le premier robot, lancer `node etude/concours.mjs etude/annees/2024 etude/baissier-garde.mjs 0 12`. Le second porte l'indice 1. Contrôle complémentaire effectué sur 108 préfixes par dossier et par finaliste, poids identiques après troncature à i et exposition brute vérifiée à chaque heure du rejeu non décalé.

POUR CLAUDE : tester les deux indices figés sur les années cachées sans modifier les seuils, en donnant priorité au 8 h.
