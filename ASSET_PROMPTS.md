# Prompts pour ChatGPT Image

Les textes complets sont conservés dans le champ `prompt` du [manifeste](ASSET_MANIFEST.json). Envoyer un lot à la fois et conserver les références originales approuvées pour les lots suivants.

1. **Aster**. Disque orbital 1:1, fond réellement transparent. Dimensions dans le manifeste.
2. **Extraction**. Fonderie d’alliages, usine de silice et extracteur de volatils. Trois fichiers 16:9, 1200 × 675.
3. **Infrastructure**. Centrale solaire, réacteur de fusion et atelier de construction.
4. **Stockage**. Entrepôt d’alliage, entrepôt de silice et cuves de volatils. Trois fichiers 16:9, 1200 × 675.
5. **Plateau de la colonie**. Panorama 3:1. Installations modulaires sur un plateau de basalte glacé.
6. **Ancien dépôt polyvalent**. Sas de fret encastré dans une falaise et éclairé à l’ambre.
7. **Recherche et laboratoire**. Seize technologies et un laboratoire de recherche, chacun illustré par un sujet autonome sur fond bleu nuit.

Enregistrer le PNG dans le chemin `file` attribué, puis lancer `npm run assets -- aster` ou donner plusieurs identifiants. Le script contrôle les dimensions et la transparence demandée, et écrit les versions WebP optimisée et miniature. Passer le statut à Integrated après copie des fichiers et redémarrage du serveur, puis à Validated après contrôle dans le navigateur.
