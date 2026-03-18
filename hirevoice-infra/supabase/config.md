# Supabase Configuration — HireVoice

## Variables d'environnement requises

Ces variables doivent être définies dans le fichier `.env` de chaque service :

```env
# URL publique du projet Supabase (Dashboard > Settings > API)
SUPABASE_URL=https://<project-ref>.supabase.co

# Clé anon (publique) — utilisée côté frontend
SUPABASE_ANON_KEY=eyJ...

# Clé service_role (secrète) — utilisée côté backend UNIQUEMENT, ne jamais exposer
SUPABASE_SERVICE_KEY=eyJ...

# URL de connexion directe à la base PostgreSQL (pour migrations manuelles)
DATABASE_URL=postgresql://postgres:<password>@db.<project-ref>.supabase.co:5432/postgres
```

> **Important** : Ne jamais committer les clés dans git. Utiliser des variables d'environnement ou un secret manager.

---

## Récupérer les clés depuis le Dashboard Supabase

1. Aller sur [https://app.supabase.com](https://app.supabase.com)
2. Sélectionner votre projet HireVoice
3. **Settings > API** :
   - `Project URL` → `SUPABASE_URL`
   - `anon public` → `SUPABASE_ANON_KEY`
   - `service_role` → `SUPABASE_SERVICE_KEY` (**secret**)
4. **Settings > Database** :
   - `Connection string > URI` → `DATABASE_URL`

---

## Appliquer les migrations

### Option 1 : Via le script utilitaire (recommandé pour CI/CD)

```bash
# Depuis la racine du repo hirevoice-infra
chmod +x scripts/setup_db.sh
SUPABASE_URL=https://<ref>.supabase.co SUPABASE_SERVICE_KEY=eyJ... ./scripts/setup_db.sh
```

### Option 2 : Via Supabase CLI

```bash
# Installation de la CLI
npm install -g supabase

# Initialiser (si pas déjà fait)
supabase init

# Lier au projet remote
supabase link --project-ref <project-ref>

# Appliquer les migrations
supabase db push
```

### Option 3 : Via l'éditeur SQL du Dashboard

1. Aller sur **Dashboard > SQL Editor**
2. Ouvrir et exécuter dans l'ordre :
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_seed_data.sql`

---

## Structure des migrations

```
supabase/migrations/
├── 001_initial_schema.sql   # Tables, index, RLS policies
└── 002_seed_data.sql        # Données de test (Darty + 3 candidats)
```

### Ordre d'exécution obligatoire
Les migrations doivent être appliquées dans l'ordre numérique. La migration 002 dépend des tables créées par 001.

---

## Tables créées

| Table              | Description                                        |
|--------------------|----------------------------------------------------|
| `companies`        | Entreprises clientes                               |
| `interview_configs`| Configurations de postes (questions + scoring)     |
| `candidates`       | Candidats inscrits                                 |
| `interviews`       | Sessions d'entretien (chat + vocal)               |
| `chat_messages`    | Messages individuels du chat de screening          |

---

## Row Level Security

| Rôle           | Accès                                              |
|----------------|----------------------------------------------------|
| `service_role` | Accès total à toutes les tables (backend)         |
| `anon`         | Lecture des configs actives + gestion de ses interviews |

Le backend doit toujours utiliser le client initialisé avec `SUPABASE_SERVICE_KEY` pour bypasser les policies RLS.

---

## Vérifier que les migrations ont été appliquées

```bash
# Via psql
psql $DATABASE_URL -c "\dt"

# Résultat attendu :
#  Schema |       Name        | Type  |  Owner
# --------+-------------------+-------+----------
#  public | candidates        | table | postgres
#  public | chat_messages     | table | postgres
#  public | companies         | table | postgres
#  public | interview_configs | table | postgres
#  public | interviews        | table | postgres
```
