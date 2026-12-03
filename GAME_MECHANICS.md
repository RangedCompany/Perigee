# Règles jouables de Périgée

La graine détermine les coordonnées et le climat d’Aster. Les nouveaux univers utilisent les règles v4. Une partie commence avec une planète vierge de 163 parcelles avant bonus, 500 alliages, 500 silices, zéro volatil et zéro énergie. La production de base à ×1 est de 30 alliages et 15 silices par heure, avec un bonus lié à la position en v4.

Les ressources sont l’alliage, la silice et les volatils. La production de base fonctionne sans bâtiment. L’industrie augmente les rendements et exige de l’énergie. En déficit, l’apport industriel baisse proportionnellement. Les générateurs sont eux-mêmes réglables. Un opérateur peut réduire les rendements afin de réallouer l’énergie aux autres installations.

Les taux de production affichés sont arrondis à l’unité. Les montants compacts gardent jusqu’à deux décimales, comme `1.05M` pour 1 050 000. La réserve et la capacité exactes restent consultables dans les infobulles.

La vue **Ressources** regroupe les bâtiments de production, de stockage et d’énergie. La vue **Installations** accueille l’Atelier de construction, qui exige une fonderie et une centrale solaire et accélère les travaux suivants. Chaque niveau au sol consomme une parcelle. À partir de la v2, le premier Extracteur de volatils est accessible sans stock de volatils.

L’**Atelier de microfabrication** accélère les chantiers et les lots réservés après sa mise en service. Le **Complexe d’extension du terrain** ajoute 5 parcelles aux niveaux impairs et 6 aux niveaux pairs. Une démolition reste bloquée si la colonie utilise les parcelles qu’elle retirerait. Le **Terminal de ravitaillement**, le **Silo d’interception** et le **Dock de réparation orbital** sont constructibles et affichent leur rôle prévu avant l’arrivée de leurs mécanismes. Le dock occupe une position orbitale.

Un déficit d’énergie est signalé avant construction avec le bilan prévu. Le chantier reste disponible si ses autres conditions sont réunies. **Rendements** regroupe les curseurs des mines et générateurs construits. Diminuer le rendement d’une mine réduit proportionnellement sa production nominale et sa demande d’énergie.

La file peut contenir dix chantiers par colonie, dont un actif. Le coût total inclut le chantier actif, déjà payé. Les chantiers en attente sont débités à leur démarrage. La prévision tient compte de la production, du stockage et des travaux précédents. Une vignette hachurée indique que les réserves actuelles ou prévues retardent le démarrage. Le bouton d’ajout reste disponible si les autres conditions sont réunies. La file reprend automatiquement quand la colonie peut financer l’ordre en tête. Après retrait d’un chantier, les niveaux et les prévisions sont recalculés. Si un prérequis supprimé bloque un ordre, celui-ci peut être retiré de la file.

L’annulation du chantier actif avant échéance rend ses coûts, y compris au-delà du plafond de stockage. Le retrait d’un ordre en attente ne modifie pas les réserves. Le journal affiche les dix derniers chantiers résolus. La vue Galaxie affiche les positions libres et les colonies sauvegardées dans chaque système. Les flèches permettent de passer de la dernière galaxie ou du dernier système au premier.

La démolition retire un niveau à l’achèvement et libère une parcelle. La fiche présente le prix et la durée avant mise en file. Démolir un bâtiment de stockage peut placer la réserve au-dessus du nouveau plafond. Le stock est alors conservé et sa production reprend quand il redescend sous la capacité.

Chaque nouveau bâtiment de stockage augmente la capacité d’une seule ressource. Les bâtiments de stockage polyvalents déjà construits et les ordres déjà planifiés sont conservés. Une fois retirés, seuls les trois bâtiments de stockage spécialisés peuvent être reconstruits.

La capacité nominale des entrepôts progresse selon la courbe du classeur en v4 et double par niveau en v1 à v3. Un chantier dont le prix dépasse la capacité affiche la ressource et le plafond concernés. Si le bâtiment de stockage requis est déjà en file, la prévision tient compte de sa capacité après achèvement. [Formules de stockage](FORMULAS.md).

Dans **Ressources**, les bâtiments de stockage se trouvent sous les mines. L’énergie a sa propre section. La file s’affiche en bas de Ressources, d’Installations et de la Vue orbitale.

Le **Réacteur de fusion** exige un Extracteur de volatils de niveau 5. Au niveau 1 et à plein régime, sans optimisation, il produit 31 unités d’énergie en v4 (31,5 dans les anciennes parties) et consomme 11 volatils par heure à ×1. Le réglage **Rendements** agit sur les deux valeurs. À stock nul, la production de volatils disponible détermine la puissance que le réacteur peut maintenir.

La console optionnelle commande l’horloge. Les profils standard et personnalisé sont propres à Périgée. Le choix du profil et de la console est sauvegardé par partie.

## Recherche

