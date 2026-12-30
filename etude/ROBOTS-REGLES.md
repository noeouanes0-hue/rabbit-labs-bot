# Robots à règles sur perpétuels Binance

**Deux candidats à examiner, un troisième très spéculatif.** Aucune preuve de stabilité hors échantillon. Le panier long perd 62,61 % et BTC 46,59 %. Cette année favorise mécaniquement les ventes. Les douze calendriers utilisent presque les mêmes cours.

## Classement figé

Rendements nets en %, composés sur la période disponible. Les retraits sont séparés. La phase exportée décide pour 0 h et 12 h UTC, sans chercher la meilleure heure.

|Rang et règle|Phase exportée|Médiane|Min à max|Sans meilleur contrat|Sans meilleur mois|Frais doublés|Baisse max médiane|
|---|---:|---:|---:|---:|---:|---:|---:|
|1. Baissier 30|70,41|93,26|70,41 à 109,92|81,77|44,03|78,69|26,29|
|2. Différentiel 2|16,60|17,34|16,16 à 19,16|3,89|9,72|11,89|16,50|
|3. Panique 0.85|17,57|8,26|1,79 à 19,98|7,02|0,91|7,27|11,02|

1. **Baissier 30** vend à poids égaux les 20 contrats les plus échangés lorsque BTC a baissé en 720 h. Sinon, il reste liquide. Mon premier choix pour la marge conservée après retrait de novembre, meilleur mois des douze phases. Les fenêtres de 14 et 60 jours gagnent aussi. Quatre blocs positifs, mais B6 rapporte à lui seul 51,62 % en médiane. La vente permanente du panier gagne déjà 45,86 %. Une reprise brutale ou une année haussière mettrait sérieusement cette règle à l'épreuve.
2. **Différentiel 2** achète pour 50 % du capital les 2 × ⌊N/3⌋ contrats les moins échangés hors BTC et ETH, et vend BTC et ETH pour 25 % chacun. N désigne le nombre de contrats éligibles hors ces deux références. Cinq blocs positifs et le plus petit écart entre heures. Le risque dominant est la jambe BTC, meilleur contributeur partout. Les deux tailles voisines deviennent déficitaires sans leur meilleur contrat. L'équilibre des notionnels ne neutralise ni les sensibilités au marché ni la présence de sous-jacents boursiers.
3. **Panique 0.85** achète le panier de 20 si plus de 85 % des contrats hors BTC et ETH ont perdu plus de 2 % en 12 h. Je doute de sa répétabilité. La phase exportée ne cumule que 60 heures en position, trois blocs ont une médiane nulle et le seuil voisin de 70 % perd 9,03 %. Sans le meilleur mois, seules huit phases gagnent. À garder comme hypothèse sur les chocs collectifs.

Les trois gagnent 12 fois sur 12 au tarif de base, sans le meilleur contrat et à frais doubles. Les deux premiers gagnent également 12 fois sans le meilleur mois. Classement qualitatif après observation selon les retraits, les phases, les blocs et les paramètres voisins. Un seul représentant par famille. **50 essais** dont 37 initiaux avec deux témoins, puis 13 exploratoires à partir de « Vente panier » après lecture des résultats baissiers. Les deux premiers finalistes viennent de cette seconde série. Soit 600 trajectoires de base, 600 exclusions de contrat et 36 simulations à frais doubles, sans compter les répétitions de vérification. Pas de correction statistique, ni de bloc indépendant dans cette sélection.

## Protocole reproductible

