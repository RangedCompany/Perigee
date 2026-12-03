# Limitations connues

- Périgée dispose d’une colonie initiale, de bâtiments constructibles et de recherches. Les débouchés de flotte, de combat et d’expédition sont annoncés sur les fiches. Leur état figure dans la [matrice](FEATURE_MATRIX.md).
- La simulation économique est originale. Le relevé du jeu commercial couvre plusieurs domaines mais demeure partiel, notamment pour les probabilités et mécanismes de serveur. L’étude n’a pas utilisé de session authentifiée.
- Les dimensions influencent la colonie initiale. La création et la navigation de plusieurs colonies restent à développer.
- Le snapshot d’un univers regroupe ses colonies. Une partie peuplée devra paginer le journal et les colonies et limiter les offres aux surfaces actives.
- Une panne brutale peut déplacer la limite entre temps en fonctionnement et temps hors ligne jusqu’au dernier point d’enregistrement. Cela affecte les univers avec rattrapage désactivé ou plafonné. Les échéances et débits déjà validés restent transactionnels.
- La saturation, les temps de vol, les combats et les bots à l’échelle de milliers de joueurs nécessiteront des mesures à mesure que ces systèmes seront disponibles. Un test SQLite du réveil vérifie uniquement la sélection des colonies concernées.
- Le profil standard est celui de Périgée. La documentation technique Electron précède l’empaquetage.
- Drizzle utilise son pilote `node:sqlite` en version candidate. La version est verrouillée par npm et les tests couvrent les conversions numériques et transactions utilisées.
