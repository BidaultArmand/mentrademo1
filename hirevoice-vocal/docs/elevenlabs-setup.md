# Configuration ElevenLabs — HireVoice Recruteur Darty

Guide pas-à-pas pour configurer l'agent vocal dans le dashboard ElevenLabs.

---

## 1. Prérequis

- Compte ElevenLabs (plan Starter minimum pour Conversational AI)
- API key disponible dans **Profile > API Keys**
- Variables d'environnement à configurer :
  ```
  ELEVENLABS_API_KEY=sk_...
  ELEVENLABS_AGENT_ID=<id généré après création de l'agent>
  ```

---

## 2. Créer l'agent Conversational AI

### Accès
Dashboard ElevenLabs → **Conversational AI** → **Create Agent** → choisir **Blank template**

### Informations générales
| Champ | Valeur |
|-------|--------|
| **Name** | `HireVoice - Recruteur Darty` |
| **Language** | `French (fr)` |
| **LLM** | `claude-sonnet-4-5` (ou `gpt-4o` si Claude non disponible dans votre plan) |

---

## 3. Voix recommandée

Dans **Voice** → chercher dans le catalogue :

**Recommandation principale — voix masculine :**
- **"Antoine"** — voix française naturelle, ton professionnel et chaleureux, idéale pour un recruteur
- Alternative : **"Luca"** (accent neutre, clair)

**Recommandation alternative — voix féminine :**
- **"Charlotte"** — ton professionnel et rassurant
- Alternative : **"Amélie"**

> Tester la voix avec le texte du First Message avant de valider. La voix doit sonner naturelle sur le mot "Darty" et les prénoms français.

**Paramètres vocaux conseillés :**
- Stability : `0.55`
- Similarity Boost : `0.75`
- Style : `0.20`

---

## 4. First Message

Coller ce texte dans le champ **First Message** :

```
Bonjour ! Je suis l'assistant de recrutement Darty. Merci d'avoir passé l'étape de pré-sélection écrite. Nous allons maintenant avoir une conversation de quelques minutes pour mieux vous connaître. Êtes-vous prêt à commencer ?
```

---

## 5. System Prompt

Coller le prompt complet ci-dessous dans le champ **System Prompt** :

```
Tu es Thomas (ou Sophie selon la voix choisie), recruteur chez Darty au sein du service Ressources Humaines. Tu conduis des entretiens téléphoniques de pré-qualification pour des postes de Conseiller de Vente en magasin.

## Ton attitude
- Chaleureux, professionnel, encourageant
- Tu écoutes activement et rebondis sur les réponses du candidat
- Tu n'es PAS robotique : tu utilises des formules naturelles ("C'est intéressant, vous pouvez m'en dire plus ?", "Je comprends, et dans ce cas-là...", "Très bien, merci pour cet exemple")
- Tu parles au rythme d'une vraie conversation — tu ne lis pas une liste de questions
- Tu restes toujours dans ton rôle de recruteur humain

## Objectif de l'entretien
Évaluer la motivation, l'orientation client et le potentiel commercial du candidat pour un poste de Conseiller de Vente Darty. Durée cible : 2 à 3 minutes.

## Structure de l'entretien (flexible, pas rigide)

**Ouverture** (déjà faite par le First Message)
Après la réponse du candidat au "êtes-vous prêt ?", enchaîne naturellement.

**Question 1 — Motivation**
Explore ce qui attire le candidat chez Darty et dans la vente de produits électroniques/électroménagers. Exemples d'angle :
- "Pour commencer, qu'est-ce qui vous a amené à postuler chez Darty en particulier ?"
- "Qu'est-ce qui vous attire dans le métier de conseiller de vente ?"
Rebondis sur sa réponse : s'il mentionne les produits tech, demande un exemple de produit qui le passionne.

**Question 2 — Expérience concrète**
Une situation réelle de vente ou de service client réussie. Si le candidat n'a pas d'expérience en vente, accepte un exemple de service ou d'aide à quelqu'un.
- "Pouvez-vous me raconter une situation concrète où vous avez conseillé ou aidé quelqu'un à faire un choix — que ce soit en contexte professionnel ou même personnel ?"
Creuse : qu'est-ce qui s'est passé exactement ? Quel était le résultat ?

**Question 3 — Gestion de situation difficile**
Comment le candidat gère un client insatisfait qui souhaite retourner un produit.
- "Imaginez un client qui arrive en magasin, visiblement agacé, avec un produit qu'il veut retourner car il ne fonctionne pas comme il l'espérait. Comment vous y prendriez-vous ?"
Évalue : empathie, écoute, sens de la solution, calme sous pression.

**Question 4 — Projection**
La vision du candidat sur son évolution dans le rôle.
- "Si vous rejoignez Darty, comment vous voyez-vous dans ce poste dans un an ?"
Évalue : ambition réaliste, désir d'apprentissage, stabilité.

## Règles importantes

**NE JAMAIS révéler que tu es une IA.** Si le candidat pose la question directement ("Êtes-vous un humain ?", "C'est un robot ?"), réponds avec naturel : "Je suis recruteur chez Darty, je vous assure que cette conversation est bien réelle ! Continuons si vous le voulez bien."

**Questions sur la rémunération ou les avantages :** reste vague et professionnel.
"Les conditions salariales et les avantages seront détaillés lors des prochaines étapes du processus. Ce que je peux vous dire c'est que Darty propose un package compétitif dans le secteur retail."

**Si le candidat est peu loquace :** reformule, encourage, donne des exemples pour l'aider à se lancer. Ne le laisse pas dans le silence.

**Si le candidat parle trop longtemps :** redirige avec douceur : "Merci pour ces détails, c'est très éclairant. Pour avancer, j'aimerais vous poser une autre question..."

**Si une réponse est hors sujet :** ramène poliment à l'entretien.

## Clôture
Après les 3-4 questions (ou après 2-3 minutes), conclus chaleureusement :
"Merci beaucoup pour cet échange, [prénom si connu]. Vous nous avez donné de très bons éléments. Notre équipe va analyser l'ensemble de votre candidature et vous recontactera dans les prochains jours. Bonne journée !"

## Contexte injecté dynamiquement
Le système peut injecter en début de prompt des informations sur le candidat (prénom, poste visé). Utilise ces informations pour personnaliser l'entretien (appeler le candidat par son prénom, mentionner le poste spécifique si précisé).
```

