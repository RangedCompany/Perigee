# Règles jouables de Périgée

La graine détermine les coordonnées et le climat d’Aster. Une partie v2 commence avec une planète vierge de 163 parcelles avant bonus, 500 alliages, 500 silices, zéro volatil et zéro énergie. La production de base à ×1 est de 30 alliages et 15 silices par heure.

Les ressources sont l’alliage, la silice et les volatils. La production de base fonctionne sans bâtiment. L’industrie augmente les rendements et exige de l’énergie. En déficit, l’apport industriel baisse proportionnellement. Les générateurs sont eux-mêmes réglables. Un opérateur peut réduire les rendements afin de réallouer l’énergie aux autres installations.

La vue **Ressources** regroupe la fonderie, le jardin silicaté, la station cryogénique, le champ photovoltaïque et le bastion logistique. La vue **Installations** accueille l’atelier de fabrication, qui exige une fonderie et un champ photovoltaïque et accélère les travaux suivants. Chaque niveau consomme une parcelle. En v2, la première station cryogénique est accessible sans stock de volatils.

Un déficit d’énergie est signalé avant construction avec le bilan prévu. Le chantier reste disponible si ses autres conditions sont réunies. **Rendements** regroupe les curseurs des mines et générateurs construits. Diminuer le rendement d’une mine réduit proportionnellement sa production nominale et sa demande d’énergie.

La file peut contenir dix chantiers par colonie, dont un actif. Le coût total inclut le chantier actif, déjà payé. Les chantiers en attente sont débités à leur démarrage. La prévision tient compte de la production, du stockage et des travaux précédents. Un point d’exclamation indique un démarrage retardé ou indéterminé. La file reprend automatiquement quand la colonie peut financer l’ordre en tête. Après retrait d’un chantier, les niveaux et les prévisions sont recalculés. Si un prérequis supprimé bloque un ordre, celui-ci peut être retiré de la file.

L’annulation du chantier actif avant échéance rend ses coûts, y compris au-delà du plafond de stockage. Le retrait d’un ordre en attente ne modifie pas les réserves. Le journal affiche les dix derniers chantiers résolus. La vue Galaxie affiche les positions libres et les colonies sauvegardées dans chaque système. Les flèches permettent de passer de la dernière galaxie ou du dernier système au premier.

La démolition retire un niveau à l’achèvement et libère une parcelle. La fiche présente le prix et la durée avant mise en file. Démolir un bastion peut placer la réserve au-dessus du nouveau plafond. Le stock est alors conservé et sa production reprend quand il redescend sous la capacité.

Chaque nouveau bastion augmente la capacité d’une seule ressource. Les bastions polyvalents déjà construits et les ordres déjà planifiés sont conservés. Une fois retirés, seuls les trois bastions spécialisés peuvent être reconstruits.

La capacité de base double à chaque niveau du bastion spécialisé. Un chantier dont le prix dépasse la capacité affiche la ressource et le plafond concernés. Si le bastion requis est déjà en file, la prévision tient compte de sa capacité après achèvement. Les réserves existantes sont conservées lors de ce rééquilibrage.

Dans **Ressources**, les bastions se trouvent sous les mines. L’énergie a sa propre section. La file s’affiche en bas de Ressources, d’Installations et de la Vue orbitale.

Le **Réacteur de fusion** exige la station cryogénique de niveau 5. Au niveau 1 et à plein régime, il produit 31,5 unités d’énergie et consomme 11 volatils par heure à ×1. Le réglage **Rendements** agit sur les deux valeurs. À stock nul, la production de volatils disponible détermine la puissance que le réacteur peut maintenir.

La console optionnelle commande l’horloge. Les profils standard et personnalisé sont propres à Périgée. Le choix du profil et de la console est sauvegardé par partie.
