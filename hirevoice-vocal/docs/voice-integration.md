# Voice Integration — HireVoice × ElevenLabs

Documentation technique de l'intégration vocale end-to-end.

---

## Architecture du flow vocal

```
Candidat (mobile/web)
  │
  │  1. GET /api/v1/interviews/{id}/signed-url
  ▼
Backend FastAPI
  │  elevenlabs_service.create_signed_url()
  │  → POST https://api.elevenlabs.io/v1/convai/conversation/get-signed-url
  ▼
ElevenLabs API → signed WebSocket URL (wss://...)
  │
  ◄─────────────────────────────────
  │  2. Frontend reçoit la signed URL
  ▼
useConversation.startSession({ signedUrl })
  │  WebSocket direct candidat ↔ ElevenLabs
  ▼
ElevenLabs Agent (Claude Sonnet 4 + voix française)
  │  Conversation 2-3 min
  ▼
Fin de conversation → ElevenLabs POST webhook
  │  POST /api/v1/elevenlabs/webhook
  ▼
Backend → score vocal (LLM scoring)
  │
  ▼
Supabase → interview.voice_score mis à jour
```

---

## Variables d'environnement

### Backend (`.env`)
```bash
ELEVENLABS_API_KEY=sk_...          # API key du compte ElevenLabs
ELEVENLABS_AGENT_ID=agent_...      # ID de l'agent créé dans le dashboard
ELEVENLABS_WEBHOOK_SECRET=...      # Secret HMAC pour valider les webhooks

# Optionnel — paramètres de scoring vocal
VOICE_WEIGHT=0.6                   # Poids du score vocal dans le total (défaut: 0.6)
SCREENING_PASS_THRESHOLD=60        # Score minimum pour accéder à l'oral (défaut: 60)
```

### Frontend (`.env.local`)
```bash
VITE_API_URL=http://localhost:8000          # URL du backend
VITE_ELEVENLABS_AGENT_ID=agent_...         # Pour mode direct (debug uniquement)
```

> En production, le frontend ne doit JAMAIS utiliser l'agent ID directement.
> Il doit toujours passer par la signed URL générée par le backend.

---

## Endpoints backend impliqués

| Méthode | Endpoint | Description |
|---------|----------|-------------|
| `POST` | `/api/v1/interviews/{id}/signed-url` | Génère une signed URL ElevenLabs |
| `POST` | `/api/v1/elevenlabs/webhook` | Reçoit le webhook post-conversation |
| `GET` | `/api/v1/interviews/{id}` | État de l'interview (inclut voice_score après scoring) |

### Exemple : génération de signed URL

**Request :**
```http
POST /api/v1/interviews/uuid-abc123/signed-url
Content-Type: application/json

{
  "candidate_name": "Marie Dupont"
}
```

**Response :**
```json
{
  "signed_url": "wss://api.elevenlabs.io/v1/convai/conversation?token=eyJ...",
  "interview_id": "uuid-abc123"
}
```

### Exemple : webhook ElevenLabs

**Request (envoyée par ElevenLabs) :**
```http
POST /api/v1/elevenlabs/webhook
X-ElevenLabs-Signature: sha256=abc123...
Content-Type: application/json

{
  "type": "conversation.ended",
  "conversation_id": "conv_xyz789",
  "agent_id": "agent_XXXXXXXX",
  "status": "completed",
  "transcript": [
    { "role": "agent", "message": "Bonjour ! Je suis l'assistant de recrutement Darty..." },
    { "role": "user", "message": "Bonjour, oui je suis prêt." }
  ],
  "metadata": {
    "start_time_unix_secs": 1710000000,
    "end_time_unix_secs": 1710000180,
    "call_duration_secs": 180
  },
  "conversation_initiation_client_data": {
    "interview_id": "uuid-abc123",
    "candidate_name": "Marie Dupont"
  }
}
```

---

## Intégration du composant React

### Installation
```bash
npm install @elevenlabs/react
```

