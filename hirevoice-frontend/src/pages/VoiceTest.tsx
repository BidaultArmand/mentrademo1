/**
 * VoiceTest — Page de debug standalone pour tester l'intégration ElevenLabs.
 *
 * Accès : /voice-test (à exclure du build de production via env ou router guard)
 */

import { useState, useCallback } from "react";
import { useConversation } from "@elevenlabs/react";

interface TranscriptEntry {
  role: "agent" | "user";
  message: string;
  timestamp: string;
}

export function VoiceTest() {
  // Config inputs
  const [agentId, setAgentId] = useState(
    import.meta.env.VITE_ELEVENLABS_AGENT_ID ?? ""
  );
  const [interviewId, setInterviewId] = useState("test-interview-001");
  const [candidateName, setCandidateName] = useState("Jean Test");
  const [useSignedUrl, setUseSignedUrl] = useState(false);
  const [backendUrl, setBackendUrl] = useState(
    import.meta.env.VITE_API_URL ?? "http://localhost:8000"
  );

  // State
  const [status, setStatus] = useState<string>("Déconnecté");
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [error, setError] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);

  const conversation = useConversation({
    onConnect: () => setStatus("Connecté ✓"),
    onDisconnect: () => setStatus("Déconnecté"),
    onMessage: (message: { source: string; message: string }) => {
      setTranscript((prev) => [
        ...prev,
        {
          role: message.source === "ai" ? "agent" : "user",
          message: message.message,
          timestamp: new Date().toLocaleTimeString("fr-FR"),
        },
      ]);
    },
    onError: (err: string | Error) => {
      const msg = typeof err === "string" ? err : err.message;
      setError(msg);
      setStatus("Erreur");
    },
  });

  const fetchSignedUrl = async (): Promise<string> => {
    const response = await fetch(
      `${backendUrl}/api/v1/interviews/${interviewId}/signed-url`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ candidate_name: candidateName }),
      }
    );
    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Backend error ${response.status}: ${text}`);
    }
    const data = await response.json();
    return data.signed_url;
  };

  const handleStart = useCallback(async () => {
    setError("");
    setTranscript([]);
    setIsLoading(true);

    try {
      // Request mic permission explicitly first
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());

      const contextPrompt = `Le candidat s'appelle ${candidateName}. Interview ID: ${interviewId}.`;

      if (useSignedUrl) {
        const url = await fetchSignedUrl();
        await conversation.startSession({
          signedUrl: url,
          overrides: { agent: { prompt: { prompt: contextPrompt } } },
        } as Parameters<typeof conversation.startSession>[0]);
      } else {
        if (!agentId) throw new Error("Agent ID requis");
        await conversation.startSession({
          agentId,
          overrides: { agent: { prompt: { prompt: contextPrompt } } },
        } as Parameters<typeof conversation.startSession>[0]);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [conversation, agentId, interviewId, candidateName, useSignedUrl, backendUrl]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleStop = useCallback(async () => {
    try {
      await conversation.endSession();
    } catch {
      // ignore
    }
  }, [conversation]);

  const isConnected = conversation.status === "connected";

  return (
    <div style={styles.page}>
      <h1 style={styles.title}>ElevenLabs Voice — Debug</h1>

      {/* Config panel */}
      <section style={styles.card}>
        <h2 style={styles.sectionTitle}>Configuration</h2>

        <label style={styles.label}>
          <span>Mode</span>
          <select
            style={styles.input}
            value={useSignedUrl ? "signed" : "direct"}
            onChange={(e) => setUseSignedUrl(e.target.value === "signed")}
          >
            <option value="direct">Agent ID direct (public)</option>
            <option value="signed">Signed URL (via backend)</option>
          </select>
        </label>

        {!useSignedUrl && (
          <label style={styles.label}>
            <span>Agent ID</span>
            <input
              style={styles.input}
              value={agentId}
              onChange={(e) => setAgentId(e.target.value)}
              placeholder="agent_XXXXXXXX"
            />
          </label>
        )}

        {useSignedUrl && (
          <label style={styles.label}>
            <span>Backend URL</span>
            <input
              style={styles.input}
              value={backendUrl}
              onChange={(e) => setBackendUrl(e.target.value)}
              placeholder="http://localhost:8000"
            />
          </label>
        )}

        <label style={styles.label}>
          <span>Interview ID</span>
          <input
            style={styles.input}
            value={interviewId}
            onChange={(e) => setInterviewId(e.target.value)}
            placeholder="uuid-..."
          />
        </label>

        <label style={styles.label}>
          <span>Nom du candidat</span>
          <input
            style={styles.input}
            value={candidateName}
            onChange={(e) => setCandidateName(e.target.value)}
            placeholder="Prénom Nom"
          />
        </label>
      </section>

      {/* Controls */}
      <section style={styles.card}>
        <h2 style={styles.sectionTitle}>
          Statut : <span style={statusColor(conversation.status)}>{status}</span>
        </h2>

        {conversation.status === "connected" && (
          <p style={{ margin: "0 0 12px", color: "#666" }}>
            {conversation.isSpeaking ? "🔊 Agent parle..." : "🎤 En attente de votre parole"}
          </p>
        )}

        <div style={styles.buttonRow}>
          <button
            style={styles.buttonStart}
            onClick={handleStart}
            disabled={isConnected || isLoading}
          >
            {isLoading ? "Connexion..." : "Démarrer"}
          </button>
          <button
            style={styles.buttonStop}
            onClick={handleStop}
            disabled={!isConnected}
          >
            Arrêter
          </button>
        </div>

        {error && <p style={styles.error}>{error}</p>}
      </section>

      {/* Transcript */}
      <section style={styles.card}>
        <h2 style={styles.sectionTitle}>Transcript en temps réel</h2>
        {transcript.length === 0 ? (
          <p style={{ color: "#999" }}>Démarrez une conversation pour voir le transcript.</p>
        ) : (
          <div style={styles.transcript}>
            {transcript.map((entry, i) => (
              <div
                key={i}
                style={{
                  ...styles.transcriptEntry,
                  alignSelf: entry.role === "agent" ? "flex-start" : "flex-end",
                  background: entry.role === "agent" ? "#f0f4ff" : "#f0fdf4",
                }}
              >
                <span style={styles.transcriptMeta}>
                  {entry.role === "agent" ? "Recruteur" : "Candidat"} · {entry.timestamp}
                </span>
                <p style={{ margin: 0 }}>{entry.message}</p>
              </div>
            ))}
          </div>
        )}

        {transcript.length > 0 && (
          <button
            style={styles.buttonSecondary}
            onClick={() => {
              const text = transcript
                .map((e) => `[${e.timestamp}] ${e.role === "agent" ? "Recruteur" : "Candidat"}: ${e.message}`)
                .join("\n");
              navigator.clipboard.writeText(text);
            }}
          >
            Copier le transcript
          </button>
        )}
      </section>
    </div>
  );
}

