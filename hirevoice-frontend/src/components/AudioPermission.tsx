import { useState } from "react";

type PermissionState = "idle" | "requesting" | "granted" | "denied" | "unsupported";

interface AudioPermissionProps {
  onGranted: () => void;
}

export function AudioPermission({ onGranted }: AudioPermissionProps) {
  const [state, setState] = useState<PermissionState>("idle");
  const [errorDetail, setErrorDetail] = useState<string>("");

  const requestPermission = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setState("unsupported");
      return;
    }

    setState("requesting");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // Stop tracks immediately — we just needed the permission
      stream.getTracks().forEach((track) => track.stop());
      setState("granted");
      onGranted();
    } catch (err) {
      if (err instanceof Error) {
        if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
          setState("denied");
          setErrorDetail(
            "Vous avez refusé l'accès au microphone. Veuillez l'autoriser dans les paramètres de votre navigateur."
          );
        } else if (err.name === "NotFoundError") {
          setState("unsupported");
          setErrorDetail("Aucun microphone détecté sur cet appareil.");
        } else {
          setState("denied");
          setErrorDetail(`Erreur inattendue : ${err.message}`);
        }
      }
    }
  };

  if (state === "granted") return null;

  return (
    <div className="audio-permission">
      <div className="audio-permission__card">
        {/* Icon */}
        <div
          className={`audio-permission__icon ${
            state === "denied" || state === "unsupported"
              ? "audio-permission__icon--error"
              : ""
          }`}
        >
          {state === "denied" || state === "unsupported" ? (
            <MicOffIcon />
          ) : (
            <MicIcon />
          )}
        </div>

        {/* Content */}
        {state === "idle" && (
          <>
            <h2 className="audio-permission__title">
              Accès au microphone requis
            </h2>
            <p className="audio-permission__description">
              Cet entretien se déroule en vocal. Nous avons besoin d'accéder à
              votre microphone pour que le recruteur puisse vous entendre.
            </p>
            <p className="audio-permission__note">
              Votre voix est traitée en temps réel et n'est pas enregistrée de
              manière permanente sans votre accord.
            </p>
            <button
              className="audio-permission__button"
              onClick={requestPermission}
            >
              Autoriser le microphone
            </button>
          </>
        )}

        {state === "requesting" && (
          <>
            <h2 className="audio-permission__title">
              Autorisation en cours...
            </h2>
            <p className="audio-permission__description">
              Une fenêtre va s'ouvrir dans votre navigateur. Cliquez sur
              "Autoriser" pour continuer.
            </p>
            <div className="audio-permission__spinner" />
          </>
        )}

        {state === "denied" && (
          <>
            <h2 className="audio-permission__title audio-permission__title--error">
              Microphone non autorisé
            </h2>
            <p className="audio-permission__description">{errorDetail}</p>
            <div className="audio-permission__instructions">
              <p>
                <strong>Sur Chrome :</strong> Cliquez sur l'icône cadenas dans
                la barre d'adresse → Microphone → Autoriser
              </p>
              <p>
                <strong>Sur Safari :</strong> Préférences → Sites web →
                Microphone → Autoriser
              </p>
            </div>
            <button
              className="audio-permission__button"
              onClick={requestPermission}
            >
              Réessayer
            </button>
          </>
        )}

        {state === "unsupported" && (
          <>
            <h2 className="audio-permission__title audio-permission__title--error">
              Microphone non disponible
            </h2>
            <p className="audio-permission__description">
              {errorDetail ||
                "Votre appareil ou navigateur ne supporte pas l'accès au microphone."}
            </p>
            <p className="audio-permission__note">
              Essayez depuis un autre navigateur (Chrome ou Safari recommandés)
              ou vérifiez que votre microphone est correctement branché.
            </p>
          </>
        )}
      </div>
    </div>
  );
}

function MicIcon() {
  return (
    <svg
      width="48"
      height="48"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" x2="12" y1="19" y2="22" />
    </svg>
  );
}

function MicOffIcon() {
  return (
    <svg
      width="48"
      height="48"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <line x1="2" x2="22" y1="2" y2="22" />
      <path d="M18.89 13.23A7.12 7.12 0 0 0 19 12v-2" />
      <path d="M5 10v2a7 7 0 0 0 12 5" />
      <path d="M15 9.34V5a3 3 0 0 0-5.68-1.33" />
      <path d="M9 9v3a3 3 0 0 0 5.12 2.12" />
      <line x1="12" x2="12" y1="19" y2="22" />
    </svg>
  );
}
