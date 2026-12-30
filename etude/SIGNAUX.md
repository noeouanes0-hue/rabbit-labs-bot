# Rabbit Labs — perpétuels, étude sur les seules données visibles

**Aucun signal retenu.** Le portage sur sept jours, choisi sur les quatre premiers blocs, perd **14,8 %** sur les 82 jours suivants. Ses deux voisins perdent aussi. Sur les 244 jours, son gain de 18,4 % devient une perte de 8,9 % si on enlève mai 2026, ou de 5,4 % si on enlève RAVEUSDT. Le meilleur Sharpe corrigé des 90 essais est négatif.

`calculerScores(m, i)` renvoie donc 0 sur l’univers éligible et NaN ailleurs. Ce choix d’abstention est pris après l’étude. Il ne constitue pas un résultat prédictif. Pour une comparaison fictive, `scoresPortageTemoin(m, i)` expose le candidat signé figé sur B1–B4. Les 90 jours cachés restent intacts.

## Décision et validation chronologique

107 contrats fournis, 584 319 bougies du 28 décembre 2025 au 29 septembre 2026 UTC. Après préchauffage, les dates ci-dessous désignent les jours d’entrée. Chaque journée se termine à l’ouverture suivante.

|Bloc|Du|Au inclus|Choix en fenêtre croissante avant ce bloc|Net|
|---|---|---|---|---:|
|B1|28 janv.|8 mars|Apprentissage initial|—|
|B2|9 mars|18 avr.|Apprentissage initial|—|
|B3|19 avr.|29 mai|Portage + retour court|+6,9 %|
|B4|30 mai|8 juil.|Portage + retour court|−9,5 %|
|B5|9 juil.|18 août|Portage|−14,3 %|
|B6|19 août|28 sept.|Liquidités|0,0 %|

À chaque frontière, on utilise tous les blocs terminés. Il faut trois horizons bénéficiaires en cumulé et une majorité stricte de blocs positifs au centre. Au centre, on exige aussi un gain résiduel arithmétique et composé après retrait séparé du meilleur mois et du meilleur symbole, identifiés par somme des contributions quotidiennes nettes. On laisse les autres poids inchangés. On maximise ensuite le rendement net médian des trois horizons et on applique l’horizon central. Sans candidat, on reste liquide. **Cette sélection glissante perd 17,1 % composés de B3 à B6.**

Le contrôle principal fige le choix après B4 pour deux blocs. Le portage gagne 38,9 % en apprentissage, contre 46,4 % pour portage + retour court. Il l’emporte par sa médiane de 38,9 % contre 16,4 %. Le contrôle donne −14,3 % puis −0,6 %. Son Sharpe annualisé passe de 1,23 à −0,85. Sa baisse maximale aux clôtures quotidiennes atteint 38,4 % en apprentissage et 26,8 % en contrôle. Pendant le contrôle, le financement apporte 11,15 points et les frais coûtent 1,73 point en somme simple. Les pertes de prix absorbent le portage.

## Résultats par bloc

Rendements nets composés en %, horizon central. Net, SR et SR corrigé portent sur les six blocs. Les lignes inverses ont été ajoutées **après** lecture du contrôle initial et exclues de la sélection. Leur contrôle est descriptif. Le plus haut rendement observé toutes variantes confondues, +47,3 % pour l’inverse de l’avance BTC sur 6 h, tombe à −13,1 % sur B5–B6. Son Sharpe corrigé vaut −2,48.

