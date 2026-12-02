# Prompts pour ChatGPT Image

Les textes complets sont conservés dans le champ `prompt` du [manifeste](ASSET_MANIFEST.json). Envoyer un lot à la fois et conserver les références originales approuvées pour les lots suivants.

1. **Aster**. Disque orbital 1:1, 1200 × 1200, fond réellement transparent.
2. **Extraction**. Fonderie orbitale, jardin silicaté et station cryogénique. Trois fichiers 16:9, 1200 × 675.
3. **Infrastructure**. Champ photovoltaïque et atelier de fabrication. Deux fichiers 16:9, 1200 × 675.
4. **Bastions**. Dépôt d’alliage, compartiments de silice et cuves de volatils. Trois fichiers 16:9, 1200 × 675.

Enregistrer le PNG dans le chemin `file` attribué, puis lancer `npm run assets -- aster` ou donner plusieurs identifiants. Le script contrôle les dimensions et la transparence demandée, et écrit les versions WebP optimisée et miniature. Passer le statut à Integrated après copie des fichiers et redémarrage du serveur, puis à Validated après contrôle dans le navigateur.
