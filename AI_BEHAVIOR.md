# Adversaires artificiels

Les bots sont des acteurs de simulation dont les ordres empruntent la même voie de validation que ceux du joueur. Les routines proposées sont à implémenter.

| Profil prévu | Objectif dominant |
|---|---|
| Mineur, défensif | Rendement durable, récupération du capital et protection des stocks |
| Raideur, agressif | Opportunités de reconnaissance et de captures, réserve de carburant et sorties de repli |
| Explorateur, colonisateur | Nouvelles positions, missions de reconnaissance, diversification planétaire |
| Recycleur | Détection des débris, profit après frais et concurrence pour les champs |
| Équilibré, occasionnel, optimisé | Arbitrage, fréquence d’intervention et profondeur de planification différentes |

Un événement déclenche une décision au terme d’un chantier, à une arrivée, après une perte ou quand un objectif devient finançable. Le planificateur peut proposer un prochain réveil calculé à partir du débit de production et de la réserve cible. L’état de calcul est daté et les résultats des Workers sont revalidés avant écriture. Si deux décisions entrent en collision, l’ordre du moteur tranche et la décision non appliquée est replanifiée.

Les tirages utiliseront une graine versionnée, avec séquences dérivées par univers, joueur, événement et profil. Les tests vérifieront la répétabilité, les dépenses, les pertes et les interactions entre joueurs. Les éventuels avantages de difficulté seront des entrées explicites de la configuration.