|Signal|B1|B2|B3|B4|B5|B6|B1–4|B5–6|Net|SR|SR corrigé|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|Tendance|12.3|20.1|-27.3|1.8|-16.1|17.1|-0.2|-1.8|-2.1|0.27|-4.35|
|Force relative|2.6|5.8|-28.7|0.5|-9.7|11.0|-22.3|0.2|-22.1|-0.46|-5.18|
|Retour court|0.9|35.6|10.1|-14.0|3.8|-16.9|29.4|-13.8|11.6|0.58|-2.87|
|Cassure|-3.8|-15.1|-1.1|7.7|-6.2|4.7|-13.0|-1.8|-14.6|-0.37|-3.69|
|Portage|13.8|11.6|-2.7|12.5|-14.3|-0.6|38.9|-14.8|18.4|0.72|-2.00|
|Flux acheteur|-6.0|-10.3|2.2|-5.1|-3.1|-3.5|-18.3|-6.5|-23.6|-1.42|-4.78|
|Pic de volume|-2.4|-24.3|0.7|-19.8|2.4|-15.2|-40.4|-13.2|-48.2|-1.75|-5.93|
|Faible volatilité|-13.0|-23.2|1.2|13.6|-6.5|1.1|-23.2|-5.5|-27.4|-0.63|-4.74|
|Avance BTC|22.2|-2.4|-15.5|12.5|-6.3|11.0|13.3|4.0|17.9|0.73|-2.52|
|Force sous régime|-0.1|19.5|-26.3|-5.8|-3.8|7.6|-17.2|3.5|-14.3|-0.35|-5.66|
|Retour moyen|-9.6|-16.4|23.1|-4.0|8.4|-12.6|-10.8|-5.2|-15.4|-0.21|-4.83|
|Portage + retour court|8.1|39.9|6.9|-9.5|-8.0|-15.8|46.4|-22.5|13.5|0.61|-2.43|
|Force + cassure + flux|-0.9|-11.4|-10.4|3.2|-7.0|6.2|-18.9|-1.2|-19.9|-0.55|-4.37|
|Portage + faible vol.|-5.4|-8.4|1.5|17.8|-14.0|-1.7|3.7|-15.5|-12.4|-0.19|-4.30|
|Portage + retour moyen|-0.1|1.6|16.2|0.1|-2.4|-13.7|17.9|-15.8|-0.7|0.25|-3.27|
|Inverse · Tendance|-19.6|-27.8|28.6|-8.0|13.4|-20.2|-31.3|-9.5|-37.8|-0.77|-5.26|
|Inverse · Force relative|-7.2|-15.5|30.4|-6.6|5.9|-14.4|-4.5|-9.4|-13.4|-0.16|-4.79|
|Inverse · Retour court|-8.6|-34.5|-20.2|6.3|-11.9|10.4|-49.2|-2.7|-50.6|-1.87|-5.37|
|Inverse · Cassure|-1.6|9.6|-4.9|-12.0|2.3|-9.0|-9.8|-6.8|-15.9|-0.43|-3.83|
|Inverse · Portage|-14.4|-28.5|-18.2|-14.9|12.6|-8.0|-57.4|3.6|-55.9|-0.88|-3.57|
|Inverse · Flux acheteur|-1.1|2.9|-9.0|-2.0|-3.8|-3.3|-9.1|-7.0|-15.5|-0.84|-4.23|
|Inverse · Pic de volume|-3.2|19.2|-10.1|15.8|-8.3|10.7|20.1|1.5|21.8|0.84|-3.53|
|Inverse · Faible volatilité|12.0|18.9|-5.5|-15.9|4.7|-4.2|5.8|0.3|6.1|0.43|-3.72|
|Inverse · Avance BTC|-27.8|-5.5|10.1|-17.6|1.4|-18.1|-38.1|-16.9|-48.6|-1.63|-4.88|
|Inverse · Force sous régime|-2.2|-23.9|28.2|4.1|0.4|-10.6|-0.6|-10.2|-10.7|-0.20|-5.39|
|Inverse · Retour moyen|5.8|7.1|-24.6|-1.3|-11.4|8.7|-15.6|-3.7|-18.7|-0.32|-5.00|
|Inverse · Portage + retour court|-14.2|-37.7|-21.9|1.4|0.6|9.7|-57.6|10.4|-53.2|-1.48|-4.51|
|Inverse · Force + cassure + flux|-5.5|3.2|4.3|-9.2|2.2|-11.0|-7.6|-9.0|-16.0|-0.39|-4.24|
|Inverse · Portage + faible vol.|2.2|3.5|-5.6|-18.5|12.4|-1.3|-18.5|11.0|-9.6|-0.10|-4.23|
|Inverse · Portage + retour moyen|-4.4|-11.0|-21.7|-4.4|-1.3|11.0|-36.3|9.5|-30.2|-0.73|-4.19|