Le **Laboratoire de recherche** occupe une parcelle par niveau. La vue **Recherche** présente quatre domaines et affiche, pour la colonie active, le niveau de laboratoire requis, les recherches préalables, le prochain coût, la durée et les technologies débloquées à chaque palier. Le registre de recherche v1 regroupe 16 technologies et fixe leurs coefficients, jusqu’au niveau 40.

Les hachures signalent les options indisponibles dans l’interface. Une vignette hachurée reste consultable et son survol indique la raison du blocage.

Les niveaux bénéficient à tout l’univers. La file commune contient jusqu’à dix ordres, dont une étude active qui avance en parallèle des chantiers. La fiche et les raccourcis des vignettes proposent le prochain niveau après ceux déjà programmés. Une technologie peut être ajoutée dès que tous ses niveaux préalables sont acquis ou prévus devant elle. Par exemple, la Démolition ionique peut suivre l’Optique laser aux niveaux 1 et 2.

Chaque ordre indique sa colonie de départ. Le coût est débité dans cette colonie au démarrage, lorsque ses réserves et ses prérequis le permettent. L’annulation d’une recherche active rend ses ressources et le journal conserve l’ordre annulé. Le retrait d’une recherche en attente est gratuit. La file recalcule les niveaux et les estimations. Une étude dont il manque désormais un prérequis attend en tête jusqu’à ce que sa situation change ou que le joueur la retire.

Les seuils, les bonus de fusion et les bonus miniers varient selon la version. La Démolition ionique réduit de 3 % les coûts de démolition par niveau jusqu’à 60 %. [Formules de recherche](FORMULAS.md).

Le Réseau de laboratoires ajoute un laboratoire distant par niveau. Le réseau utilise les laboratoires les plus avancés parmi ceux qui atteignent le seuil de la recherche. Le Contrôle de la gravité exige une puissance nette locale au départ, après déduction de la consommation énergétique.

## Chantier spatial et flotte

Construisez le **Chantier spatial** dans **Installations** après l’Atelier de construction niveau 1. Le catalogue indique les prérequis, le coût et la durée du lot, la soute, la vitesse et la consommation de chaque vaisseau. L’Éclaireur orbital est accessible dès le niveau 1 du chantier. Le Cargo de transfert exige aussi la Propulsion chimique. La Cartographie stellaire et la Propulsion plasma donnent accès au Vaisseau de colonisation au niveau 2 du chantier.

Chaque colonie peut réserver dix lots de 1 à 1 000 vaisseaux. Elle paie chaque lot à la commande et reçoit tous ses vaisseaux à l’échéance. L’annulation d’un lot rend son coût intégral et avance les lots suivants. Le niveau du chantier fixe le délai à la réservation. La fabrication, la construction et la recherche peuvent avancer en parallèle.

Le **Satellite solaire** est disponible au niveau 1 du chantier. En v4, il coûte 2 000 silices et 500 volatils. Sa puissance dépend de la température. Il occupe une position orbitale et peut être détruit par un raid.

**Flotte** affiche les vaisseaux à quai, les mouvements, les créneaux occupés et les douze dernières missions terminées. Une flotte peut emporter jusqu’à 1 000 vaisseaux de chaque modèle. Deux créneaux sont disponibles au départ. Chaque niveau de Planification de flotte en ajoute un, jusqu’à dix. Le départ réserve le fret et les volatils de l’aller-retour. Un rappel impose un trajet de retour proportionnel au temps déjà parcouru, avec un minimum d’une seconde. Le fret revient au départ et le carburant réservé reste consommé.

| Mission | Résultat |
|---|---|
| Reconnaissance | Un éclaireur relève l’occupation de la position à l’arrivée. Le rapport reste consultable après son retour. |
| Espionnage | Un éclaireur relève les réserves d’une colonie rivale. La Détection à distance niveau 1 révèle aussi ses installations. |
| Transport | La flotte livre le fret à une autre colonie du joueur et ramène l’excédent éventuel. |
| Stationnement | La flotte rejoint l’inventaire de destination avec son fret. Si le stockage ne peut pas tout recevoir, la flotte et le fret repartent au départ. |
| Colonisation | Un vaisseau devient un nouvel avant-poste à une position libre. Il apporte 150 alliages et 75 silices. Les escortes rentrent au départ. Si la position a été prise entre-temps, la flotte revient entière. |

Un stationnement réussi ou une colonisation sans escorte restitue le carburant réservé au retour. Un rapport distingue l’arrivée du retour dans la liste des mouvements. Sélectionnez les avant-postes dans la liste Planètes. Le climat et le diamètre d’un avant-poste dépendent de la graine et de ses coordonnées.

La barre située sous les réserves affiche les mouvements et signale les attaques en approche. Dans **Galaxie**, la ligne d’une colonie rivale offre les actions **Espionner** et **Tracer une route**. Elles préparent la mission dans **Flotte**, où le joueur choisit les vaisseaux et confirme le départ. Les rivaux construisent et attaquent selon leur propre horloge, même si le joueur ne lance aucune mission. [Règles des rivaux](AI_BEHAVIOR.md).