- Depuis la racine, lancer `node etude/robots-regles.mjs` ou `node etude/robots-regles.mjs --finalistes --detail` pour voir notamment les exclusions par phase. Node 26.13, environ 23 s pour l'ensemble. Le module exporte uniquement `robots`. Chaque cible reconstruit sa dernière décision à partir de l'horodatage UTC, sans mémoire. Le test vérifie les poids et la concordance avec les décisions précalculées. Sur les 8 759 instants par finaliste, moins de 0,2 ms au maximum lors du contrôle ciblé. Vérification supplémentaire sur historiques tronqués à i pour les cibles non nulles échantillonnées toutes les 17 h, avec 243, 514 et 3 comparaisons identiques respectivement.
- `charger()` sur annee, 110 contrats, du 28 décembre 2025 à 11 h au 28 décembre 2026 à 10 h UTC inclus. Les débuts des six blocs de 1 460 h sont le 28/12 à 11 h, le 27/02 à 07 h, le 29/04 à 03 h, le 28/06 à 23 h, le 28/08 à 19 h et le 28/10 à 15 h. Capital continu, sans remise à zéro. La médiane de chaque colonne est calculée séparément.
- Douze départs aux indices 25 à 36, donc de 0 à 11 h UTC le 29 décembre. Décision toutes les 12 h à partir du départ, puis rééquilibrage horaire aux mêmes poids après dérive. Les signaux longs attendent leur historique. Session et Échéance sont recalculés chaque heure à heure UTC fixe, donc seul le démarrage varie pour eux. Le stop est surveillé chaque heure. Les décalages déplacent réellement toute la grille de décision des finalistes.
- Volume positif à la décision et 24 h avant. Classement par somme de v sur les 24 dernières bougies. Le volume sert d'approximation de taille, faute de capitalisations. Les 20 premiers forment le panier. L'univers fourni inclut des contrats comme AAPL et MSFT. Les premières cotations visibles après le début sont un indicateur imparfait de lancement. Un volume nul observé annule la cible concernée sans redistribution. Pour l'exécution, une bougie sans transaction est traitée comme indisponible par le moteur, avec règlement d'une position existante à la dernière clôture, frais inclus. Cette approximation des retraits et interruptions ne garantit pas de sortie réelle.
- `rejouer()` exécute à l'ouverture i+1, 0,06 % du notionnel échangé, financement horaire du fichier sur la position sortante, maintien 0,5 %, extrêmes adverses simultanés. Sortie finale facturée à la dernière clôture pour les rendements. Baisse maximale issue du moteur avant cette commission terminale. Aucun glissement supplémentaire. Cibles brutes plafonnées à 1. Les sélections individuelles de chocs, jeunes contrats, compression, résidu et stop limitent chaque ligne à 10 %.
- Pour chaque phase, le meilleur contrat maximise la somme des contributions horaires rapportées au capital précédent, mouvements de prix, frais et financement inclus. Rejeu avec son poids nul sans modifier les signaux ni redistribuer son poids. Le meilleur mois civil UTC maximise le facteur composé, mois partiels compris. On retire son facteur de la chaîne sans modifier les positions des autres mois. La colonne DD indique la baisse maximale, Exp l'exposition brute moyenne et n+ le nombre de départs gagnants.

## Lecture des essais

Krach et Envol jouent le retour après un mouvement de 6 h dépassant le seuil, hors BTC et ETH. Jeunes vend après au moins 24 h de cotation si la clôture manque x jours auparavant, une fois x jours de fichier disponibles. Jour et Session achètent le panier selon le jour ou la tranche de huit heures UTC. Échéance achète pendant l'heure précédant ou suivant 0, 8 et 16 h UTC. Les minutes et les horaires particuliers de chaque contrat ne sont pas résolus par ce test.

Compression exige une amplitude relative moyenne sur 12 h inférieure à 65 % de celle des 56 h précédentes, puis un mouvement absolu en 4 h supérieur à trois fois cette dernière. Le signe +1 suit ce mouvement et −1 le contrarie. Résidu contrarie un écart de plus de cinq points à la moyenne BTC/ETH sur x heures. Rotation oppose les tiers extrêmes de volume selon leur performance moyenne sur 24 h, en continuation ou inversion. Filtre achète le panier si BTC progresse sur x jours. Dispersion prend le sens indiqué quand l'écart interquartile des rendements à 24 h hors BTC et ETH dépasse cinq points.

Stop achète les hausses de plus de 5 % en 12 h, sans plafond de gain. Un plus bas franchissant le seuil de perte depuis l'ouverture d'entrée déclenche la sortie à l'ouverture suivante, sans prix garanti. Réexamen à chaque décision de 12 h. Couverture inverse Différentiel. Fragiles vend les pertes de plus de 20 % sur x jours contre BTC et ETH. Les deux jambes sont réduites proportionnellement sous dix titres. Euphorie inverse Panique sur les hausses. Décrochage vend le panier quand la fraction indiquée est dépassée pour les pertes de plus de 5 % en sept jours hors BTC et ETH. Vente et Baissier testent respectivement la vente simple et conditionnée par BTC.

