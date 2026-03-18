#!/usr/bin/env bash
# =============================================================================
# HireVoice - Script d'initialisation de la base de données Supabase
# Usage: ./scripts/setup_db.sh
# Variables requises: SUPABASE_URL, SUPABASE_SERVICE_KEY
# =============================================================================

set -euo pipefail

# Couleurs pour les logs
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

log_info()    { echo -e "${BLUE}[INFO]${NC}  $1"; }
log_success() { echo -e "${GREEN}[OK]${NC}    $1"; }
log_warning() { echo -e "${YELLOW}[WARN]${NC}  $1"; }
log_error()   { echo -e "${RED}[ERROR]${NC} $1" >&2; }

# Répertoire du script (pour trouver les migrations relativement)
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
MIGRATIONS_DIR="$REPO_ROOT/supabase/migrations"

echo ""
echo "============================================="
echo "  HireVoice — Setup Base de Données Supabase"
echo "============================================="
echo ""

# =============================================================================
# 1. Vérification des variables d'environnement
# =============================================================================
log_info "Vérification des variables d'environnement..."

MISSING_VARS=0

if [ -z "${SUPABASE_URL:-}" ]; then
    log_error "SUPABASE_URL n'est pas définie"
    MISSING_VARS=1
fi

if [ -z "${SUPABASE_SERVICE_KEY:-}" ]; then
    log_error "SUPABASE_SERVICE_KEY n'est pas définie"
    MISSING_VARS=1
fi

if [ "$MISSING_VARS" -eq 1 ]; then
    echo ""
    echo "  Définissez les variables manquantes :"
    echo "  export SUPABASE_URL=https://<project-ref>.supabase.co"
    echo "  export SUPABASE_SERVICE_KEY=eyJ..."
    echo ""
    exit 1
fi

log_success "Variables d'environnement présentes"

# Supprimer le slash final si présent
SUPABASE_URL="${SUPABASE_URL%/}"

# =============================================================================
# 2. Vérification de la connectivité
# =============================================================================
log_info "Test de connectivité avec Supabase..."

HTTP_STATUS=$(curl -s -o /dev/null -w "%{http_code}" \
    -H "apikey: $SUPABASE_SERVICE_KEY" \
    -H "Authorization: Bearer $SUPABASE_SERVICE_KEY" \
    "$SUPABASE_URL/rest/v1/" 2>/dev/null || echo "000")

if [ "$HTTP_STATUS" = "200" ] || [ "$HTTP_STATUS" = "404" ]; then
    log_success "Connexion à Supabase établie (HTTP $HTTP_STATUS)"
else
    log_error "Impossible de joindre Supabase (HTTP $HTTP_STATUS)"
    log_error "Vérifiez SUPABASE_URL et SUPABASE_SERVICE_KEY"
    exit 1
fi

# =============================================================================
# 3. Vérification des fichiers de migration
# =============================================================================
log_info "Vérification des fichiers de migration..."

MIGRATIONS=(
    "001_initial_schema.sql"
    "002_seed_data.sql"
)

for migration in "${MIGRATIONS[@]}"; do
    if [ ! -f "$MIGRATIONS_DIR/$migration" ]; then
        log_error "Fichier de migration manquant : $MIGRATIONS_DIR/$migration"
        exit 1
    fi
    log_success "Trouvé : $migration"
done

# =============================================================================
# 4. Application des migrations via l'API REST Supabase (rpc exec_sql)
# =============================================================================
# Note: Supabase expose un endpoint /rest/v1/rpc/exec_sql qui permet d'exécuter
# du SQL arbitraire avec la service_role key.
# Alternative: utiliser DATABASE_URL avec psql si disponible.
# =============================================================================

apply_migration() {
    local migration_file="$1"
    local migration_name
    migration_name=$(basename "$migration_file")

    log_info "Application de $migration_name..."

    # Lire le contenu SQL
    local sql_content
    sql_content=$(cat "$migration_file")

    # Essayer d'abord via psql si DATABASE_URL est disponible
    if [ -n "${DATABASE_URL:-}" ] && command -v psql &>/dev/null; then
        log_info "  → Via psql (DATABASE_URL disponible)"
        if psql "$DATABASE_URL" -f "$migration_file" -v ON_ERROR_STOP=1 -q 2>&1; then
            log_success "$migration_name appliqué via psql"
            return 0
        else
            log_warning "Échec psql, tentative via API REST..."
        fi
    fi

    # Fallback: via l'API REST Supabase (nécessite la fonction exec_sql activée)
    log_info "  → Via API REST Supabase"

    # Encoder le SQL en JSON (escape les caractères spéciaux)
    local json_payload
    json_payload=$(jq -n --arg sql "$sql_content" '{"query": $sql}')

    local response
    local http_code
    response=$(curl -s -w "\n%{http_code}" \
        -X POST \
        -H "Content-Type: application/json" \
        -H "apikey: $SUPABASE_SERVICE_KEY" \
        -H "Authorization: Bearer $SUPABASE_SERVICE_KEY" \
        -H "Prefer: return=minimal" \
        -d "$json_payload" \
        "$SUPABASE_URL/rest/v1/rpc/exec_sql" 2>/dev/null)

    http_code=$(echo "$response" | tail -n1)
    local body
    body=$(echo "$response" | head -n-1)

    if [ "$http_code" = "200" ] || [ "$http_code" = "204" ]; then
        log_success "$migration_name appliqué avec succès"
    else
        log_error "Erreur lors de l'application de $migration_name (HTTP $http_code)"
        log_error "Réponse: $body"
        log_warning ""
        log_warning "Si l'erreur persiste, appliquez manuellement via le Dashboard Supabase :"
        log_warning "  Dashboard > SQL Editor > Copier/coller $migration_file"
        return 1
    fi
}

echo ""
log_info "=== Application des migrations ==="
echo ""

for migration in "${MIGRATIONS[@]}"; do
    apply_migration "$MIGRATIONS_DIR/$migration"
    echo ""
done

# =============================================================================
# 5. Vérification que les tables sont créées
# =============================================================================
log_info "Vérification de la création des tables..."

EXPECTED_TABLES=("companies" "interview_configs" "candidates" "interviews" "chat_messages")
ALL_OK=true

for table in "${EXPECTED_TABLES[@]}"; do
    HTTP_STATUS=$(curl -s -o /dev/null -w "%{http_code}" \
        -H "apikey: $SUPABASE_SERVICE_KEY" \
        -H "Authorization: Bearer $SUPABASE_SERVICE_KEY" \
        "$SUPABASE_URL/rest/v1/$table?limit=0" 2>/dev/null || echo "000")

    if [ "$HTTP_STATUS" = "200" ]; then
        log_success "Table '$table' ✓"
    else
        log_error "Table '$table' introuvable (HTTP $HTTP_STATUS)"
        ALL_OK=false
    fi
done

echo ""

if [ "$ALL_OK" = true ]; then
    echo "============================================="
    log_success "Setup complet ! Toutes les tables sont prêtes."
    echo "============================================="
    echo ""
    echo "  Données de seed insérées :"
    echo "  - 1 company   : Darty"
    echo "  - 1 config    : Conseiller de Vente"
    echo "  - 3 candidats : Lucas Martin, Camille Bernard, Tom Petit"
    echo "  - 3 interviews : completed, voice (en cours), rejected"
    echo ""
else
    echo "============================================="
    log_error "Certaines tables n'ont pas été créées."
    log_error "Vérifiez les erreurs ci-dessus et appliquez"
    log_error "les migrations manuellement si nécessaire."
    echo "============================================="
    exit 1
fi
