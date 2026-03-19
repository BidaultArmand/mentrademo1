import { useEffect, useRef, useState, useCallback } from "react";
import { useConversation } from "@elevenlabs/react";
import { AudioPermission } from "./AudioPermission";

// ── Types ─────────────────────────────────────────────────────────────────────

type Phase = "ready" | "permission" | "connecting" | "active" | "ended" | "error";

interface VoiceInterviewProps {
  interviewId: string;
  candidateName: string;
  /** ElevenLabs agent ID (public) or pass signedUrl instead */
  agentId?: string;
  /** Pre-generated signed URL from backend (preferred for production) */
  signedUrl?: string;
  onComplete: (conversationId: string) => void;
}

// ── Component ─────────────────────────────────────────────────────────────────

export function VoiceInterview({
  interviewId,
  candidateName,
  agentId,
  signedUrl,
  onComplete,
}: VoiceInterviewProps) {
  const [phase, setPhase] = useState<Phase>("ready");
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const conversationIdRef = useRef<string>("");
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Ref to track phase inside callbacks (avoids stale closures)
  const phaseRef = useRef<Phase>("ready");

  const updatePhase = useCallback((next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  // ElevenLabs conversation hook
  const conversation = useConversation({
    onConnect: () => {
      updatePhase("active");
      startTimer();
    },
    onDisconnect: () => {
      stopTimer();
      if (phaseRef.current !== "error") {
        updatePhase("ended");
        if (conversationIdRef.current) {
          onComplete(conversationIdRef.current);
        }
      }
    },
    onError: (error: string | Error) => {
      stopTimer();
      const msg = typeof error === "string" ? error : error.message;
      // Distinguish connection errors from mic errors
      if (msg.toLowerCase().includes("permission") || msg.toLowerCase().includes("micro")) {
        setErrorMessage("Accès au microphone refusé. Veuillez rafraîchir la page et réessayer.");
      } else {
        setErrorMessage("La connexion a été interrompue. Veuillez réessayer.");
      }
      updatePhase("error");
    },
  });

  // ── Timer ────────────────────────────────────────────────────────────────────

  const startTimer = useCallback(() => {
    setElapsedSeconds(0);
    timerRef.current = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
  }, []);

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => stopTimer();
  }, [stopTimer]);

  // Auto-end after 5 min (safety net)
  useEffect(() => {
    if (elapsedSeconds >= 300 && phaseRef.current === "active") {
      handleEnd();
    }
  }, [elapsedSeconds]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Actions ──────────────────────────────────────────────────────────────────

  const handlePermissionGranted = useCallback(async () => {
    updatePhase("connecting");
    try {
      const candidateContext = `Le candidat s'appelle ${candidateName}. Interview ID: ${interviewId}. Utilise son prénom pour personnaliser la conversation.`;

      const sessionConfig = signedUrl
        ? {
            signedUrl,
            overrides: {
              agent: {
                prompt: { prompt: candidateContext },
              },
            },
          }
        : {
            agentId: agentId!,
            overrides: {
              agent: {
                prompt: { prompt: candidateContext },
              },
            },
          };

      // ElevenLabs SDK returns the conversation ID as a string from startSession
      const conversationId = await conversation.startSession(sessionConfig as Parameters<typeof conversation.startSession>[0]);
      if (conversationId && typeof conversationId === "string") {
        conversationIdRef.current = conversationId;
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erreur de connexion";
      setErrorMessage(`Impossible de démarrer la session : ${msg}`);
      updatePhase("error");
    }
  }, [conversation, candidateName, interviewId, agentId, signedUrl, updatePhase]);

  const handleStart = useCallback(() => {
    updatePhase("permission");
  }, [updatePhase]);

  const handleEnd = useCallback(async () => {
    try {
      await conversation.endSession();
    } catch {
      // endSession may throw if already disconnected — onDisconnect will handle cleanup
    }
  }, [conversation]);

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <div className="voice-interview">
      {phase === "ready" && <ReadyScreen candidateName={candidateName} onStart={handleStart} />}

      {phase === "permission" && (
        <AudioPermission onGranted={handlePermissionGranted} />
      )}

      {phase === "connecting" && <ConnectingScreen />}

      {phase === "active" && (
        <ActiveScreen
          isSpeaking={conversation.isSpeaking}
          elapsedSeconds={elapsedSeconds}
          onEnd={handleEnd}
        />
      )}

      {phase === "ended" && <EndedScreen candidateName={candidateName} />}

      {phase === "error" && (
        <ErrorScreen
          message={errorMessage}
          onRetry={() => updatePhase("ready")}
        />
      )}
    </div>
  );
}

// ── Sub-screens ───────────────────────────────────────────────────────────────

function ReadyScreen({
  candidateName,
  onStart,
}: {
  candidateName: string;
  onStart: () => void;
}) {
  const firstName = candidateName.split(" ")[0];
  return (
    <div className="voice-screen voice-screen--ready">
      <div className="voice-screen__content">
        <div className="voice-screen__logo">
          <DartyLogo />
        </div>
        <h1 className="voice-screen__title">Entretien vocal Darty</h1>
        <p className="voice-screen__subtitle">Bonjour {firstName},</p>
        <p className="voice-screen__description">
          Vous avez réussi l'étape de pré-sélection écrite. Un recruteur Darty
          va maintenant vous poser quelques questions à l'oral.
        </p>
        <ul className="voice-screen__checklist">
          <li>Durée : environ 2 à 3 minutes</li>
          <li>Trouvez un endroit calme</li>
          <li>Parlez clairement et naturellement</li>
        </ul>
        <button className="voice-screen__cta" onClick={onStart}>
          Démarrer l'entretien
        </button>
      </div>
    </div>
  );
}

function ConnectingScreen() {
  return (
    <div className="voice-screen voice-screen--connecting">
      <div className="voice-screen__content voice-screen__content--centered">
        <div className="voice-screen__spinner" />
        <p className="voice-screen__status">Connexion en cours...</p>
      </div>
    </div>
  );
}

function ActiveScreen({
  isSpeaking,
  elapsedSeconds,
  onEnd,
}: {
  isSpeaking: boolean;
  elapsedSeconds: number;
  onEnd: () => void;
}) {
  const minutes = Math.floor(elapsedSeconds / 60);
  const seconds = elapsedSeconds % 60;
  const timeStr = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;

  return (
    <div className="voice-screen voice-screen--active">
      <div className="voice-screen__content voice-screen__content--centered">
        {/* Main visual indicator */}
        <div className={`voice-orb ${isSpeaking ? "voice-orb--speaking" : "voice-orb--listening"}`}>
          <div className="voice-orb__inner">
            {isSpeaking ? <SpeakerIcon /> : <MicIcon />}
          </div>
        </div>

        {/* Status label */}
        <p className="voice-screen__status">
          {isSpeaking ? "Le recruteur parle..." : "À vous de parler"}
        </p>

        {/* Timer */}
        <p className="voice-screen__timer">{timeStr}</p>

        {/* End button — subtle, bottom of screen */}
        <button
          className="voice-screen__end-button"
          onClick={onEnd}
          aria-label="Terminer l'entretien"
        >
          Terminer l'entretien
        </button>
      </div>
    </div>
  );
}

function EndedScreen({ candidateName }: { candidateName: string }) {
  const firstName = candidateName.split(" ")[0];
  return (
    <div className="voice-screen voice-screen--ended">
      <div className="voice-screen__content voice-screen__content--centered">
        <div className="voice-screen__check">✓</div>
        <h2 className="voice-screen__title">Merci {firstName} !</h2>
        <p className="voice-screen__description">
          Votre entretien vocal a bien été enregistré. L'équipe Darty analysera
          votre candidature et vous recontactera dans les prochains jours.
        </p>
      </div>
    </div>
  );
}

function ErrorScreen({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="voice-screen voice-screen--error">
      <div className="voice-screen__content voice-screen__content--centered">
        <div className="voice-screen__error-icon">!</div>
        <h2 className="voice-screen__title">Une erreur est survenue</h2>
        <p className="voice-screen__description">{message}</p>
        <button className="voice-screen__cta" onClick={onRetry}>
          Réessayer
        </button>
      </div>
    </div>
  );
}

// ── Icons ─────────────────────────────────────────────────────────────────────

function MicIcon() {
  return (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" x2="12" y1="19" y2="22" />
    </svg>
  );
}

function SpeakerIcon() {
  return (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
    </svg>
  );
}

function DartyLogo() {
  // Simple text logo placeholder — replace with actual SVG if available
  return (
    <span style={{ fontSize: "1.5rem", fontWeight: 700, color: "#e2001a" }}>
      DARTY
    </span>
  );
}