// ── Inline styles (no external CSS dependency for this debug page) ─────────────

function statusColor(status: string): React.CSSProperties {
  switch (status) {
    case "connected": return { color: "#16a34a" };
    case "connecting": return { color: "#d97706" };
    default: return { color: "#6b7280" };
  }
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    maxWidth: 680,
    margin: "0 auto",
    padding: "24px 16px",
    fontFamily: "system-ui, sans-serif",
    color: "#111",
  },
  title: {
    fontSize: "1.5rem",
    fontWeight: 700,
    marginBottom: 24,
    borderBottom: "2px solid #e5e7eb",
    paddingBottom: 12,
  },
  card: {
    background: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: 8,
    padding: 20,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: "1rem",
    fontWeight: 600,
    marginBottom: 16,
    marginTop: 0,
  },
  label: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
    marginBottom: 12,
    fontSize: "0.875rem",
    fontWeight: 500,
  },
  input: {
    padding: "8px 12px",
    border: "1px solid #d1d5db",
    borderRadius: 6,
    fontSize: "0.875rem",
    fontFamily: "monospace",
    width: "100%",
    boxSizing: "border-box",
  },
  buttonRow: {
    display: "flex",
    gap: 12,
    marginBottom: 12,
  },
  buttonStart: {
    background: "#16a34a",
    color: "#fff",
    border: "none",
    borderRadius: 6,
    padding: "10px 20px",
    cursor: "pointer",
    fontWeight: 600,
    fontSize: "0.875rem",
  },
  buttonStop: {
    background: "#dc2626",
    color: "#fff",
    border: "none",
    borderRadius: 6,
    padding: "10px 20px",
    cursor: "pointer",
    fontWeight: 600,
    fontSize: "0.875rem",
  },
  buttonSecondary: {
    background: "transparent",
    color: "#6b7280",
    border: "1px solid #d1d5db",
    borderRadius: 6,
    padding: "8px 16px",
    cursor: "pointer",
    fontSize: "0.8rem",
    marginTop: 12,
  },
  error: {
    color: "#dc2626",
    fontSize: "0.875rem",
    background: "#fef2f2",
    border: "1px solid #fecaca",
    borderRadius: 6,
    padding: "8px 12px",
    margin: 0,
  },
  transcript: {
    display: "flex",
    flexDirection: "column",
    gap: 10,
    maxHeight: 400,
    overflowY: "auto",
  },
  transcriptEntry: {
    borderRadius: 8,
    padding: "10px 14px",
    maxWidth: "85%",
  },
  transcriptMeta: {
    fontSize: "0.75rem",
    color: "#6b7280",
    display: "block",
    marginBottom: 4,
  },
};
