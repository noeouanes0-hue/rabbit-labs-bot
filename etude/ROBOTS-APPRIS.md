# Deux robots pour l’examen sur une autre année

**Je privilégie les arbres à 72 h avec filtre.** Les deux finalistes gagnent sur les douze départs de la grille principale, mais perdent sur deux blocs consécutifs. Le premier bloc représente à lui seul presque toute la performance médiane. Je ne considère donc pas la stabilité comme acquise. Les deux robots partagent le même modèle et ne constituent pas deux confirmations indépendantes.

|Rang et robot|Net médian|Départ 0|Min à max|Sans jeton|Sans mois|Sans les deux|Baisse maximale médiane|
|---|---:|---:|---:|---:|---:|---:|---:|
|1. arbres-72-3x|19,33|19,28|5,73 à 50,73|7,09|3,69|−0,63|23,34|
|2. echelon-72-3x|15,57|11,97|0,45 à 40,71|3,76|4,25|−4,78|22,32|

Tous les rendements sont en %, composés sur la période mesurée et non annualisés. Les frais médians représentent respectivement 8,32 et 8,58 % du capital initial. Le financement coûte encore 3,31 et 2,93 %. Le moteur inclut les extrêmes intrahoraires défavorables dans la baisse maximale.

1. **Arbres filtrés.** Meilleur plancher sur la grille principale et meilleure résistance au retrait du premier jeton. L’avantage est sensible au calendrier. Sur les douze premières heures consécutives du balayage exploratoire, une phase perd 1,07 % et la médiane vaut 17,29 %. Le filtre peut laisser une exposition directionnelle. Si l’on réduit chaque côté au montant du plus petit, le net médian descend à 5,39 %.
2. **Entrées échelonnées.** Trois portefeuilles de même poids décalés de 24 h, avec compensation des ordres avant frais. La baisse maximale médiane diminue d’un point et la perte du troisième bloc se réduit, mais le quatrième bloc empire. La pire phase frôle zéro. Je le garde comme contrôle du calendrier.

## Protocole reproductible

Lancer `node etude/entrainer.mjs` depuis la racine, ou ajouter le chemin d’un autre dossier au format de `charger`. Node 26, sans dépendance externe ni réseau. L’import de `robots` depuis `robots-appris.mjs` utilise le départ 0. Les paramètres sont fixes et les ajustements sont recalculés pour chaque objet de marché. Utiliser un nouvel objet pour changer de données.

Les 110 contrats couvrent 8 760 heures à partir du 28 décembre 2025 à 11 h UTC. Après 42 jours d’historique, le premier ordre possible s’exécute le 8 février 2026 à 12 h UTC. Les six blocs continus commencent alors, puis le 3 avril à 08 h, le 27 mai à 04 h, le 20 juillet à 00 h, le 11 septembre à 20 h et le 4 novembre à 16 h. Fin exclusive le 28 décembre à 11 h. Aucune réinitialisation aux frontières.

Chaque phase décale la première décision et l’ajustement des modèles. Pas de 2, 6 et 14 heures pour les horizons de 24, 72 et 168 heures. L’échelonnement a un départ toutes les 2 heures. À 4 h, on décale de 0 à 11 h par pas de 1 h, soit quatre phases d’ordre et douze phases d’apprentissage. Les rendements se recouvrent fortement. Les colonnes donnent des médianes séparées sur douze phases et ne se composent donc pas entre elles.

`rejouer` exécute à l’ouverture suivante avec 0,06 % du notionnel échangé, financement sur les positions antérieures, règlement des disparitions et valorisation finale à la clôture. Les poids cibles sont maintenus entre décisions, avec réajustements horaires facturés. Pour chaque phase, une comptabilité par contrat vérifiée contre le résultat total identifie le plus grand bénéfice net en USDT. On rejoue avec son poids nul, sans redistribution et sans le retirer de l’apprentissage. On exclut séparément le facteur composé du meilleur mois civil UTC, même partiel, en conservant l’historique. Le retrait double utilise ce même mois sur la courbe sans le jeton. GUAUSDT et février 2026 sont les exclusions les plus fréquentes des finalistes.

