# Adversaires artificiels

Les rivaux développent chacun une colonie près d’Aster. Leur position et leur faction découlent de la graine. Le joueur choisit leur nombre, leur difficulté et l’autorisation des attaques à la création de l’univers. Les parties antérieures gardent leur galaxie actuelle.

Le Worker conserve leurs stocks fractionnaires et applique les formules de production, de construction, de recherche et de fabrication. Une colonie construit notamment une centrale solaire, des mines, un atelier, un chantier et un laboratoire. Elle peut étudier la Propulsion chimique et la Planification de flotte. Ses priorités sont définies dans le [registre des adversaires](packages/game-data/opponents.ts).

Lorsqu’une sortie est autorisée, la colonie fabrique des patrouilleurs et attend d’avoir une force disponible et du carburant. À sa décision de départ, elle choisit la colonie du joueur la plus proche. La difficulté règle la cadence des décisions, la taille maximale des sorties et le délai entre deux départs. La vitesse hostile et le coefficient de carburant s’appliquent aux patrouilleurs. Chaque patrouilleur peut détruire un satellite à l’arrivée puis rejoint sa colonie de départ.

| Difficulté | Nouvelle décision si une opération attend | Intervalle minimal entre deux départs | Patrouilleurs par sortie |
|---|---:|---:|---:|
| Facile | 25 min | 12 h | 1 |
| Normale | 15 min | 6 h | 2 |
| Difficile | 6 min | 2 h | 3 |

Les échéances de chantier, de recherche, de fabrication et de raid sont conservées lors des reprises. Le raid est autonome et ses dégâts sont limités aux satellites orbitaux. Un rapport d’espionnage relève les stocks de la colonie à l’arrivée et, avec la Détection à distance, ses niveaux d’installation.

## Profils prévus

| Profil prévu | Objectif dominant |
|---|---|
| Mineur, défensif | Rendement durable, récupération du capital et protection des stocks |
| Raideur, agressif | Opportunités de reconnaissance et de captures, réserve de carburant et sorties de repli |
| Explorateur, colonisateur | Nouvelles positions, missions de reconnaissance, diversification planétaire |
| Recycleur | Détection des débris, profit après frais et concurrence pour les champs |
| Équilibré, occasionnel, optimisé | Arbitrage, fréquence d’intervention et profondeur de planification différentes |

Les profils suivants pourront adapter leur plan après une perte ou lorsqu’un objectif devient finançable. Le planificateur pourra proposer un prochain réveil à partir du débit de production et de la réserve cible.

Les tirages utiliseront une graine versionnée, avec séquences dérivées par univers, joueur, événement et profil. Les tests vérifieront la répétabilité, les dépenses, les pertes et les interactions entre joueurs. Les éventuels avantages de difficulté seront des entrées explicites de la configuration.