## Sensibilité aux horizons

Rendements nets cumulés en %. La dernière colonne applique les filtres d’apprentissage. Les inverses restent hors concours même s’ils passent ces filtres.

|Signal|Appr. ×½|×1|×2|Contrôle ×½|×1|×2|Admis B1–4|
|---|---:|---:|---:|---:|---:|---:|---:|
|Tendance|-14.4|-0.2|23.6|3.7|-1.8|8.2|non|
|Force relative|-23.9|-22.3|-2.9|-1.5|0.2|12.7|non|
|Retour court|-10.5|29.4|-15.1|-12.8|-13.8|-25.3|non|
|Cassure|-22.9|-13.0|-27.9|3.5|-1.8|8.2|non|
|Portage|49.8|38.9|9.7|-9.3|-14.8|-22.3|oui|
|Flux acheteur|2.1|-18.3|-22.2|9.1|-6.5|3.7|non|
|Pic de volume|-24.4|-40.4|-40.3|-17.3|-13.2|-1.4|non|
|Faible volatilité|-23.2|-23.2|-23.2|-5.5|-5.5|-5.5|non|
|Avance BTC|-57.7|13.3|6.1|-0.5|4.0|10.1|non|
|Force sous régime|-16.5|-17.2|-10.2|3.2|3.5|14.2|non|
|Retour moyen|-22.2|-10.8|-14.8|-18.3|-5.2|-18.4|non|
|Portage + retour court|16.4|46.4|1.9|-17.0|-22.5|-33.4|oui|
|Force + cassure + flux|-13.6|-18.9|-22.4|7.1|-1.2|10.1|non|
|Portage + faible vol.|11.5|3.7|-1.8|-13.3|-15.5|-18.5|non|
|Portage + retour moyen|11.2|17.9|3.1|-18.8|-15.8|-24.8|oui|
|Inverse · Tendance|-27.3|-31.3|-44.0|-17.0|-9.5|-16.1|non|
|Inverse · Force relative|-8.3|-4.5|-21.0|-9.9|-9.4|-17.7|non|
|Inverse · Retour court|-25.0|-49.2|-23.6|-3.5|-2.7|12.3|non|
|Inverse · Cassure|-2.0|-9.8|11.9|-13.2|-6.8|-14.0|non|
|Inverse · Portage|-63.7|-57.4|-41.6|-4.3|3.6|16.6|non|
|Inverse · Flux acheteur|-27.9|-9.1|-4.8|-21.1|-7.0|-15.9|non|
|Inverse · Pic de volume|-4.2|20.1|12.9|4.5|1.5|-11.2|non|
|Inverse · Faible volatilité|5.8|5.8|5.8|0.3|0.3|0.3|non|
|Inverse · Avance BTC|69.5|-38.1|-31.4|-13.1|-16.9|-21.8|non|
|Inverse · Force sous régime|-5.7|-0.6|-6.9|-9.6|-10.2|-17.8|non|
|Inverse · Retour moyen|-10.1|-15.6|-6.1|9.6|-3.7|14.8|non|
|Inverse · Portage + retour court|-47.1|-57.6|-38.7|3.2|10.4|29.1|non|
|Inverse · Force + cassure + flux|-16.4|-7.6|-2.5|-17.4|-9.0|-17.1|non|
|Inverse · Portage + faible vol.|-25.6|-18.5|-14.0|7.3|11.0|15.6|non|
|Inverse · Portage + retour moyen|-35.5|-36.3|-21.6|11.1|9.5|25.3|non|

## Construction et exécution

