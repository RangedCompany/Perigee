# Formules de Périgée

Le [registre versionné](packages/game-data/index.ts) définit les règles de Périgée. Les effets des coefficients et les valeurs de départ documentées sont recensés dans [SOURCES.md](SOURCES.md).

| Calcul | Équation | Conditions et arrondi |
|---|---|---|
| Coût de niveau | Pour chaque ressource, plancher de `coût initial × croissance^(niveau − 1) × coefficient de coût × surcharge de coût`. | La v3 utilise une croissance commune par bâtiment constructible. Les registres historiques peuvent la préciser par ressource. |
| Coût avancé | Même formule, avec un facteur `niveau` avant l’arrondi. | Le calculateur le prend en charge pour les futurs systèmes. |
| Coût par quantité | `coût unitaire arrondi × quantité`. | Le prix unitaire inclut les coefficients applicables avant l’arrondi. La quantité est un entier positif. |
| Coût cumulé | Somme des prix arrondis du niveau actuel plus un au niveau cible inclus. | Une amélioration n’ajoute aucun coût lorsque la cible égale le niveau actuel. |
| Durée | `base en ms × (5/4)^(niveau − 1) / (G × vitesse économique × vitesse de construction × surcharge de vitesse × (1 + atelier/4))`. | En v1, le facteur économique est omis pour le chantier. Plafond à l’entier supérieur, minimum 1 ms. L’atelier pris en compte est celui du lancement. |
| Production industrielle | `base du bâtiment × niveau × (11/10)^max(0,niveau − 1) × rendement × surcharge de production × climat`. | Le climat vaut `1 + max(0, −température)/200` pour les volatils et 1 pour les autres ressources. |
| Énergie produite | `(base + somme(puissance × niveau × rendement × surcharge de production × (1 + 1/(5 × position)))) × coefficient de sortie`. | Puissance et position sont appliquées aux producteurs d’énergie. |
| Demande d’énergie | `somme(demande du bâtiment × niveau × rendement) × coefficient de demande`. | Le rendement demandé est un entier de 0 à 100 %, converti en fraction. |
| Efficacité | `min(1, énergie produite / demande)`. | Demande nulle donne 1. L’efficacité s’applique à l’industrie. |
| Production horaire | `(base de la colonie + industrie × efficacité) × G × vitesse économique × coefficient de la ressource`. | Les fractions restent exactes dans le moteur. Affichage à l’entier inférieur. |
| Capacité | `plancher((base × 2^niveau_du_stockage_spécialisé + bonus_du_stockage_polyvalent) × coefficient_de_stockage)`. | La capacité de chaque ressource couvre au minimum le coût du prochain niveau de son propre bâtiment de stockage dans cette ressource. La production s’arrête au plafond. Le remboursement d’un chantier peut le dépasser. |
| Stock | `min(capacité, stock + taux horaire × durée_ms / 3 600 000)`. | Si le stock est déjà au-dessus du plafond, il est conservé. Chaque événement fixe une nouvelle borne d’intégration. |
| Temps simulé | `temps courant + délai mural admissible × accélération temporaire + avance manuelle`. | Pause bloque le temps mural. L’avance manuelle fonctionne en pause. Le délai hors ligne est limité avant application de l’accélération. |

La fonderie coûte 95 alliages et 30 silices au niveau 1, puis 142 et 45 au niveau 2 en v3. Les parties v1 et v2 paient 142 et 48 au niveau 2. Sa première construction dure 36 s à ×1, 3,6 s à ×10, 360 ms à ×100 et 36 ms à ×1000 avec les autres coefficients neutres. Les [résultats de l’équilibrage v3](docs/equilibrage-v3.md) récapitulent les coefficients par bâtiment.

### Économie v4

- À partir de la v4, la fonderie coûte 60 alliages et 15 silices au niveau 1, puis 90 et 22 au niveau 2.
- Les mines, la centrale solaire et la demande énergétique utilisent la croissance `(11/10)^niveau`. La puissance solaire et la demande de chaque mine sont arrondies avant modulation du rendement. L’alliage reçoit des bonus de position de 17/23/35/23/17 % de la position 6 à 10. La silice reçoit 40/30/22,5 % aux positions 1 à 3. Ces bonus portent sur la production de base et minière. Les volatils utilisent le facteur climatique `max(0, 360 − température) / 250`. La simulation intègre les débits de ressources sous forme de fractions exactes.
- La capacité nominale vaut `5 000 × plancher(2,5 × exp(20 × niveau / 33))`. Les valeurs sont préarrondies pour les niveaux 0 à 100. Le coefficient de stockage et le minimum finançant le niveau suivant s’appliquent comme dans les versions précédentes.
- Le réacteur produit `plancher(30 × niveau × (1,05 + 0,01 × niveau d’Optimisation de la fusion)^niveau)`, avant modulation. La consommation nominale utilise `10 × niveau × (11/10)^niveau` avec intégration fractionnaire.
- Les parcelles ajoutées valent `plancher(11 × niveau du Complexe d’extension du terrain / 2)`. Le dock est orbital. L’Atelier de microfabrication divise la durée des constructions et fabrications par `2^niveau`.
- L’énergie nette minimale au lancement de l’extension et du dock est calculée comme un seuil de niveau, à partir de 1 000 et 50 respectivement. Elle est vérifiée à la réservation et au démarrage sans débit d’énergie.
- En recherche v2, le Contrôle de la gravité exige `300 000 × 3^(niveau − 1)` d’énergie nette et l’Optimisation minière ajoute par niveau 1 %, 0,66 % et 0,33 % à la production des mines. Le satellite fournit `max(0, plancher((température + 140) / 6))` unités de puissance.

