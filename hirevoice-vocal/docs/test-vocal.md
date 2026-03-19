# Test manuel — Flow vocal end-to-end

## Pré-requis

1. Backend lancé : `cd hirevoice-backend && uvicorn app.main:app --reload`
2. Frontend lancé : `cd hirevoice-frontend && npm run dev`
3. Clé ElevenLabs avec permission `convai_write` dans `.env`

## Étape 0 — Corriger la clé ElevenLabs (BLOQUANT)

La clé actuelle retourne `401 missing_permissions: convai_write`.

1. Aller sur https://elevenlabs.io → Settings → API Keys
2. Créer une nouvelle clé avec la permission **Conversational AI (convai_write)**
3. Mettre à jour `hirevoice-backend/.env` :
   ```
   ELEVENLABS_API_KEY=sk_...nouvelle_clé...
   ELEVENLABS_AGENT_ID=agent_7501kkzqeqa7em0966p9zgc2fszt
   ```
4. Relancer le backend

## Étape 1 — Vérifier l'API ElevenLabs

```bash
cd hirevoice-backend
source .venv/bin/activate
python3 -c "
import os, httpx
from dotenv import load_dotenv
load_dotenv()

api_key = os.getenv('ELEVENLABS_API_KEY')
agent_id = os.getenv('ELEVENLABS_AGENT_ID')

r = httpx.get('https://api.elevenlabs.io/v1/user', headers={'xi-api-key': api_key})
print(f'API key: {\"✅ valide\" if r.status_code == 200 else \"❌ invalide \" + str(r.status_code)}')

r = httpx.get(
    f'https://api.elevenlabs.io/v1/convai/conversation/get-signed-url?agent_id={agent_id}',
    headers={'xi-api-key': api_key}
)
print(f'Signed URL: {\"✅ OK\" if r.status_code == 200 else \"❌ \" + str(r.status_code) + \" \" + r.text[:100]}')
"
```

Les deux doivent afficher ✅.

## Étape 2 — Préparer une interview en phase voice

```bash
cd hirevoice-backend && source .venv/bin/activate
python3 -c "
from dotenv import load_dotenv; load_dotenv()
import os
from supabase import create_client
sb = create_client(os.getenv('SUPABASE_URL'), os.getenv('SUPABASE_SERVICE_KEY'))

# Récupérer une interview existante ou en créer une
# Puis forcer le status à voice :
INTERVIEW_ID = 'METTRE-UUID-ICI'
sb.table('interviews').update({'status': 'voice', 'screening_score': 75}).eq('id', INTERVIEW_ID).execute()
print('Status forcé à voice ✅')
"
```

Ou compléter le flow chat normalement (score ≥ 60 → status automatiquement `voice`).

## Étape 3 — Tester la route voice-session

```bash
# Récupérer un token candidat
cd hirevoice-backend && source .venv/bin/activate
python3 -c "
from dotenv import load_dotenv; load_dotenv()
import os, jwt
from supabase import create_client
sb = create_client(os.getenv('SUPABASE_URL'), os.getenv('SUPABASE_SERVICE_KEY'))

EMAIL = 'email-candidat@test.com'
INTERVIEW_ID = 'UUID-INTERVIEW'

candidate = sb.table('candidates').select('id').eq('email', EMAIL).execute()
cid = candidate.data[0]['id']
secret = os.getenv('JWT_SECRET') or os.getenv('SUPABASE_SERVICE_KEY')
token = jwt.encode({'candidate_id': cid}, secret, algorithm='HS256')
print(f'Token: {token}')
print()
print(f'curl -X POST http://localhost:8000/api/v1/candidates/me/interviews/{INTERVIEW_ID}/voice-session -H \"Authorization: Bearer {token}\"')
"
```

Réponse attendue : `{"signed_url": "wss://...", "interview_id": "..."}`.

## Étape 4 — Tester le composant VoiceInterview

Ouvrir http://localhost:5173 dans un navigateur (Chrome ou Safari mobile recommandé).

1. Compléter le chat de présélection pour atteindre le status `voice`
2. La page d'entretien vocal s'affiche automatiquement
3. Cliquer **Démarrer l'entretien**
4. Autoriser l'accès au microphone quand demandé
5. Attendre la connexion (spinner "Connexion en cours...")
6. L'orbe de voix apparaît — l'agent ElevenLabs accueille le candidat
7. Parler naturellement pendant ~30 secondes
8. Cliquer **Terminer l'entretien**

Résultat attendu :
- Écran "Merci [prénom] !" affiché
- Le backend reçoit le `conversation_id` via `POST /voice-complete`
- L'interview passe en status `completed` avec `voice_score` calculé

## Étape 5 — Vérifier le transcript

```bash
# Vérifier en DB que le transcript est bien enregistré
cd hirevoice-backend && source .venv/bin/activate
python3 -c "
from dotenv import load_dotenv; load_dotenv()
import os
from supabase import create_client
sb = create_client(os.getenv('SUPABASE_URL'), os.getenv('SUPABASE_SERVICE_KEY'))

INTERVIEW_ID = 'UUID-INTERVIEW'
r = sb.table('interviews').select('status, voice_score, total_score, voice_transcript').eq('id', INTERVIEW_ID).single().execute()
d = r.data
print(f'Status: {d[\"status\"]}')
print(f'Voice score: {d[\"voice_score\"]}')
print(f'Total score: {d[\"total_score\"]}')
print(f'Transcript: {str(d.get(\"voice_transcript\", \"\"))[:200]}...')
"
```

## Test sur mobile

1. Trouver l'IP locale du Mac : `ifconfig | grep "inet 192"`
2. Ouvrir http://192.168.x.x:5173 sur le téléphone (même réseau WiFi)
3. Suivre les étapes 1-8 ci-dessus
4. Sur iOS Safari : autoriser le micro dans les réglages si la popup ne s'affiche pas

## Checklist de validation

- [ ] API key ElevenLabs valide avec `convai_write`
- [ ] Signed URL générée avec succès (200)
- [ ] Connexion WebSocket ElevenLabs établie
- [ ] Agent parle en français
- [ ] Microphone capté correctement
- [ ] `conversationId` capturé et envoyé à `voice-complete`
- [ ] Transcript stocké en DB
- [ ] `voice_score` calculé et `total_score` mis à jour
- [ ] Status `completed` en DB
- [ ] Compatible mobile (testé sur iOS ou Android)
