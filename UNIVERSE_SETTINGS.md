# Paramètres d’univers

Le profil **Standard** propose **Classique ×1** et **Hubble FR**. Le second reprend les coefficients et le bonus de parcelles publiés pour le serveur Hubble. **Personnalisé** accepte les mêmes coefficients ainsi que des options propres à Périgée. Chaque configuration est enregistrée avec l’univers lors de sa création.

| Préréglage | Économie | Recherche | Flotte pacifique / hostile / maintien | Carburant | Parcelles de départ |
|---|---:|---:|---:|---:|---:|
| Classique ×1 | ×1 | ×1 | ×1 / ×1 / ×1 | ×1 | 163 |
| Hubble FR | ×10 | ×20 | ×5 / ×5 / ×5 | ×0,5 | 233 |

Gameforge publie pour Hubble une économie ×10 et un diviseur de recherche de 2 supplémentaire, soit ×20 en valeur affichée. Dans Périgée, la durée de recherche utilise directement le facteur de recherche multiplié par la vitesse générale. Les missions actuelles appliquent la vitesse pacifique et le coefficient de carburant. Les vitesses hostile et de maintien sont réservées aux missions futures. Le [relevé des sources](SOURCES.md) distingue les valeurs vérifiées des plages indicatives des guides.

| Réglage | Portée | Valeur initiale |
|---|---|---|
| Vitesse générale `global_speed` | Multiplie une fois le taux horaire, divise une fois les durées de chantier | 1 |
| Vitesse économique `economy_speed` | Multiplie les taux de production et divise la durée des chantiers en v2 | 1 |
| Vitesse de recherche `research_speed` | Facteur total de recherche, saisi directement en mode personnalisé | 1 |
| `fleet_peaceful_speed`, `fleet_war_speed`, `fleet_holding_speed` | Vitesses distinctes par catégorie de mission | 1 |
| `fleet_fuel` | Coefficient de consommation des vols | 1 |
| Vitesse de construction `construction_speed` | Diviseur local supplémentaire des durées de chantier | 1 |
| `production_alloy`, `production_silica`, `production_volatiles` | Multiplient le taux de chaque ressource | 1 |
| `power_output`, `power_demand` | Modulent les deux côtés du bilan énergétique | 1 |
| `building_cost`, `storage` | Modulent coûts et capacité | 1 |
| `overrides` | Forme `{"foundry":{"cost":"0.8","speed":"2","output":"1.5"}}` | Objet vide |
| `galaxies`, `systems`, `positions`, `extra_fields` | Dimensions et parcelles supplémentaires | 9, 499, 15, 0 |
| `offline`, `offline_limit_hours` | Rattrapage sur une fermeture, facultativement borné en heures murales | Vrai, sans plafond |
| `admin` | Accès aux commandes d’horloge | Vrai |

En mode personnalisé, les facteurs acceptent 0,001 à 1000 avec six décimales au plus et sont enregistrés comme chaînes exactes. L’accélération temporaire agit sur l’horloge. Avec une économie ×10 et des coefficients locaux neutres, un chantier de 36 secondes prend 3,6 secondes simulées. Une accélération temporaire ×2 fait ensuite avancer l’horloge de deux secondes simulées par seconde réelle.

Les univers v1 conservent leurs échéances, leurs stocks et leur calcul de durée. Le choix du préréglage s’applique à la création d’un nouvel univers.