## Apprentissage

- Une semaine de données pour les rendements à 4, 24, 72 et 168 h normalisés par la volatilité, la log-volatilité, les financements à 24 et 168 h, le volume relatif, la fraction acheteuse et le résidu à 24 h de la première composante principale des rendements horaires standardisés. Centrage et réduction par date, bornage à trois écarts-types.
- Cible à la date t calculée de l’ouverture t+1 à la clôture t+h, financement intermédiaire déduit, bornée à ±20 % puis diminuée de la moyenne transversale. Ce retrait du marché suppose un bêta unitaire. En cas de disparition, dernier cours observé. Les frais restent dans le rejeu. À chaque ajustement de date d, on prélève au plus 56 observations quotidiennes par contrat, la dernière à t = d − h. Les cibles longues se chevauchent.
- Ajustement hebdomadaire de la ridge (pénalité de 0,5 fois le nombre de lignes) ou de douze arbres à une coupure, perte quadratique, pas 0,2 et régularisation des feuilles. Les prévisions sont recentrées. Au plus douze valeurs par sens, pondérées à l’inverse de la volatilité avec un plancher de risque et un plafond de 50 % par côté. Le filtre 3x exige strictement plus de 0,36 % de gain prévu dans le sens choisi, soit trois allers-retours. Il s’applique aux choix de titres, pas aux micro-ajustements de maintien.
- La ridge de régime conserve les dates du même signe de rendement moyen normalisé à 24 h. La ridge ACP n’utilise que le résidu. Les experts opposent les deux sens de chaque variable avec pondération exponentielle des gains bruts récents et oubli quotidien de 5 %. Les paires utilisent une régression des log-prix sur 30 jours, une corrélation supérieure ou égale à 0,7 et une statistique de Dickey-Fuller du résidu sous −3,5. Entrée au-delà de 1,5 écart-type. Ce filtre exploratoire ne prouve pas la cointégration.

## Inventaire complet

26 configurations distinctes, soit 312 parcours principaux avant les retraits. Les 16 premières ont aussi été examinées sur les décalages consécutifs de 0 à 11 h, soit 192 parcours exploratoires dont certains identiques. Les huit extensions aux horizons longs puis les deux variantes de portefeuille ont été ajoutées après lecture des résultats. Les relances identiques ne comptent pas comme des stratégies supplémentaires. Cette sélection réutilise la même année, sans correction de multiplicité ni validation indépendante.

