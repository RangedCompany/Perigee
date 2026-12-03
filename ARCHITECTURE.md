# Architecture

Le monorepo npm de Périgée utilise **TypeScript**, **Node.js LTS**, **React/Vite**, **Fastify** et **SQLite/Drizzle**. Le serveur lit l’interface compilée depuis `apps/client/dist`. Il expose l’état par REST et signale les changements par WebSocket. La simulation et l’accès à SQLite s’exécutent dans un Worker Thread. Le navigateur assure l’affichage de l’horloge et envoie les intentions du joueur.

```mermaid
flowchart LR
    Browser[Client React] -->|REST et WebSocket| Server[Fastify]
    Server -->|Messages typés| Worker[Worker Thread]
    Worker --> Engine[Moteur TypeScript]
    Engine --> Data[Registre et formules]
    Engine --> DB[(SQLite via Drizzle)]
```

| Espace de travail | Responsabilité |
|---|---|
| `apps/client` | Interface React, requêtes REST, notifications WebSocket, compteurs d’affichage |
| `apps/server` | HTTP loopback, service statique, Worker Thread, commandes Windows |
| `packages/game-engine` | Actions, horloge, progression, échéances et règlement transactionnel |
| `packages/game-data` | Registres versionnés, paramètres et validation |
| `packages/formulas` | Fonctions indépendantes pour les coûts, les durées, l’énergie et les stocks |
| `packages/database` | Schémas Drizzle, migrations ordonnées, accès à SQLite natif |
| `packages/shared` | Contrats transportés entre client, serveur et moteur |
| `packages/combat-engine`, `packages/ai-engine` | Points d’extension réservés aux phases de combat et d’IA |

Les montants entiers sont des `BigInt`. L’intégration économique utilise des fractions exactes à numérateur et dénominateur BigInt. Elle conserve les restes même après de nombreuses lectures. L’API transmet les grands montants en chaînes. Decimal.js sera utile si une règle future impose une précision décimale finie ou des opérations non rationnelles.

Le calculateur de coûts utilise les définitions du registre avant l’arrondi par ressource. Le devis, le financement, la capacité minimale de stockage et le débit d’un chantier utilisent la même formule. La version de règles enregistrée à la création de l’univers fixe ses coefficients pour les relectures et les ordres en attente.

Les nouveaux univers v4 enregistrent les versions 2 de recherche et de flotte dans les champs existants. La capacité de parcelles et le nombre de parcelles utilisées sont calculés à partir de la capacité de base et des niveaux construits. La file projette ce calcul avec ses niveaux futurs. Le moteur revérifie les seuils d’énergie avant le débit.

## Simulation

- L’horloge monotone du processus avance à partir d’une ancre murale. Après redémarrage, la dernière date enregistrée permet le rattrapage.
- Au démarrage, le Worker traite les échéances déjà dues. Un seul réveil couvre la construction, la recherche, la fabrication, les mouvements de flotte et les têtes de file dont le financement est prévu. À date égale, les événements sont réglés par identifiant, puis les chantiers et enfin la prochaine recherche peuvent démarrer.
- À la fin d’une recherche, les stocks de toutes les colonies sont intégrés jusqu’à son échéance avec les niveaux précédents. À échéance égale, les chantiers actifs d’identifiant inférieur sont réglés avant le changement technologique. La production suivante et les chantiers en attente utilisent les nouveaux rendements.
- Les niveaux et la file de recherche appartiennent à l’univers. Le Worker projette les niveaux en suivant la recherche active et les ordres en attente. Il revérifie les prérequis acquis, les laboratoires et le financement de la tête de file. Il fixe son échéance et débite la colonie d’origine au lancement.
- Le Worker applique le fret et la création de colonies à la date d’arrivée, après intégration des stocks à cette date. Une modification de stock recalcule la prochaine date de financement. Le retour réutilise le même événement et son identifiant.
- Le même réveil prend en compte les décisions des adversaires. Les rivaux intègrent leurs stocks jusqu’à leur décision, paient leurs projets et préparent leurs propres vols. La fabrication ou la perte de satellites modifie le bilan énergétique à l’échéance, après intégration de la période précédente.
- Chaque colonie a un curseur de production. Une résolution en arrière-plan charge les colonies concernées, règle leur économie par segments jusqu’à l’échéance, puis conserve l’état. Le snapshot REST rattrape le stock des colonies qu’il affiche.
- L’horloge, les stocks, les niveaux et les événements sont modifiés dans la même transaction. Une annulation exige l’identifiant du chantier actif. Une construction exige le niveau proposé à la lecture.
- Le snapshot expose le début du chantier actif. Le moteur le déduit de l’échéance et de la durée définie par les règles de la partie, avec le niveau d’atelier avant la fin du chantier. Le client utilise cette date et l’horloge simulée pour afficher la progression.
- La pause, le coefficient temporaire et les paramètres permanents ont des effets distincts. Le serveur continue à ordonnancer les échéances même sans navigateur. Après fermeture, la politique hors ligne de chaque univers contrôle le délai admissible.
- La réponse de snapshot couvre actuellement toutes les colonies de l’univers. Pour une galaxie peuplée, les vues devront charger la colonie active et paginer les autres. Des Workers de calcul dédiés pourront traiter les combats et décisions coûteuses. Le Worker de simulation restera propriétaire des écritures.