|Essai|Net|Min|Max|n+|Sans contrat|Sans mois|DD|Exp|B1|B2|B3|B4|B5|B6|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|Krach 0.08|-30.69|-51.30|-13.21|0|-35.21|-36.75|43.95|5.25|6.48|-21.84|6.19|-8.55|2.63|-11.63|
|Krach 0.15|-27.39|-35.67|-4.72|0|-29.34|-30.73|35.43|1.25|2.51|-16.34|2.82|-4.09|0.19|-12.13|
|Envol 0.08|-25.76|-43.44|2.77|1|-32.01|-32.08|43.10|7.45|-4.58|-30.65|0.40|-3.35|5.18|-0.95|
|Envol 0.15|-14.66|-36.65|20.08|1|-22.04|-25.09|36.10|1.99|0.12|-22.39|5.92|0.07|3.13|6.77|
|Jeunes 7|-6.27|-8.08|-4.99|0|-9.67|-9.67|11.66|5.60|3.52|-5.27|0.03|-4.33|-0.20|-0.01|
|Jeunes 30|-16.30|-18.02|-15.25|0|-19.72|-20.78|22.00|26.59|2.79|-11.91|-1.38|-1.99|-4.49|0.35|
|Jeunes 90|-2.20|-3.34|-0.12|0|-8.01|-14.83|28.41|62.17|0.00|-11.59|-5.27|-1.19|5.44|12.39|
|Jour weekend|-33.47|-40.50|-23.33|0|-36.75|-39.00|40.70|28.59|-21.30|-13.92|3.73|-2.94|6.35|-9.56|
|Jour lundi|-15.02|-21.27|-4.17|0|-21.43|-24.21|26.06|14.22|-1.13|13.17|-5.64|-3.60|-5.06|-10.98|
|Jour vendredi|-13.10|-27.71|7.06|1|-16.68|-20.68|37.74|14.29|22.41|-11.02|-8.34|2.08|-0.49|-14.43|
|Session 0|-55.24|-55.24|-55.24|0|-58.36|-55.73|60.04|33.36|-23.61|-4.39|-5.34|-12.24|-10.82|-17.28|
|Session 8|-55.14|-55.51|-54.93|0|-56.91|-60.27|59.85|33.31|-9.02|-20.38|-21.06|19.52|-15.72|-22.12|
|Session 16|-49.00|-49.18|-48.52|0|-53.50|-53.23|56.23|33.34|-15.56|4.17|-15.56|-9.68|-2.92|-21.71|
|Échéance -1|-78.57|-78.58|-78.57|0|-79.70|-78.52|79.01|12.50|-20.25|-22.18|-22.32|-20.62|-23.37|-26.92|
|Échéance 0|-73.69|-74.06|-73.69|0|-74.70|-75.08|74.74|12.50|-28.32|-23.68|-8.68|-10.94|-18.17|-27.73|
|Compression 1|-3.85|-8.98|3.19|3|-5.11|-5.59|7.40|1.57|-0.28|0.42|-1.23|-1.35|0.35|-0.80|
|Compression -1|-0.30|-9.67|6.06|6|-3.19|-4.41|6.75|1.57|-0.06|-0.89|0.66|0.50|-1.79|0.42|
|Résidu 12|-71.01|-85.86|-26.59|0|-75.52|-77.54|78.15|58.53|6.46|-44.87|5.14|-28.19|-4.50|-29.84|
|Résidu 48|-45.19|-62.07|-12.39|0|-50.96|-54.04|58.74|98.90|-6.56|-16.49|-11.83|-3.69|-15.93|-2.59|
|Rotation 1|-36.22|-42.44|-17.00|0|-41.72|-39.56|43.13|99.96|-1.23|-5.71|-14.59|-6.62|-12.45|1.21|
|Rotation -1|-29.08|-44.93|-19.73|0|-33.52|-33.24|33.40|99.96|-9.95|-7.83|1.59|-5.56|-0.41|-13.21|
|Filtre 14|-24.85|-38.82|-9.02|0|-36.34|-37.01|37.61|40.78|-3.67|-12.65|-6.88|8.65|-1.58|-9.92|
|Filtre 30|-0.14|-12.31|18.17|6|-9.00|-19.13|27.45|44.79|-6.32|-12.67|7.44|13.63|-1.22|0.00|
|Filtre 60|3.06|-1.61|24.23|9|-9.25|-14.16|32.73|39.02|0.00|7.99|-2.39|21.39|-6.07|-12.56|
|Dispersion 1|6.91|-21.61|65.03|9|2.71|-7.49|21.63|7.01|3.22|-1.52|-8.46|18.09|9.65|-1.99|
|Dispersion -1|-18.96|-47.22|10.89|1|-21.46|-27.73|32.91|7.01|-5.03|0.76|7.05|-16.73|-11.27|-2.06|
|Stop 0.02|-33.12|-43.40|37.08|3|-40.86|-42.61|43.35|18.11|-8.72|11.67|-12.87|3.02|-11.03|-4.79|
|Stop 0.04|-13.86|-45.68|34.77|3|-33.21|-38.55|41.81|27.09|-10.73|22.15|-21.73|12.34|-9.95|-0.70|
|Couverture 1|-20.82|-24.48|-18.13|0|-22.55|-25.44|27.13|99.97|-5.12|-1.82|-8.40|9.85|-5.36|-10.44|
|Couverture 2|-24.46|-25.58|-23.63|0|-25.67|-29.55|31.05|99.98|-9.68|-6.70|-9.79|11.69|-4.75|-6.86|
|Couverture 3|-14.99|-15.77|-14.29|0|-16.17|-20.81|23.52|99.98|-7.40|-0.33|-8.60|10.21|-2.53|-6.25|
|Fragiles 7|-24.47|-29.98|-13.26|0|-30.68|-28.32|38.75|28.04|-6.31|-8.55|-13.44|0.30|4.96|-2.61|
|Fragiles 30|-12.40|-19.01|-3.85|0|-16.61|-20.33|26.74|72.74|-4.91|-2.34|-8.02|1.08|2.95|-1.40|
|Panique 0.7|-9.03|-20.16|14.33|3|-10.64|-16.38|24.74|5.44|-8.78|2.54|0.64|0.00|-2.55|-2.18|
|Panique 0.85|8.26|1.79|19.98|12|7.02|0.91|11.02|0.96|6.37|0.95|0.00|0.00|0.00|0.28|
|Témoin panier|-62.61|-67.18|-59.35|0|-67.16|-69.33|70.39|99.99|-25.50|-5.78|-20.23|20.58|-6.67|-41.31|
|Témoin BTC|-46.59|-46.86|-46.47|0|-46.59|-57.00|59.37|100.00|-23.00|13.43|-23.11|29.84|3.03|-40.55|
|Vente panier|45.86|34.43|66.13|12|37.97|9.65|45.34|99.99|20.32|-4.09|12.18|-23.15|-1.82|51.62|
|Vente weekend|14.34|-0.33|28.10|11|6.93|-1.70|26.47|28.59|21.43|10.40|-7.70|-0.84|-9.99|4.98|
|Vente tous|8.03|7.22|8.79|12|5.63|-8.65|48.96|99.97|12.05|-17.70|10.63|-16.67|-6.24|35.46|
|Baissier 14|46.44|23.51|74.66|12|40.93|8.49|33.29|55.64|29.12|-12.38|8.89|-12.02|0.09|36.75|
|Baissier 30|93.26|70.41|109.92|12|81.77|44.03|26.29|47.23|14.09|-10.36|25.06|-6.97|6.87|51.62|
|Baissier 60|57.68|47.08|84.70|12|48.16|27.98|19.41|44.75|-1.18|7.38|16.68|-3.87|-0.03|35.85|
|Différentiel 1|4.81|1.31|9.98|12|-7.01|-2.47|15.19|99.97|2.11|-1.20|5.82|-11.72|2.97|7.61|
|Différentiel 2|17.34|16.16|19.16|12|3.89|9.72|16.50|99.98|8.22|5.02|8.80|-12.00|3.20|4.81|
|Différentiel 3|7.96|7.09|8.94|12|-4.55|1.41|15.60|99.98|6.21|-1.01|7.90|-10.34|1.40|4.72|
|Euphorie 0.7|1.64|-16.03|19.82|6|-0.10|-2.91|10.19|2.68|-3.09|3.95|-2.88|0.00|0.18|1.76|
|Euphorie 0.85|1.21|-5.52|11.75|9|0.61|-0.78|4.49|0.55|0.82|0.68|0.00|0.00|0.00|0.00|
|Décrochage 0.5|23.14|1.90|34.34|12|17.13|-1.20|33.70|28.52|28.69|-3.28|-5.51|-7.91|-3.06|16.49|
|Décrochage 0.7|-3.31|-18.45|7.52|3|-8.69|-15.32|32.69|12.71|23.56|-6.02|-12.47|0.00|-6.33|0.86|

POUR CLAUDE : rien
