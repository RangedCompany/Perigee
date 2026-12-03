# Matrice des fonctionnalités

État de Périgée au 3 décembre 2026. **Testée** indique une vérification automatisée. **Vérifiée** indique un parcours réel dans le navigateur ou via le script Windows concerné. **Documentée** désigne un sujet relevé ou conçu. **À implémenter**, **À documenter**, **En développement**, **Implémentée**, **Approximation** et **Bloquée** s’ajoutent selon l’avancement. Les règles originales exécutées ne constituent pas des approximations des valeurs officielles.

| Domaine | Fonctionnalités | Statut |
|---|---|---|
| Runtime | Windows, Node LTS, Fastify local, client compilé, npm workspaces | Vérifiée |
| Transport | REST, WebSocket de changements, accès loopback, synchronisation navigateur | Vérifiée |
| Persistance | Drizzle/SQLite, versions de règles, migrations, instantanés et restauration | Testée |
| Horloge | Pause, reprise, avance, accélération ×1000, rattrapage hors ligne, événements simultanés, rollback, résolution unique | Testée |
| Parties | Création standard ou personnalisée, graines, coordonnées, tailles, climat, parcelles, sélection et sauvegarde des réglages | Vérifiée |
| Multiplicateurs | Préréglages Classique ×1 et Hubble FR, économie liée à la production et aux chantiers à partir de la v2, options locales indépendantes | Vérifiée |
| Coûts | Équilibrage GestOgame V1.2 en v4, devis et prix payés exacts, registres v1 à v3 conservés | Testée |
| Multiplicateurs | Recherche, trois catégories de flotte et carburant, valeurs configurables et sauvegardées | Vérifiée |
| Paramètres de flotte | Vitesses pacifique et hostile, consommation de carburant | Testée |
| Paramètres futurs | Application de la vitesse de maintien, formes de vie, nourriture, population, expéditions, événements et bonus | À implémenter |
| Paramètres futurs | Ressources et technologies initiales, circularité, protections, pillage, débris, réparation, lunes, colonisation, activation des systèmes | À implémenter |
| Vue de commandement | Ressources, rendement énergétique, planète, coordonnées et télémétrie, file de chantier, historique et comptes à rebours | Vérifiée |
| Vue de commandement | Sélection multi-colonies, mouvements de flotte et accès à la file de fabrication | Vérifiée |
| Vue de commandement | Barre sous les réserves avec statut de flotte et raccourcis vers le journal et la galaxie | Vérifiée |
| Vue de commandement | Sélection lunaire et alertes de flotte | À implémenter |
| Économie | Production de base, industrie, rendement par bâtiment, position, température, modulation et plafonds de stockage | Testée |
| Interface de développement | Galeries illustrées avec le rôle sur chaque vignette, fiche agrandie, progression des chantiers, construction rapide, gains et avertissement énergétique | Vérifiée |
| Économie avancée | Réacteur de fusion et consommation de volatils, y compris à l’épuisement du stock | Testée |
| Économie avancée | Satellite solaire orbital, fabrication et pertes en raid | Testée |
| Économie avancée | Extraction auxiliaire, commerce et bonus d’empire | À implémenter |
| Bâtiments | Prérequis, parcelles, file de dix, coût total, prévision des réserves et remboursement | Vérifiée |
| Bâtiments | Trois bâtiments de stockage spécialisés, démolition par niveau dans la file et libération de parcelle | Vérifiée |
| Bâtiments | Chantier spatial, files indépendantes de construction, recherche et fabrication | Vérifiée |
| Bâtiments | Microfabrication, extension de surface et seuils de puissance à la construction | Testée |
| Bâtiments | Construction du terminal de ravitaillement, du silo et du dock orbital | Implémentée |
| Bâtiments | Effets de ravitaillement, d’interception et de réparation, structures lunaires | À implémenter |
| Recherche | Laboratoire, registre de 16 technologies, arbre des prérequis, annulation et rattrapage, effets économiques et réseau de laboratoires | Vérifiée |
| Recherche | File d’univers de dix ordres, prérequis programmés, débit différé, progression et retrait | Vérifiée |
| Recherche | Propulsion, créneaux de flotte et prérequis de colonisation | Testée |
| Recherche | Effets et débouchés de combat, renseignement avancé et expédition | À implémenter |
| Vaisseaux | Trois modèles originaux, fabrication par lots, inventaire, soute, propulsion, consommation et rôles | Vérifiée |
| Vaisseaux | Modèles militaires, structure de combat, boucliers et armement | À implémenter |
| Défenses | Batteries, boucliers, interception, construction, plafonds, réparation et débris | À implémenter |
| Univers | Galaxie navigable, systèmes, positions libres et colonies sauvegardées | Vérifiée |
| Univers | Colonies rivales locales, difficulté et attaques configurables à la création | Vérifiée |
| Univers | Joueurs actifs/inactifs, alliances, activités, protection et débris | À implémenter |
| Lunes | Formation, diamètre, parcelles, construction, détection, porte et destruction | À implémenter |
| Flottes | Reconnaissance orbitale, transport, stationnement, colonisation, rappel et retour | Testée |
| Flottes | Distance, vitesse du groupe, propulsions, carburant, fret, créneaux et journal des missions | Vérifiée |
| Flottes | Espionnage et préparation de route depuis la galaxie, rapport de réserves et d’installations | Vérifiée |
| Flottes | Raids rivaux contre les satellites solaires | Testée |
| Flottes | Attaque du joueur, opérations collectives, récupération, expédition, missions lunaires | À implémenter |
| Combat | Tours, ciblage, armure, boucliers, attaques successives, explosions, tirs croisés, combat groupé, pertes, pillage, réparation, lune et journal | À implémenter |
| Expéditions | Réserves, vaisseaux, récompenses virtuelles, contacts hostiles, retards, accélérations et pertes | À implémenter |
| Écosystèmes | Espèces originales, bâtiments, technologies, nourriture, démographie, expérience, découverte, paliers, choix et bonus | À implémenter |
| Classes et commerce | Spécialisations et alliances, officiers, objets, accélérations, marchand et monnaie de campagne | À implémenter |
| Adversaires | Économie, construction, recherches, fabrication et raids de patrouilleurs | Testée |
| Adversaires | Fortification, expansion, expéditions, coopération et adaptation | Documentée |
| Progression et social | Alliances, messages, rapports, classements spécialisés, directives, missions, récompenses, tutoriel, événements et succès | À implémenter |
| Anomalies | Détection, missions par vagues, collaboration, risque, conversion et livraison de récompenses | Documentée |
| Administration | Réglage de l’horloge, visibilité et vérification serveur de la console, instantanés par scripts | Vérifiée |
| Administration | Édition de ressources, installations, technologies, quêtes, vaisseaux, défenses, colonies, lunes et bots | À implémenter |
| Administration | Édition des paramètres, déclenchements, simulateur, inspection de décisions, file, erreurs, import/export et réinitialisation en interface | À implémenter |
| Art | Manifeste, placeholders, destinations, prompts et préparation WebP | Testée |
| Art | Neuf illustrations originales de bâtiments générées et intégrées | Vérifiée |
| Art | Illustrations originales du laboratoire et des 16 technologies | Implémentée |
| Art | Illustrations originales du chantier spatial et des trois vaisseaux | Vérifiée |
| Performance | Worker SQLite et rattrapage, un réveil partagé, curseur de production par colonie | Testée |
| Performance | Galaxie multi-milliers de joueurs, combats et IA dans des Workers de calcul, pagination des vues | À implémenter |
| Packaging | Lancement Windows et préparation Electron | Documentée |

Voir le contexte externe dans [SOURCES.md](SOURCES.md) et le détail des captures dans [documentation/references.md](documentation/references.md).