## Contrats locaux

| Méthode et route | Effet |
|---|---|
| `GET /api/universes` | Liste des parties sauvegardées. |
| `POST /api/universes` | Création d’une partie et de sa colonie initiale depuis une graine. |
| `GET /api/universes/{id}` | État, stocks et offres de construction calculés côté serveur. |
| `POST /api/universes/{id}/build`, `/cancel`, `/production` | Démarrage, annulation et modulation du rendement. |
| `POST /api/universes/{id}/cancelQueued` | Retrait d’un ordre en attente. |
| `POST /api/universes/{id}/research` | Programme une étude avec `colony`, `technology` et le niveau `level` indiqué par l’offre projetée. |
| `POST /api/universes/{id}/cancelResearch` | Annule la recherche active à partir de `colony` et de l’identifiant `event`. |
| `POST /api/universes/{id}/cancelQueuedResearch` | Retire une recherche en attente à partir de `colony` et de son identifiant `event` dans la file. |
| `POST /api/universes/{id}/buildShips` | Réserve un lot avec `colony`, `ship`, `quantity` et un identifiant unique `command`. |
| `POST /api/universes/{id}/launchFleet` | Envoie une flotte avec `colony`, `mission`, `destination`, `ships`, `cargo` et `command`. Le fret est un triplet de chaînes entières. |
| `POST /api/universes/{id}/cancelShips`, `/recallFleet` | Annule un lot ou rappelle une flotte à l’aller, en indiquant `colony` et `event`. |
| `GET /api/universes/{id}/galaxy/{galaxy}/{system}` | Positions, colonies du joueur et contacts rivaux d’un système. |
| `POST /api/universes/{id}/clock`, `/advance` | Pause, reprise, accélération temporaire et avance simulée. |
| `WS /api/events` | Émet `universe.changed` avec l’identifiant de la partie. Le client relit l’état par REST. |

Fastify écoute sur `127.0.0.1` et vérifie l’hôte et l’origine. La fermeture contrôlée attend la fin des écritures et sauvegarde les ancres temporelles. Un verrou fichier empêche deux processus de simulation ou une restauration simultanée sur la même base. Les sauvegardes utilisent l’API native de copie SQLite.

Le client applique un motif hachuré commun aux contrôles désactivés et aux vignettes de galerie marquées `data-unavailable`. Les vignettes restent consultables et exposent le motif du blocage dans leur description accessible.

Les identifiants de commande pour les lots et les départs sont propres à un univers. Un rejeu renvoie le snapshot courant en conservant la première exécution de l’identifiant.

La stratégie de packaging Electron est consignée dans [docs/packaging.md](docs/packaging.md).
