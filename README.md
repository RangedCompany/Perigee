# Périgée

Jeu de stratégie spatiale solo en français. Établissez une colonie, gérez ses réserves et son énergie, puis développez son industrie. Les règles et l’univers de Périgée constituent une création originale.

## Jouer sous Windows

1. Installez Node.js 24 ou 26 LTS si nécessaire.
2. Lancez `INSTALL.bat` pour installer les paquets npm, compiler et exécuter les tests.
3. Lancez `START.bat`. Le jeu s’ouvre sur [127.0.0.1:8765](http://127.0.0.1:8765).
4. Créez un univers avec **Classique ×1** ou **Hubble FR**. Choisissez le nombre de rivaux, leur difficulté et si leurs attaques sont autorisées. Dans **Ressources**, sélectionnez une vignette pour ouvrir sa fiche agrandie et lancer un chantier. **Installations** et **Rendements** utilisent la même galerie pour les équipements de soutien et les réglages des bâtiments actifs. Le **Journal** conserve les chantiers terminés ou annulés.
5. Construisez le **Laboratoire de recherche** dans **Installations**, puis ouvrez **Recherche**. L’Optique laser est accessible au niveau 1 sans volatils. Les fiches donnent le coût, le délai et les prérequis. Vous pouvez programmer jusqu’à dix recherches, dans l’ordre de leurs prérequis.
6. Après avoir construit l’Atelier de construction, construisez le **Chantier spatial** dans **Installations**. Fabriquez un **Éclaireur orbital** pour la reconnaissance ou l’espionnage, et des **Satellites solaires** pour alimenter la colonie. La **Galaxie** permet de préremplir une destination. La barre sous les réserves indique les mouvements de flotte et les raids en approche.
7. Lancez `STOP.bat` pour enregistrer l’horloge et arrêter le serveur proprement.

Après installation, Node.js et un navigateur suffisent. Fastify sert l’interface compilée et SQLite est intégré à Node.js. Le jeu fonctionne hors connexion.

## Sauvegardes

`BACKUP.bat` crée un instantané dans `backups/`, y compris quand le serveur fonctionne. Pour restaurer, arrêtez le jeu puis glissez un fichier de sauvegarde sur `RESTORE.bat`, ou passez son chemin en argument. La sauvegarde en cours est archivée avant remplacement. Les parties vivent dans `saves/perigee.sqlite3`.

## Documentation

- [Architecture](ARCHITECTURE.md), [schéma SQLite](DATABASE_SCHEMA.md), [tests](TESTING.md)
- [Règles](GAME_MECHANICS.md), [formules](FORMULAS.md), [paramètres](UNIVERSE_SETTINGS.md)
- [Feuille de route](ROADMAP.md), [matrice des fonctionnalités](FEATURE_MATRIX.md), [limitations](KNOWN_LIMITATIONS.md)
- [Sources](SOURCES.md), [direction artistique](ART_DIRECTION.md), [illustrations à produire](ASSET_BACKLOG.md)
