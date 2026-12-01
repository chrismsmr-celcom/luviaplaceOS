# Luvia POS — increment 2 (flux de vente P0)

## À faire une seule fois
1. Supabase > SQL Editor : ré-exécuter `pos/schema.sql` (idempotent) — ajoute `order_items`, marge, source, agent.
2. Render : (optionnel) `POS_B2C_ORG_SLUG` = identifiant de l'agence « Luvia direct » qui reçoit les réservations du site B2C (défaut : `luvia-direct`). Créer cette agence depuis /pos/counter/ (« Créer mon agence »).
3. Redéployer.

## Ce qui change
- `POST /orders` : totaux calculés côté serveur, lignes (`order_items`), coût fournisseur, marge, une réservation « pending » par vol/hôtel.
- Devis accepté -> commande : copie les lignes, coûts compris.
- `GET /orders/:id` : lignes, réservations, paiements, factures.
- `GET /reports/sales?from=&to=` : CA, coût, marge, encaissé, impayés, par agent / service / canal (owner, admin, manager, accountant).
- Paiement refusé sur commande annulée/remboursée.
- Lien B2C -> POS : chaque réservation hôtel confirmée sur le site crée client + commande + paiement + réservation dans l'agence B2C (idempotent).
- Comptoir : envoie les vraies lignes (coût + prix de vente) ; champ « Coût fournisseur » sur les services manuels.
- Sécurité : le serveur ne logue plus les requêtes /api/pos (mots de passe, passeports) ; server.js, package.json et pos/*.js/sql ne sont plus servis publiquement.

## Nouvelle interface /pos (console de gestion)
Tableau de bord, dossiers (détail, paiements, suivi des réservations, facture, impression), devis (acceptation, création du dossier), clients, fournisseurs. Le bouton « Nouvelle vente » ouvre le comptoir (/pos/counter/). Correction CORS : le POS fonctionne depuis son propre domaine.

## Données de démonstration (agence existante)
DATABASE_URL=... node pos/seed-demo.js https://votre-site.onrender.com mon-agence owner@agence.com 'motdepasse'
Les références fournisseur sont préfixées DEMO- : ne pas les présenter comme de vraies réservations.

## Identité visuelle et installation (increment 4)
- Icône Luvia (L + vague du fleuve) : favicon, icônes 192/512 et maskable, `manifest.webmanifest`, `sw.js`. Dans Edge ou Chrome : menu > « Installer l'application » (ou icône d'installation dans la barre d'adresse). Aucun avertissement Windows, aucune signature nécessaire. Aucune donnée n'est mise en cache.
- Comptoir (`/pos/counter/`) habillé comme la console : même police (IBM Plex Sans), mêmes couleurs, textes plus lisibles, lien « Gestion », connexion partagée avec la console.
- Numérotation lisible et séquentielle par agence : D-2026-00001 (dossiers), DV-… (devis), F-… (factures). Ré-exécuter `pos/schema.sql`.

## Nouvelle interface (increment 5) — frontend refait
- Fichiers : `pos/public/` (index.html, styles.css, icons.js, core.js, views.js, search.js). L'ancienne console `app.js` est supprimée ; le comptoir `/pos/counter/` reste disponible.
- Connexion en deux volets, barre d'outils flottante (Tableau de bord, Recherche, Gestion, Communication, Paramètres) avec menus au survol, interface noir et blanc, carte en couleurs.
- Recherche hôtels : destination avec suggestions, code pays, nationalité, dates, plusieurs chambres, enfants avec âge de 0 à 17 ans (envoyés à LiteAPI sous forme de tableau d'âges). Marqueurs de prix sur la carte, carrousel de résultats, fiche détail (photos, avis, équipements, tarifs, conditions d'annulation).
- Recherche vols (docs LiteAPI : tableau `legs`, enfants 2-11 ans et bébés 0-1 an avec âges, classe, directs, remboursables, 11 mois maximum) : aller-retour, aller simple, multi-villes.
- Dossier en cours : ajout des offres, choix du client, prix de vente modifiable (marge), création du dossier.
- **À configurer :** variable `MAPBOX_TOKEN` (jeton public Mapbox `pk.…`, à restreindre à votre domaine dans le compte Mapbox). Sans jeton, la recherche fonctionne et la carte affiche un message.
- Correctif backend : `/search-hotels-stream` (site B2C) envoie désormais les enfants comme tableau d'âges, format attendu par LiteAPI.
- Les rubriques Assurance, Visa, Voiture, Expériences, Drive, Luvia AI, Support et Mail sont affichées « Bientôt » : elles ne sont pas encore développées.
