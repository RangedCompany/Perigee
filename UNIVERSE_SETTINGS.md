# Paramètres d’univers

Le profil **Standard** charge le registre v1 et permet de choisir l’accès à la console. **Personnalisé** accepte des dimensions, des facteurs propres à chaque canal, des réglages hors ligne et des surcharges par bâtiment. Chaque configuration est enregistrée avec l’univers lors de sa création.

| Réglage | Portée | Valeur initiale |
|---|---|---|
| Vitesse générale `global_speed` | Multiplie une fois le taux horaire, divise une fois les durées de chantier | 1 |
| Vitesse économique `economy_speed` | Multiplie les taux de production des ressources | 1 |
| Vitesse de construction `construction_speed` | Divise la durée des chantiers | 1 |
| `production_alloy`, `production_silica`, `production_volatiles` | Multiplient le taux de chaque ressource | 1 |
| `power_output`, `power_demand` | Modulent les deux côtés du bilan énergétique | 1 |
| `building_cost`, `storage` | Modulent coûts et capacité | 1 |
| `overrides` | Forme `{"foundry":{"cost":"0.8","speed":"2","output":"1.5"}}` | Objet vide |
| `galaxies`, `systems`, `positions`, `extra_fields` | Dimensions et parcelles supplémentaires | 8, 240, 12, 0 |
| `offline`, `offline_limit_hours` | Rattrapage sur une fermeture, facultativement borné en heures murales | Vrai, sans plafond |
| `admin` | Accès aux commandes d’horloge | Vrai |

Les facteurs sont de 0,001 à 1000, avec six décimales au plus, enregistrés comme chaînes exactes. L’accélération temporaire est un entier de 1 à 1000. Elle fait avancer l’horloge et préserve l’échéance simulée des travaux engagés. Exemple avec vitesse générale ×10, construction ×2 et accélération ×5. Une échéance de chantier est divisée par 20 à la réservation. Chaque seconde réelle fait ensuite avancer l’horloge de cinq secondes simulées.

Les dimensions sont utilisées pour tirer les coordonnées de la colonie et son climat. La navigation galactique reste à développer. Les réglages de flotte, de combat, de recherche et de population seront introduits avec les systèmes concernés.
