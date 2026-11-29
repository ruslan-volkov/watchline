# Déploiement

Il existe deux projets Supabase hébergés, staging et production, et le dépôt n'en nomme
aucun : `<ref>` désigne l'identifiant du projet visé. Tout passe par staging avant la
prod, et rien n'est automatisé : être sur `master` ne veut pas dire être déployé.

## Migrations

```bash
supabase link --project-ref <ref>
supabase db push --dry-run   # doit lister exactement les nouveaux fichiers
supabase db push
supabase migration list      # chaque migration en Local et en Remote
```

Staging d'abord, vérifier le changement, puis la prod. Si le dry run liste autre chose que
les nouveaux fichiers, on s'arrête. Un projet free se met en pause après 7 jours de faible
activité : le restaurer avant de pousser.

- Après le push, la CLI peut afficher `Warning: failed to cache migrations catalog`
  (certificat `pgdelta-target-ca.crt` introuvable). C'est son cache local, pas la
  migration : `supabase migration list` fait foi.
- La CLI reste liée au dernier projet : revenir sur staging après un passage en prod, pour
  que le prochain `db push` n'y parte pas directement.

## Edge Functions

```bash
supabase secrets set --env-file supabase/functions/.env --project-ref <ref>
supabase functions deploy recommend-media --project-ref <ref>
supabase functions deploy nas-download-complete --no-verify-jwt --project-ref <ref>
```

`nas-download-complete` se passe de la vérification du JWT : Radarr et Sonarr n'en
envoient pas, l'adresse du webhook porte un jeton personnel (table `nas_webhook_tokens`).

## Digest planifié

`0018_digest_schedule.sql` déclare le job `pg_cron`, qui lit deux valeurs dans Vault au
moment de l'appel. Elles se posent une fois par projet, dans l'éditeur SQL :

```sql
select vault.create_secret('<URL de base du projet>', 'project_url');
select vault.create_secret('<CRON_SECRET de la fonction déployée>', 'digest_cron_secret');
```

Sans elles, le job échoue au tir, et la raison apparaît dans `cron.job_run_details`.

## Environnements EAS

Un build EAS ne lit pas `.env` : les `EXPO_PUBLIC_*` y viennent des environnements EAS, et
`eas.json` associe chaque profil au sien (`development`, `preview`, `production`). Changer
d'environnement est donc un changement de build, pas de fichier.

`production` pointe sur le projet de prod et `preview` sur staging. `development` est
volontairement vide : ces profils chargent le JS depuis Metro, qui lit `.env` en local.
Inspecter avec `eas env:list --environment <env>`.

> ⚠️ `eas env:pull` écrit par défaut dans `.env.local`, le fichier dont
> `scripts/use-local-backend.sh` se sert pour pointer sur la stack locale. Passe toujours
> `--path`, sinon ton dev local repart vers la prod sans rien dire.

## Confirmation e-mail

Par défaut, Supabase exige une confirmation par e-mail à l'inscription (pas de session
immédiate). Pour un usage perso fluide, la désactiver :
**Dashboard Supabase → Authentication → Sign In / Providers → Email → décocher « Confirm email ».**
Sans ça, après inscription il faut cliquer le lien reçu par mail avant de pouvoir se
connecter (l'app gère ce cas et affiche un message).
