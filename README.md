# Rabbit Labs

Un labo de trading crypto en 3D, avec des bots qui jouent sur les **vrais cours publics** et de l'**argent 100 % fictif** (1 000 € par bot).

**Ouvrir l'app : https://noeouanes0-hue.github.io/rabbit-labs-bot/**

Rien à installer, aucun compte à créer. Dans le navigateur, chaque visiteur a ses propres comptes fictifs, qui avancent quand la page est ouverte.

## Contenu

- `index.html`, `js/`, `css/`, `lib/` : l'app
- `app/` : l'app Mac (`app/construire.sh` pour la fabriquer)
- `nuage/` : les bots qui tournent 24 h/24 sur Cloudflare
- `etude/` : les tests sur les cours passés (données de marché non incluses)
- `test/` : les tests automatiques (`node --test test/*.test.mjs` ; cinq fichiers, `agite`, `duo`, `garde`, `nuage` et `turbo`, demandent les données de marché non incluses et échouent sans elles)

## À savoir

C'est une simulation. Aucun ordre réel n'est passé. Les résultats passés ne prédisent pas la suite, et ceci n'est pas un conseil d'investissement.
