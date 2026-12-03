# Relevé documentaire

Consultation le **2 décembre 2026**. La version **13.2.0-r3** a été annoncée pour les serveurs de production le **26 novembre 2026**. Elle correspond au relevé français de Hubble. Les valeurs d’un univers et l’activation d’une extension dépendent du serveur. L’étude décrit le contexte de conception de Périgée.

| Référence | Domaine et version | Résultat et confiance |
|---|---|---|
| [Annonce de mise à jour par Gameforge](https://board.en.ogame.gameforge.com/index.php?postID=7281522&thread/859191-november-26-version-13-2-0-r3/=) | Production 13.2.0-r3 | Élevée pour la version et le calendrier. Les missions de chasseurs annoncées débutent aux niveaux d’anomalie 250, 600 et 900. Aucun arrondi ni distribution des récompenses communiqué dans les éléments relevés. |
| [Annonce de lancement d’Orion](https://gameforge.com/en-GB/play/ogame/news/a5a8fa6a-d1c4-4726-b6bd-e2039d0141b6), [calendrier français](https://board.fr.ogame.gameforge.com/index.php?postID=12366621&thread%2F759985-%C3%A9v%C3%A9nements-de-la-semaine-du-30-novembre-au-6-d%C3%A9cembre-2026%2F=) | Novembre 2026 | Élevée pour le lancement annoncé le 6 novembre sur les nouveaux univers et l’entrée Orion datée du 30 novembre au calendrier français. Le premier concerne le lancement initial, le second le calendrier d’une communauté. Activation sur Hubble à confirmer. |
| [FAQ Orion](https://forum.origin.ogame.gameforge.com/forum/thread/572-orion-faq/), [annonce PTS](https://forum.origin.ogame.gameforge.com/forum/thread/571-pts-project-orion/?postID=1597), [historique PTS 13.2](https://forum.origin.ogame.gameforge.com/forum/thread/603-version-13-2/) | Orion, publication PTS | Élevée pour le périmètre annoncé. Conversion des ressources et de la nourriture en lithium, détection, missions par vagues, collaboration, livraison par PNJ et risques JcJ. La FAQ annonce une récompense JcJ de 2 × celle du JcE, sans règle d’arrondi ni cas particuliers. Les coefficients PTS peuvent changer avant la production. |
| [FAQ formes de vie, copie forum anglais](https://board.en.ogame.gameforge.com/index.php?postID=7276896&thread%2F858187-lifeforms-faqs%2F=), [guide ogame.life](https://ogame.life/ogame/blog/ogame-lifeforms-guide-humans-rocktal-mechas-kaelesh-which-to-choose) | Copie synchronisée le 29 août 2026, guide de septembre | Moyenne pour le détail d’août–septembre. Population et nourriture conditionnent l’accès aux recherches. Une espèce active et 18 emplacements de recherche par planète. Le guide indique une limite de découvertes. L’[annonce 13.1](https://board.en.ogame.gameforge.com/index.php?pageNo=2&user-post-list%2F183113-shinesun%2F=) affiche une exception pour les univers de plus d’un an. |
| [Historique production 13.0](https://board.en.ogame.gameforge.com/index.php?postID=7275360&thread%2F857539-version-13-0-0%2F=), [historique français V13](https://board.fr.ogame.gameforge.com/index.php?postID=12362733&thread%2F759136-les-majs-de-la-v13%2F=) | Été et automne 2026 | Élevée pour les correctifs annoncés. Les rapports d’espionnage d’inactifs, les débris vides et les remboursements de démolition peuvent varier d’une révision à l’autre. |
| [ProxyForGame](https://www.proxyforgame.com/), [coûts](https://www.proxyforgame.com/en/costs), [production](https://www.proxyforgame.com/en/production), [temps de construction](https://www.proxyforgame.com/en/queue) | Calculateur annoncé OGame 13.1 | Moyenne comme outil de comparaison, limitée pour 13.2. Les interfaces ont été consultées. Aucun résultat numérique comparé aux règles de Périgée. |
| [OGame Tools](https://simulator.ogame-tools.com/en), [présentation par son auteur](https://forum.origin.ogame.gameforge.com/forum/thread/164-ogame-tools-combat-simulator/) | Simulateur communautaire, version serveur non attestée | Élevée pour les entrées visibles du simulateur, moyenne pour la concordance avec une révision du jeu. L’auteur mentionne les bonus de formes de vie, les classes d’alliance, les débris avec deutérium et la récupération via dock. |
| [Relevé de Hubble](documentation/references.md), captures du commit `430c635` | Hubble 13.2.0-r3 | 31 fichiers de captures recensés. Vue d’ensemble, bandeau ressources, installations et galaxie examinés. La vue d’ensemble rapproche télémétrie de la planète, files et mouvements. La galaxie montre plusieurs états de position et des informations sur les joueurs, les alliances et les débris. |

## Accès et vérification

- Le 3 décembre, le catalogue standard a été relevé dans l’extrait indexé du [wiki Research](https://ogame.fandom.com/wiki/Research) et recoupé avec le [guide des recherches hébergé par Gameforge](https://board.en.ogame.gameforge.com/index.php?postID=5278329&thread%2F547031-researches-guide%2F=). Ces références éclairent les fonctions générales et la progression. Le [registre de recherche de Périgée](packages/game-data/research.ts) fixe les coûts, coefficients et paliers du jeu.

- [Entrée officielle](https://ogame.gameforge.com/) redirigée vers le portail Gameforge, sans texte exploitable lors de l’ouverture. Les annonces publiques de Gameforge ont pu être consultées.
- [Fandom](https://ogame.fandom.com/wiki/OGame_Wiki), [guide français de formules](https://board.fr.ogame.gameforge.com/index.php?postID=11765361&thread%2F710820-options-formules%2F=) et [FAQ originale des formes de vie](https://forum.origin.ogame.gameforge.com/forum/thread/153-lifeforms-faq/) indisponibles via l’accès web utilisé. La copie de la FAQ sur le forum anglais a été consultée.
- La racine [ogame.life](https://ogame.life/) a échoué à l’ouverture directe. Son article sur les formes de vie était accessible.
- La session officielle de l’utilisateur n’a pas été ouverte. Les observations proviennent des captures déjà fournies et des pages publiques.
- Les règles non publiées restent indéterminées. Les formules exécutables de Périgée sont décrites dans [FORMULAS.md](FORMULAS.md).

## Multiplicateurs et départ

- **Hubble FR, 13.2.0-r3.** L’API publique consultée le 2 décembre 2026 retourne `speed=10`, `researchDurationDivisor=2`, les trois vitesses de flotte à 5, `globalDeuteriumSaveFactor=0.5` et `bonusFields=70`. Le relevé de Hubble confirme l’affichage ×20 en recherche. [API Gameforge](https://s289-fr.ogame.gameforge.com/api/serverData.xml) · [Relevé de Hubble](documentation/references.md)
- **Portée des multiplicateurs.** Le guide Gameforge d’octobre 2026 associe l’économie à la production, aux bâtiments et à la construction de vaisseaux. Il distingue la recherche, les trois vitesses de flotte et la consommation. La [page du wiki Server Settings](https://ogame.fandom.com/wiki/Server_Settings) était disponible en extrait indexé. Ses plages historiques sont plus étroites. Pour la recherche, le forum actuel affiche notamment Quasi-Stellar à économie ×4 et recherche ×16. [Guide Gameforge](https://board.us.ogame.gameforge.com/index.php?pageNo=4&user-post-list%2F36131-admin-shinesun%2F=) · [Réglages des univers anglais](https://board.en.ogame.gameforge.com/)
- **Départ standard.** Un manuel archivé documente 500 métal, 500 cristal et zéro deutérium à la création. Le guide de colonisation donne 163 parcelles de base. Le tutoriel plus récent donne 30 métal et 15 cristal par heure à ×1, contre 20 et 10 dans le manuel plus ancien. Les stocks de départ ne figurent pas dans l’API publique de Hubble. [Manuel archivé](https://forum.es.ogame.gameforge.com/forum/thread/198-cap%C3%ADtulo-02-manual-de-ogame-hacia-la-expansi%C3%B3n-de-tu-imperio-una-forma-de-comenz/) · [Guide de colonisation](https://board.en.ogame.gameforge.com/index.php?postID=7058830&thread%2F811498-guide-11-colonising-guide%2F=) · [Tutoriel de production](https://board.en.ogame.gameforge.com/index.php?postID=7071413&thread%2F813417-tutorial-02-buildings%2F=)

## Comparaison des coûts

Relevé historique de niveau 1 sur les archives françaises et anglaises, sans bonus. Les valeurs de Périgée dans ce tableau sont celles des règles v3, sauf mention contraire. [Équilibrage v3](docs/equilibrage-v3.md) · [Forum français](https://board.fr.ogame.gameforge.com/index.php?postID=11765361&thread%2F710820-options-formules%2F=) · [Archives anglaises](https://board.en.ogame.gameforge.com/index.php?postID=842136&thread%2F78613-all-buildings-researches-fleets-and-defences%2F=)

| Équivalence de fonction | Périgée, alliage / silice | OGame, métal / cristal | Croissance OGame |
|---|---:|---:|---:|
| Fonderie / mine de métal | 95 / 30 | 60 / 15 | ×1,5 |
| Usine de silice / mine de cristal | 70 / 55 | 48 / 24 | ×1,6 |
| Extracteur de volatils / synthétiseur | 110 / 55 en v2 | 225 / 75 | ×1,5 |
| Centrale solaire (les deux jeux) | 80 / 40 | 75 / 30 | ×1,5 |
| Bâtiments de stockage d’alliage, de silice et de volatils | 1 000 / 0, 1 000 / 500, 1 000 / 1 000 | Identique | ×2 |

L’archive anglaise donne le coût de démolition en fonction du niveau cible et la réduction par les Ions. Périgée applique le niveau cible aux coefficients locaux. Une validation en jeu sur les serveurs actuels reste utile pour les bonus et cas particuliers. [Formules de démolition](https://board.en.ogame.gameforge.com/index.php?postID=6557706&thread%2F548906-formula-thread-v3%2F=)

Le coût du réacteur de fusion suit la base documentée de 900/360/180 et la croissance ×1,8. La formule de puissance reprend le coefficient de référence sans technologie Énergie, et la consommation reprend la croissance ×1,1 avec arrondi supérieur. Le fonctionnement à stock nul est défini par Périgée. [Prix](https://board.fr.ogame.gameforge.com/index.php?postID=11765361&thread%2F710820-options-formules%2F=) · [Puissance](https://board.en.ogame.gameforge.com/index.php?postID=6557706&thread%2F548906-formula-thread-v3%2F=) · [Consommation](https://board.fr.ogame.gameforge.com/index.php?postID=11765299&thread%2F710820-options-formules%2F=)

## Classeur GestOgame V1.2

Source locale fournie pour les règles v4. Les colonnes métal, cristal et deutérium alimentent respectivement l’alliage, la silice et les volatils.

| Plage du classeur | Usage dans Périgée |
|---|---|
| `DB!C39:I54` et `Planification!Y9:AA9` | Coûts, croissance et coefficients de production des 16 bâtiments planétaires, avec arrondi inférieur par ressource |
| `Economie!C36:C38`, `C45:C94` | Courbe de stockage, bonus de position, climat, énergie et bonus miniers des installations jouables |
| `Empire!D10:D11` | Parcelles au sol et nombre de parcelles ajoutées par l’extension |
| `DB!C67:G82` | Coûts et paliers d’énergie des 16 technologies équivalentes |
| `DB!C96:F100` et `Economie!C94` | Coûts et soutes des deux modèles de transport et de colonisation, coût et énergie du satellite |

Les durées unitaires, les prérequis, les vitesses de navigation, la consommation en vol et les réglages personnalisés suivent les conventions de Périgée. Le moteur conserve ses fractions de production et le minimum de stockage finançant le niveau suivant. Les bâtiments lunaires et les formes de vie relèvent des futurs systèmes de la feuille de route. [Formules de la v4](FORMULAS.md) · [Feuille de route](ROADMAP.md)