### Usage dans votre router
```tsx
import { VoiceInterview } from "@/components/VoiceInterview";

// Dans votre page d'entretien vocal :
function InterviewVoicePage() {
  const { interviewId, candidateName } = useInterviewContext();
  const navigate = useNavigate();

  // Récupérer la signed URL depuis le backend
  const { data: signedUrlData } = useQuery({
    queryKey: ["signed-url", interviewId],
    queryFn: () => api.getSignedUrl(interviewId, candidateName),
  });

  return (
    <VoiceInterview
      interviewId={interviewId}
      candidateName={candidateName}
      signedUrl={signedUrlData?.signed_url}
      onComplete={(conversationId) => {
        // Rediriger vers la page de fin ou dashboard
        navigate(`/interview/${interviewId}/complete`);
      }}
    />
  );
}
```

### Page de test (debug)
```tsx
import { VoiceTest } from "@/pages/VoiceTest";

// Dans votre router (dev uniquement) :
{
  path: "/voice-test",
  element: import.meta.env.DEV ? <VoiceTest /> : <Navigate to="/" />,
}
```

---

## Tester localement

### 1. Démarrer le backend
```bash
cd hirevoice-backend
uvicorn app.main:app --reload --port 8000
```

### 2. Lancer le frontend
```bash
cd hirevoice-frontend
npm run dev
```

### 3. Accéder à la page de test
```
http://localhost:5173/voice-test
```

### 4. Test en mode direct (sans backend)
- Sélectionner "Agent ID direct" dans le select
- Coller l'Agent ID ElevenLabs
- Cliquer "Démarrer" → le navigateur va demander l'accès au micro
- La conversation démarre directement avec l'agent

### 5. Test avec signed URL (recommandé)
- S'assurer que le backend est démarré avec les bonnes variables d'env
- Sélectionner "Signed URL (via backend)"
- Renseigner l'Interview ID (doit exister en base)
- Cliquer "Démarrer"

---

## Limites du plan gratuit ElevenLabs

| Limite | Plan Free | Plan Starter | Plan Creator |
|--------|-----------|--------------|--------------|
| Minutes Conversational AI | 10 min/mois | 30 min/mois | 100 min/mois |
| Concurrent connections | 1 | 2 | 5 |
| Webhooks | Non | Oui | Oui |
| Custom agent | 1 | 3 | 10 |
| Signed URLs | Non | Oui | Oui |

> **Important :** Le plan gratuit ne supporte pas les webhooks ni les signed URLs.
> Pour la production, le plan **Starter** minimum est requis.
> Pour un déploiement avec plusieurs candidats simultanés, prévoir le plan **Creator** ou **Business**.

---

## Fallback si ElevenLabs est indisponible

Le composant `VoiceInterview` gère les erreurs réseau et affiche un message gracieux.

Pour un fallback applicatif complet, ajouter une vérification de santé avant de proposer l'entretien vocal :

```python
# backend/app/services/elevenlabs_service.py

async def health_check() -> bool:
    """Vérifie si l'API ElevenLabs est accessible."""
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            response = await client.get(
                "https://api.elevenlabs.io/v1/user",
                headers=_auth_headers(),
            )
        return response.status_code == 200
    except (httpx.TimeoutException, httpx.ConnectError):
        return False
```

```tsx
// Dans la page d'entretien vocal — vérifier avant d'afficher VoiceInterview

if (!elevenLabsHealthy) {
  return (
    <div className="fallback-message">
      <h2>Service vocal temporairement indisponible</h2>
      <p>
        Notre service d'entretien vocal rencontre un problème technique.
        Votre candidature est bien enregistrée — notre équipe vous contactera
        directement par téléphone dans les prochaines heures.
      </p>
    </div>
  );
}
```

---

## Scoring vocal post-conversation

Après réception du webhook, le backend déclenche le scoring :

1. Le transcript est envoyé à Claude (via `anthropic_service.py`) avec un prompt de scoring
2. Claude évalue : motivation, communication, gestion client, projection
3. Un score 0-100 est calculé et stocké dans `interviews.voice_score`
4. Le score total est recalculé : `total = 0.4 * screening_score + 0.6 * voice_score`
5. Si `total_score >= screening_pass_threshold` → statut `completed`, sinon `rejected`

---

## Sécurité

- **Signed URLs** : valides ~15 min, usage unique → le candidat ne peut pas réutiliser une URL expirée
- **Webhook signature** : HMAC-SHA256 vérifié avant traitement (`verify_webhook_signature()`)
- **PII** : les transcripts contiennent des données personnelles — stocker de manière chiffrée si nécessaire (Supabase RLS activé)
- **Agent ID** : ne jamais exposer dans le frontend en production — toujours passer par signed URL