- À la clôture i, parmi les contrats avec 720 clôtures horaires positives consécutives, on classe par volume USDT cumulé de i−167 à i inclus. On conserve les 40 premiers à volume positif, avec départage par ordre des symboles dans m. L’univers se limite aux fichiers fournis, sans garantie de couverture de toute la cote Binance.
- À l’échelle centrale, la tendance moyenne les rendements logarithmiques à 48, 168 et 336 h, divisés par la racine de l’horizon et la moyenne quadratique des rendements logarithmiques horaires sur 168 h. La force relative standardise cette tendance entre contrats. Les retours court et moyen prennent le signe opposé du rendement ajusté du risque à 12 et 168 h. La cassure mesure la position de la clôture dans le canal haut-bas sur 168 h.
- Le portage prend l’opposé de la somme des taux sur 168 h. Le flux mesure deux fois la part acheteuse moins un sur 12 h. Le pic de volume vend les volumes anormaux selon −log(1 + 14 × volume 12 h / volume 168 h). La faible volatilité prend l’opposé du logarithme du risque horaire.
- L’avance BTC applique aux autres contrats le rendement ajusté du BTC sur 12 h, sans exposition directe au BTC. Le filtre de régime active la force relative si BTC monte sur 168 h. Ces tests mesurent une exposition directionnelle ou conditionnelle et ne démontrent aucune causalité.
- Les scores relatifs sont centrés et réduits entre contrats puis bornés à ±2,5. La tendance et l’avance BTC conservent leur direction et sont bornées. Les combinaisons font la moyenne à poids égaux. Les multiplicateurs divisent ou doublent les horizons du signal, avec risque, éligibilité et cadence fixes. Le plus long recul est de 672 h.
- Décision chaque jour après la bougie de 23 h UTC, entrée à l’ouverture de 0 h, conservation des quantités pendant 24 h. Poids = score / max(somme des valeurs absolues, 0,25 × effectif). Exposition brute cible au plus égale au capital, sans neutralisation supplémentaire. Les frais de 0,06 % s’appliquent aux variations de notionnel après dérive des poids, entrée et liquidation à chaque frontière comprises.
- Le financement est débité aux longs si le taux est positif, sur la base de l’ouverture horaire faute de prix de marque. L’échéance à l’ouverture appartient à la position sortante. Aucun trou de cotation constaté sur les journées éligibles simulées. En cas de retrait, le simulateur prévoit une sortie à la dernière clôture disponible. Pas de glissement supplémentaire, de marge de maintenance ou de liquidation intrajournalière. Les résultats dépendent de cette construction du portefeuille.

## Incertitude et reproduction

45 essais initiaux et 45 inverses exploratoires. Les trois variantes de faible volatilité sont identiques dans chaque sens, donc 86 configurations distinctes au plus. Par prudence la correction compte les 90. Le Sharpe est la moyenne des rendements quotidiens nets divisée par leur écart-type, multipliée par √365, taux sans risque nul. Le SR corrigé est une **borne inférieure simultanée** à 95 % approximative, SR − 3,261 × erreur type. Le seuil unilatéral de Bonferroni utilise 0,05/90. L’erreur type utilise la fonction d’influence du Sharpe et une variance de Newey–West à sept retards. Sur 244 jours avec mouvements extrêmes, cette approximation reste fragile. La correction ne rétablit pas l’indépendance d’un contrôle déjà consulté.

Depuis la racine, exécuter `node --check js/signaux.js`, `node --check etude/recherche.mjs`, puis `node etude/recherche.mjs` sous Node 26. Le script attend le marqueur de fin, vérifie les scores et imprime les tableaux. Sur trois dates, il compare l’historique complet à 750 h, puis altère toutes les valeurs après i sur un extrait contenant 48 h futures. Le score actif, le témoin signé non constant et les trois grilles restent identiques. Le calcul actif prend moins de 0,1 ms au 99e centile sur 1 000 appels locaux. L’étude prend moins d’une seconde après chargement du marqueur.

POUR CLAUDE : traiter les scores tous nuls comme une cible liquide, sans division par zéro. Garder le portage signé comme témoin rejeté pour le rejeu éventuel.