La fiche affiche le gain nominal du prochain niveau, à rendement réglé et avec énergie suffisante. Si l’amélioration dégrade le bilan et le laisse en déficit, la fiche affiche le déficit total prévu, arrondi par excès au dixième. L’avertissement est distinct du seuil d’énergie exigé par certaines installations.

Une démolition vers le niveau `n` reprend la formule de coût au niveau cible, y compris l’exposant −1 pour revenir au niveau 0. Le Démolition ionique réduit le prix de 3 % par niveau avant l’arrondi, jusqu’à 60 %. La durée repose sur le niveau démonté.

Le délai de remplissage est le plafond de `(capacité − stock exact) × 3 600 000 / production horaire` en millisecondes simulées. Il vaut zéro quand la réserve atteint le plafond. Un débit nul donne un délai indéterminé lorsque la réserve manque de ressources. L’interface arrondit les taux à l’unité la plus proche, avec les demi-unités à l’entier de valeur absolue supérieure. Les taux et délais du moteur conservent leurs fractions exactes.

En v1 à v3, la puissance nominale du réacteur est `30 × niveau × (21/20)^niveau`, modulée par son rendement et les coefficients de production énergétique. Sa consommation horaire est `plafond(10 × niveau × (11/10)^niveau) × rendement × vitesse générale × vitesse économique`. Dans toutes les versions, le moteur soustrait cette consommation à la production de volatils et intègre séparément les périodes avant et après épuisement du stock. À stock nul, il calcule la puissance maximale dont la consommation reste couverte par la production de volatils, en tenant compte de la puissance nécessaire à la station.

## Recherche v1

Chaque ressource coûte `plancher(coût de base × multiplicateur^(niveau − 1))`. La durée est calculée en millisecondes à partir de la somme des trois ressources. La formule est `plafond(3 600 000 × somme / (900 × (1 + niveaux de laboratoire cumulés) × vitesse générale × vitesse de recherche))`, avec un minimum de 1 000 ms.

La prévision déroule les recherches dans l’ordre et applique leurs effets à leurs dates estimées. Elle utilise les bâtiments et les réglages actuels. Le lancement réel recalcule le devis et le délai avec les niveaux, les laboratoires et les réserves alors disponibles.

Le Contrôle de la gravité a un coût de zéro en ressources. Il demande une puissance nette de `plancher(180 000 × 2,6^(niveau − 1))` à l’instant du lancement.

## Flotte v1

- Prix du lot = coût unitaire fixe du modèle × quantité, pour chaque ressource.
- Durée du lot = quantité × `plafond(durée unitaire de base / (niveau du chantier × vitesse générale × vitesse de construction × surcharge de vitesse du chantier × vitesse économique))`. La durée unitaire est en millisecondes. Les règles économiques v1 omettent le facteur économique.
- Distance = `10 + 1 200 × |Δ galaxie| + 10 × |Δ système| + 2 × |Δ position|`. La navigation de la carte boucle aux limites. La distance de vol repose sur les écarts directs.
- Vitesse de groupe = minimum des vitesses des modèles engagés. Chaque modèle reçoit `+10 %` de sa vitesse de base par niveau de sa propulsion. La durée d’une étape est `plafond(distance × 60 000 / (vitesse de groupe × vitesse générale × vitesse pacifique))`, avec un minimum de 1 000 ms.
- Carburant par étape = `plafond(distance × somme(indice carburant × quantité) × coefficient de carburant / 20)`. Le départ débite deux étapes en volatils. Le fret occupe la somme des capacités de soute des vaisseaux engagés.

La durée et le carburant sont calculés au départ et conservés dans la sauvegarde. Un transport livre des quantités entières, dans la limite de la place disponible calculée à partir du stock exact à l’arrivée.

Le satellite ajoute `6 + plancher((température bornée entre −120 et 120 + 120) / 20)` unités de puissance par exemplaire, avant le coefficient de production d’énergie. À l’arrivée d’un raid, la perte vaut le minimum entre le nombre de satellites en orbite et le nombre de patrouilleurs engagés.