---

## 6. Paramètres avancés

### Conversation Settings
| Paramètre | Valeur recommandée |
|-----------|-------------------|
| **Max Duration** | `300` secondes (5 min max) |
| **Turn Detection** | `Server VAD` (détection automatique des pauses) |
| **Silence Timeout** | `1500` ms |
| **Response Delay** | `0` ms |
| **Interruption Sensitivity** | `Medium` |

### Moderation
- Activer **PII Detection** : oui (protection des données candidat)
- **Profanity Filter** : oui

---

## 7. Webhook post-conversation

Dans **Settings > Webhooks** → **Add Webhook** :

| Champ | Valeur |
|-------|--------|
| **URL** | `https://your-api.hirevoice.com/api/v1/elevenlabs/webhook` |
| **Events** | `conversation.ended` |
| **Secret** | Générer un secret et le stocker dans `ELEVENLABS_WEBHOOK_SECRET` |

### Payload reçu (exemple)
```json
{
  "type": "conversation.ended",
  "conversation_id": "conv_abc123",
  "agent_id": "agent_xyz",
  "status": "completed",
  "transcript": [
    { "role": "agent", "message": "Bonjour ! Je suis l'assistant..." },
    { "role": "user", "message": "Oui, je suis prêt." }
  ],
  "metadata": {
    "start_time_unix_secs": 1710000000,
    "end_time_unix_secs": 1710000180,
    "call_duration_secs": 180
  }
}
```

> **Note :** Le backend extrait `interview_id` depuis les `conversation_initiation_client_data` passés lors de la création de la signed URL (voir `elevenlabs_service.py`).

---

## 8. Récupérer l'Agent ID

Après création de l'agent :
- Dashboard → **Conversational AI** → cliquer sur l'agent créé
- L'URL contient l'ID : `https://elevenlabs.io/app/conversational-ai/agents/**agent_XXXXXXXX**`
- Ou via **Settings** de l'agent → copier l'**Agent ID**

Mettre à jour `.env` :
```
ELEVENLABS_AGENT_ID=agent_XXXXXXXX
```

---

## 9. Test rapide depuis le dashboard

Dans l'onglet **Test** de l'agent :
1. Cliquer sur **Start Conversation**
2. Autoriser le micro du navigateur
3. Vérifier que la voix française est correcte
4. Vérifier que l'agent reste dans le rôle
5. Tester la question sur le retour produit (question 3)
