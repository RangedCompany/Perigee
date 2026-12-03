# Tests

Depuis la racine du monorepo avec Node.js 24 ou 26 LTS, après `npm ci`.

```text
npm run typecheck
npm test
npm run build
npm run test:e2e
```

Vitest couvre le registre, les vecteurs de coûts jusqu’au niveau 100, l’énergie, les coefficients, les accélérations ×1, ×10, ×100 et ×1000, les fractions, l’horloge et la persistance SQLite. L’horloge injectable permet de vérifier les échéances sans attente réelle. Les tests de migration reconstruisent un schéma précédent à partir d’un jeu de données de référence.

Pour la v4, Vitest vérifie les seuils de recherche et d’énergie des installations, l’accélération de la construction et de la fabrication, l’achèvement d’une extension après reprise, le lancement d’un chantier sur une parcelle ajoutée et le blocage d’une démolition qui retirerait des parcelles occupées. Playwright vérifie les rôles et les seuils dans la galerie des installations.

Playwright utilise Chrome installé sur le poste, avec `PERIGEE_BROWSER=msedge` disponible pour Edge. Il démarre Fastify sur 18765 avec une base isolée sous `.build/`. Le premier parcours crée la partie, annule un chantier, le relance, le termine et retrouve son journal après rechargement. Le second contrôle le profil personnalisé, l’absence de console, le refus par REST et la notification WebSocket lors de l’avancement. Le troisième vérifie qu’une paire d’ordres concurrents ne débite qu’un seul chantier.

Les règles v1 disposent de leur propre jeu de tests. Les calculateurs externes consultés servent au relevé des capacités de comparaison. Leurs résultats ne constituent pas les valeurs attendues de Périgée.

Les scénarios v2 couvrent aussi la sélection Hubble, le départ à 500/500/0, le maintien des règles d’une partie v1, la construction en déficit, le réglage de la production et les vues séparées de développement.

Les tests v3 couvrent les trois formules de coût, l’arrondi avant cumul, le contrôle des niveaux et quantités, les grands nombres et les prix de niveau 1 et 2 de tous les bâtiments. Pour les règles v2 et v3, un test relit un chantier mis en file après redémarrage, compare le prix affiché au débit puis vérifie que le remboursement et la relance d’un ordre périmé ne prélèvent ou ne remboursent aucune ressource deux fois.

La file est vérifiée à dix ordres. Les tests comparent le total exact, le débit différé, le retrait sans remboursement d’un ordre non payé et le réveil hors ligne dès que les ressources suffisent. Le navigateur vérifie la navigation par coordonnées et le retour de la dernière galaxie et du dernier système aux premiers.

Les nouveaux essais couvrent les fractions par minute, la saturation à débit nul ou positif, la capacité isolée de chaque bâtiment de stockage, le remboursement d’une démolition annulée et la conservation des réserves au-delà d’un plafond réduit. Le navigateur vérifie l’infobulle, les trois bâtiments de stockage, la démolition depuis la fiche et les curseurs regroupés dans Rendements.

Les tests de fusion vérifient l’épuisement exact du carburant, la puissance soutenable à stock nul et la prévision d’une pénurie pour un chantier en attente. Playwright vérifie l’ordre des sections, la position fixe de la section Mines après ajout d’ordres et l’affichage du coût horaire en volatils.

Playwright vérifie aussi le chargement du panorama, la sélection d’une vignette, l’illustration agrandie, la fermeture avec retour du focus et la hauteur de la page Ressources à 1280 × 720 avec les dix chantiers affichés. Les tests de stockage couvrent tous les niveaux, les coefficients personnalisés et la capacité d’un bâtiment de stockage encore en file.

Playwright contrôle la construction rapide, la mise en file, les bâtiments de stockage sous les mines et la progression visible après une avance de l’horloge puis un rechargement. Une démolition affiche sa propre progression jusqu’à l’achèvement.

Playwright vérifie que la progression ne masque pas le libellé et que les rôles des bâtiments et les débouchés prévus des recherches sont visibles et exposés aux lecteurs d’écran.

Playwright contrôle aussi les hachures quand les réserves sont insuffisantes, l’ajout sans débit et le démarrage du chantier dès que les ressources sont disponibles.

Pour la recherche, Vitest vérifie le débit et le remboursement uniques, le règlement hors ligne, l’éligibilité des laboratoires distants, l’application du bonus à l’échéance, le seuil de puissance et le prix des démolitions. Playwright construit le laboratoire, ouvre la fiche illustrée de l’Optique laser, annule et relance l’étude, puis retrouve son achèvement après rechargement.

Vitest vérifie aussi la limite de dix études, les dépendances en file, les retraits sans débit et le réveil hors ligne dès que les réserves suffisent. Playwright programme les deux niveaux d’Optique laser, puis la Démolition ionique, et vérifie la même file dans Recherche et dans la Vue orbitale. Les contrôles d’affichage couvrent les taux entiers et un stock abrégé en `1.05M` avec sa valeur exacte au survol.

Pour le chantier spatial et la flotte, Vitest vérifie le décalage d’un lot après remboursement, la coexistence des files, le rejeu sans nouveau débit, la disponibilité des vaisseaux et des créneaux, le rappel, deux colonisations concurrentes à la même échéance, la livraison partielle, le stationnement et la reprise après une erreur SQLite. Playwright construit le chantier, vérifie ses visuels, fabrique un éclaireur, trace sa route depuis la galaxie, lance son rappel et retrouve son retour après rechargement. Le parcours capture le chantier sur ordinateur et la flotte à 390 pixels de large.

Le parcours de flotte vérifie aussi la position de la barre de raccourcis sous les réserves, les liens vers le journal et la galaxie, et la mise à jour des mouvements entre les vues Ressources et Flotte.

Vitest vérifie le développement des rivaux avec leurs stocks, le départ d’un raid sans intervention du joueur, la destruction des satellites à l’échéance et la baisse d’énergie après reprise. Playwright vérifie les réglages de création, la fabrication d’un satellite et la lecture d’un rapport d’espionnage lancé depuis la Galaxie.

La validation initiale sous Windows a aussi vérifié l’ouverture depuis `START.bat`, la copie SQLite pendant une partie, l’arrêt, la restauration dans une base de test et la reprise d’un chantier avec ses coûts et réserves.
