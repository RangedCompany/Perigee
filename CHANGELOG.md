# Historique

## Équilibrage v4

- Les nouveaux univers adoptent les coûts planétaires et technologiques de GestOgame V1.2, ainsi que ses coefficients de production et de stockage. Les sauvegardes v1 à v3 continuent avec leurs versions de règles.
- Cinq installations planétaires deviennent constructibles. L’Atelier de microfabrication accélère les travaux et le Complexe d’extension du terrain ajoute des parcelles. Les trois autres affichent leur débouché prévu.
- Les coûts et soutes du Cargo de transfert et du Vaisseau de colonisation, ainsi que le coût et la puissance du Satellite solaire, suivent le classeur.

## Barre de commandement

- Raccourcis vers le journal et la carte des systèmes sous les réserves de chaque vue d’un univers.
- Indicateur des mouvements en cours avec accès direct à la flotte.
- Espionnage et préparation d’un trajet depuis les lignes de la Galaxie.
- Satellite solaire bon marché et destructible en raid.
- Rivaux autonomes qui développent leur colonie et lancent leurs patrouilles. Nombre, difficulté et attaques configurables au départ.

## File de recherche et affichage des montants

- File de dix recherches par univers, prérequis évalués dans l’ordre prévu, progression sur les vignettes et raccourcis de mise en file.
- Financement au départ, retrait des ordres en attente et reprise hors ligne.
- Taux de production arrondis à l’unité, montants compacts jusqu’à deux décimales et réserves exactes dans les infobulles.

## Chantier spatial et flotte v1

- Chantier constructible et trois vaisseaux civils illustrés. File de dix lots prépayés par colonie, avec progression, annulation et remboursement.
- Flotte à quai, plan de vol depuis la galaxie, coût en volatils, fret, créneaux, rappel et journal des missions.
- Reconnaissance, transport, stationnement et fondation d’avant-postes. Migration des parties existantes et règlement hors ligne par le Worker.

## Libellés et direction artistique

- Noms fonctionnels et rôle visible sur les vignettes des bâtiments et des recherches. Les débouchés futurs sont signalés dans la galerie de recherche.
- Vocabulaire et règles de présentation consignés dans la [direction artistique](ART_DIRECTION.md).

## Recherche v1

- Institut des sciences, catalogue de 16 technologies originales, fiches illustrées et liens entre prérequis et débouchés.
- Recherche commune à l’univers, paiement local, annulation, historique et reprise hors ligne.
- Bonus de fusion, de démolition et de production minière, instituts en réseau et seuil gravimétrique.

## Équilibrage économique v3

- Coefficients de coûts harmonisés pour les nouveaux univers. Les parties v1 et v2 gardent leur économie et leurs chantiers.
- Calcul exact partagé par les devis, la file, le débit et les plafonds de stockage. Trois formules disponibles pour les futurs registres.
- Audit et simulations du niveau 1 au niveau 100 dans le [rapport d’équilibrage](docs/equilibrage-v3.md).

## Galeries de bâtiments

- La vignette du chantier actif affiche sa progression, le temps restant et le niveau visé. Les raccourcis lancent une construction ou l’ajoutent à la file.
- Les trois bastions spécialisés sont placés sous les mines correspondantes.
- Panorama de la colonie et vignettes dans Ressources, Installations et Rendements. La sélection ouvre une fiche agrandie au-dessus de la galerie.
- Coûts, délais, effets, construction, démolition et réglages accessibles depuis les fiches. Fermeture par le bouton ou avec Échap.
- Illustrations originales du plateau de la colonie, d’Aster et de l’ancien bastion logistique.

## Fiches compactes et stockage

- Miniatures de 58 × 34 pixels et file de dix chantiers sur deux rangées à 1280 × 720.
- Capacité des bastions doublée à chaque niveau et messages ciblés quand un chantier dépasse le plafond.
- Montants abrégés dans les vues compactes, avec les valeurs exactes au survol.

## Illustrations et fusion

- Sections Mines, Bastions et Énergie. File placée en bas des vues de développement.
- Neuf illustrations originales et miniatures WebP.
- Réacteur de fusion alimenté en volatils, consommation nette visible et intégrée aux prévisions de la file.

## Réserves et démolition

- Détail des réserves au survol ou au clavier, avec débit par heure et minute, capacité et délai de remplissage.
- Un bastion par ressource. Les anciens bastions polyvalents déjà construits ou planifiés restent utilisables.
- Démolition d’un niveau via la file, avec coût et délai annoncés.
- Les curseurs sont regroupés dans Rendements, accessible à côté de Ressources.

## File et galaxie

- File de construction par colonie avec dix places, coût total, prévision de pénurie et reprise automatique.
- Vue Galaxie avec navigation par flèches ou coordonnées et accès au système de la planète active.
- Panneau des planètes à droite avec sélection et emplacements réservés aux futures colonies.

## Règles v2

- Préréglages Classique ×1 et Hubble FR. L’économie accélère la production et les chantiers des nouveaux univers.
- Départ standard à 500 alliages, 500 silices, zéro volatil et 163 parcelles avant bonus.
- Vues Ressources, Installations et Rendements, pictogrammes de ressources, gains utiles et avertissements de déficit énergétique.
- Les univers v1 conservent leurs règles et leurs échéances.

## 0.1.0 · 2 décembre 2026

- Premier parcours jouable avec Aster, six bâtiments, un chantier et un journal.
- Monorepo TypeScript sur Node.js LTS, client React/Vite, API REST et WebSocket Fastify, SQLite avec Drizzle.
- Horloge, file chronologique, Worker Thread propriétaire de la simulation, rattrapage et curseurs de production.
- Règles exactes à fractions BigInt et données versionnées. Migration SQLite 002 pour les curseurs.
- Scripts Windows d’installation, de lancement, d’arrêt et de sauvegarde. Corpus documentaire, manifeste graphique et tests Vitest/Playwright.