|Modèle et heures|Net|Phases +|Sans jeton|Sans mois|B1|B2|B3|B4|B5|B6|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|ridge-4|-54.54|0|-56.97|-56.48|-17.38|-12.62|-8.08|-14.13|-11.30|-8.97|
|ridge-4-3x|0.45|6|-4.11|-3.80|0.05|-1.47|0.41|-0.02|0.09|0.10|
|arbres-4|-58.77|0|-61.16|-60.58|-9.35|-15.64|-8.70|-17.37|-14.50|-17.36|
|arbres-4-3x|-0.34|5|-1.50|-2.19|0.00|-0.08|-0.02|0.00|0.00|0.00|
|ridge-24|-31.22|1|-33.80|-35.28|0.48|-6.08|-2.66|-19.93|-2.91|-3.15|
|ridge-24-3x|-14.22|0|-17.87|-20.01|-2.82|-1.44|-0.69|-7.97|-2.50|3.06|
|arbres-24|-28.16|0|-31.80|-33.40|1.42|-4.95|-6.52|-12.68|-4.86|-10.22|
|arbres-24-3x|0.87|8|-7.42|-8.83|11.06|8.29|-5.40|-11.63|-1.87|2.94|
|ridge-72|-9.24|5|-16.91|-15.86|8.98|-3.16|0.17|-17.26|-1.11|12.42|
|ridge-72-3x|-8.69|2|-17.31|-18.87|12.28|-4.95|-0.04|-17.98|-4.46|6.41|
|arbres-72|8.34|8|-3.20|-4.05|17.02|1.62|-7.39|-9.80|3.22|0.81|
|arbres-72-3x|19.33|12|7.09|3.69|19.31|7.08|-6.68|-7.43|6.52|2.26|
|regime-24|-25.18|0|-29.82|-29.47|-4.94|-2.85|4.89|-17.96|0.09|-4.79|
|experts-24|-37.73|0|-40.48|-41.68|-4.47|-7.92|0.13|-11.20|-7.46|-11.78|
|acp-24|-40.91|0|-44.05|-44.79|-1.58|-15.66|-8.94|-13.39|-4.98|-7.93|
|paires-24|-31.17|0|-34.68|-34.61|-0.40|-6.02|-6.86|-7.96|-9.64|-7.73|
|experts-72|-21.33|2|-25.99|-26.45|2.74|-3.38|2.11|-10.16|-8.95|5.45|
|experts-168|-18.65|1|-24.62|-25.33|-1.94|-11.42|-4.42|-8.91|-8.14|11.59|
|regime-72|8.07|9|-4.20|-6.95|8.15|-5.18|2.12|-12.58|8.31|5.26|
|regime-168|2.55|7|-9.53|-11.62|3.94|-3.54|0.72|-9.67|-3.89|18.06|
|ridge-168|11.11|8|-1.30|-9.04|3.04|-4.55|2.73|-9.99|-4.87|16.44|
|ridge-168-3x|9.47|7|-6.36|-4.28|3.04|-4.80|2.73|-10.74|-2.85|15.07|
|arbres-168|4.35|7|-9.94|-9.63|12.28|2.05|0.21|-8.24|-5.05|1.37|
|arbres-168-3x|0.50|6|-14.10|-14.44|13.41|2.03|-1.34|-10.07|-5.97|2.89|
|echelon-72-3x|15.57|12|3.76|4.25|18.72|3.86|-4.27|-8.54|6.24|2.08|
|equilibre-72-3x|5.39|8|-2.42|-4.82|8.16|5.32|-2.12|-7.09|-0.03|0.40|

## Témoins et limites

À chaque date d’apprentissage, on permute entre contrats les cibles résiduelles connues avec une graine déterministe par parcours et date. On réentraîne et on rejoue sur les vrais cours, financement inclus et commissions nulles. Pour chaque finaliste, 36 parcours (trois graines par phase) donnent les résultats suivants.

|Témoin brut en %|Médiane|Moyenne|Racine de la moyenne des carrés|
|---|---:|---:|---:|
|arbres-72-3x|1,24|3,31|12,16|
|echelon-72-3x|−2,28|−1,58|9,50|

Les médianes sont proches de zéro au regard de la dispersion. Une moyenne positive de 3,31 % subsiste pour le premier. Un témoin permuté ne neutralise ni les expositions de marché ni le dimensionnement par volatilité. Les contrôles exploratoires ont également inclus 12 permutations de la ridge 72 h et 12 des arbres 24 h sur les départs consécutifs, puis 12 des arbres 72 h sans filtre sur la grille principale. Les 12 premières permutations du premier finaliste sont incluses dans ses 36.

Les poids des deux finalistes ont été contrôlés sur toutes les heures, avec une somme absolue maximale de 0,999998. Aux indices 1008, 1254, 2677, 4272, 7299 et 8555, le calcul sur l’historique tronqué après la décision reproduit exactement les poids. Le script complet a pris environ 41 secondes sur la machine de l’étude.

**Verdict.** Le retrait simultané des deux meilleures contributions efface le gain des deux variantes. Le financement et les commissions sont inclus, mais le rejeu ne modélise ni glissement ni profondeur disponible. Je conserverais les deux règles figées pour l’examen prévu, avec une attention particulière au résultat sans le meilleur mois et à la durée des pertes consécutives.

POUR CLAUDE : rien
