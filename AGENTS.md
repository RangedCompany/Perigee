# Périgée

- Jeu spatial solo local sous Windows. Les mécaniques du genre servent de référence pour concevoir un jeu original. Les textes, noms, équilibrages et visuels de Périgée lui appartiennent.
- Suivre [ART_DIRECTION.md](ART_DIRECTION.md) pour les illustrations et les libellés. Donner aux éléments des noms fonctionnels et indiquer leur rôle sur les vignettes.
- Le monorepo npm utilise TypeScript, Node.js 24/26 LTS, React/Vite, Fastify et SQLite/Drizzle. Fastify sert la compilation de Vite. Maintenir le fonctionnement hors connexion et la liaison réseau sur `127.0.0.1`.
- Lire [ROADMAP.md](ROADMAP.md), [FEATURE_MATRIX.md](FEATURE_MATRIX.md) et [ARCHITECTURE.md](ARCHITECTURE.md) avant de modifier le moteur.
- Conserver les règles versionnées dans `packages/game-data/`. Versionner les migrations de `packages/database/` et préserver les parties existantes. Utiliser des entiers et des fractions BigInt pour l’économie. L’API encode les stocks et coûts en chaînes.
- Appliquer les changements d’état dans une transaction. Résoudre les événements par échéance et identifiant. Tester les relectures, annulations, erreurs partielles et reprises.
- Exécuter `npm run typecheck`, `npm test`, `npm run build` et `npm run test:e2e`. Compléter les documents concernés. Consulter [TESTING.md](TESTING.md) pour le test navigateur.
- Exécuter les écritures de simulation dans le Worker Thread. Planifier les réveils par échéance. Maintenir le moteur indépendant de Fastify et React.
- Captures et illustrations Gameforge sont exclues des fichiers servis et des commits de la branche de développement. Les captures listées dans `documentation/references.md` sont des références ponctuelles sur la branche distante. Préserver la confidentialité de la session officielle et s’en tenir à l’observation passive.
- Faire des commits locaux cohérents. Publication et déploiement sont hors périmètre. Pour un remote sur `git.rangedace.fr`, retenter un échec transitoire quelques fois. Diagnostiquer directement les échecs déterministes, dont authentification, conflits, arguments invalides et non-fast-forward.
