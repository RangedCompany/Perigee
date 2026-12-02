# Préparation du packaging Electron

Le client compilé consomme un service loopback unique. Une fenêtre Electron pourra charger le même client après lancement du serveur. L’application hôte devra choisir un port disponible, attendre la disponibilité de Fastify et arrêter proprement le service avant de quitter.

Regrouper la compilation serveur, le client, le manifeste et les migrations SQL dans les ressources empaquetées. Utiliser le répertoire utilisateur d’Electron pour les sauvegardes et archives. Rendre explicite le chemin des ressources statiques avant d’intégrer Electron, car les scripts de développement se placent dans la racine du dépôt. Vérifier la compatibilité de `node:sqlite` avec la version de Node embarquée. Prévoir un binaire Node séparé si nécessaire.

La vue peut employer une fenêtre sans intégration Node avec isolation de contexte. Les dépendances de génération d’illustrations et de test restent dans l’environnement de développement.
