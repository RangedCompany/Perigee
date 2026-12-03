# Schéma SQLite

La migration est appliquée dans une transaction au démarrage. `PRAGMA user_version` conserve le numéro de schéma. Une base plus récente déclenche une erreur explicite. Les versions de schéma et de règles évoluent indépendamment.

| Table | Champs principaux | Contraintes |
|---|---|---|
| `universe` | ID, nom, graine, mode, versions des règles, de la recherche et de la flotte, niveaux de recherche JSON, réglages, horloge | Mode standard ou personnalisé. |
| `colony` | ID, univers, coordonnées, température, diamètre, parcelles, niveaux JSON, fractions de stock JSON, rendements JSON, inventaire de vaisseaux JSON, curseur de production `last_ms` | Coordonnées uniques dans un univers. |
| `event` | ID, univers, colonie, type, échéance en millisecondes, paramètres JSON, état, date de résolution, identifiant de commande facultatif | Un chantier de bâtiment actif par colonie, une recherche active par univers et unicité de l’identifiant de commande par univers. |
| `construction_queue` | Identifiant monotone, colonie, bâtiment | Les ordres non débités sont lus par identifiant. Le curseur `colony.construction_wake_ms` planifie le réveil si la tête attend des réserves. |
| `research_queue` | Identifiant monotone, univers, colonie de départ, technologie | Les ordres non débités sont lus par identifiant dans chaque univers. Le curseur `universe.research_wake_ms` annonce le prochain démarrage finançable. |
| `opponent` | Univers, coordonnées, faction, stocks exacts, niveaux, patrouilleurs, projet et dates de décision | Coordonnées rivales uniques par univers. Les décisions du Worker suivent la date, puis l’identifiant. |

Les éléments de coût et les stocks sont représentés en texte. Les montants fractionnaires sont stockés sous la forme `numérateur/dénominateur`. Les clés étrangères sont activées sur les connexions de simulation. Une résolution ou annulation conserve une ligne d’historique.

La migration 002 initialise chaque curseur de production au temps simulé déjà enregistré pour son univers. Les stocks d’un schéma 001 étaient à jour à cet instant. La prochaine lecture intègre la production entre ce curseur et le nouveau temps cible.

La migration 003 ajoute la file et le réveil des chantiers en attente. Un chantier déjà actif garde son événement, son coût et son échéance.

La migration 004 ajoute le type d’ordre à la file. Les ordres antérieurs gardent le type construction. Les nouveaux événements mémorisent le type dans leur charge utile.

La migration 005 ajoute le registre de recherche v1 et des niveaux initialement vides à chaque univers, ainsi que l’index d’unicité des recherches actives. Les coûts, niveaux et échéances des chantiers existants sont conservés.

La migration 006 ajoute le registre de flotte v1 et un inventaire de vaisseaux initialement vide. Les événements `shipyard` mémorisent la durée, la quantité et le coût débités par lot. Les événements `fleet` gardent leur identifiant pendant l’aller et le retour. Leurs paramètres stockent la destination, les vaisseaux, le fret, le carburant réservé et le résultat. Les nouvelles commandes conservent leur identifiant de rejeu après résolution.

La migration 007 crée une file de recherche initialement vide et ajoute son réveil au niveau de l’univers. Les recherches déjà actives gardent leur coût, leur échéance et leur colonie.

La migration 008 crée les colonies rivales. Leur nombre et leur difficulté sont enregistrés dans les réglages des nouveaux univers. Les satellites utilisent l’inventaire existant et les attaques utilisent des événements `orbitalRaid` et `rivalReturn`.
