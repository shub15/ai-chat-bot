import { useCallback, useEffect, useRef, useState } from "react";

interface RecognitionAlternative {
  transcript: string;
}

interface RecognitionResult {
  isFinal: boolean;
  0: RecognitionAlternative;
  length: number;
}

interface RecognitionEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: RecognitionResult;
  };
}

interface RecognitionErrorEvent {
  error: string;
}

interface RecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
}

type RecognitionCtor = new () => RecognitionLike;

function getRecognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function recognitionErrorMessage(code: string): string {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone access is blocked. Allow the microphone in your browser settings, or type your reply instead.";
    case "audio-capture":
      return "No microphone was found. Check your device, or type your reply instead.";
    case "network":
      return "Voice recognition couldn't connect. Check your connection, or type your reply instead.";
    case "no-speech":
      return "I didn't catch anything. Tap the mic and try again, or type your reply.";
    case "language-not-supported":
      return "Voice recognition isn't available for English in this browser. You can type instead.";
    default:
      return "Voice input stopped unexpectedly. Tap the mic to try again, or type your reply.";
  }
}

function voiceScore(voice: SpeechSynthesisVoice): number {
  const name = voice.name.toLowerCase();
  const lang = voice.lang.toLowerCase();
  if (!lang.startsWith("en")) return -100;
  let score = 0;
  if (lang.startsWith("en-gb")) score += 40;
  else if (lang.startsWith("en-au") || lang.startsWith("en-ie")) score += 22;
  else if (lang.startsWith("en-us")) score += 12;

  const preferred = [
    "sonia",
    "libby",
    "google uk english female",
    "serena",
    "kate",
    "stephanie",
    "hazel",
    "samantha",
    "aria",
    "jenny",
    "natural",
  ];
  for (const p of preferred) {
    if (name.includes(p)) {
      score += 30;
      break;
    }
  }
  if (name.includes("female")) score += 16;
  if (/\bmale\b/.test(name)) score -= 26;
  if (voice.localService) score -= 4;
  return score;
}

function pickVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  const sorted = [...voices].sort((a, b) => voiceScore(b) - voiceScore(a));
  return sorted[0] ?? null;
}

function speechFriendly(text: string): string {
  return text
    .replace(/\s*[—–]\s*/g, ", ")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export interface UseSpeechOptions {
  onFinalResult: (text: string) => void;
}

export interface SpeechController {
  recognitionSupported: boolean;
  synthesisSupported: boolean;
  listening: boolean;
  interim: string;
  speaking: boolean;
  voiceEnabled: boolean;
  toggleVoice: () => void;
  startListening: () => void;
  stopListening: () => void;
  cancelListening: () => void;
  speak: (text: string) => void;
  cancelSpeech: () => void;
  error: string | null;
  clearError: () => void;
}

export function useSpeech({ onFinalResult }: UseSpeechOptions): SpeechController {
  const [recognitionSupported] = useState(() => getRecognitionCtor() !== null);
  const [synthesisSupported] = useState(
    () => typeof window !== "undefined" && "speechSynthesis" in window,
  );
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(synthesisSupported);
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<RecognitionLike | null>(null);
  const finalTextRef = useRef("");
  const suppressResultRef = useRef(false);
  const hadErrorRef = useRef(false);
  const onFinalRef = useRef(onFinalResult);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const voiceEnabledRef = useRef(voiceEnabled);
  const speakTimerRef = useRef<number | null>(null);

  onFinalRef.current = onFinalResult;
  voiceEnabledRef.current = voiceEnabled;

  /* Recognition ----------------------------------------------------------- */
  useEffect(() => {
    const Ctor = getRecognitionCtor();
    if (!Ctor) return;
    const recognition = new Ctor();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = "en-GB";
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setListening(true);
    };

    recognition.onresult = (event) => {
      let finalText = "";
      let interimText = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const transcript = result[0]?.transcript ?? "";
        if (result.isFinal) finalText += transcript;
        else interimText += transcript;
      }
      if (finalText) finalTextRef.current = `${finalTextRef.current} ${finalText}`.trim();
      setInterim(interimText.trim());
    };

    recognition.onerror = (event) => {
      if (event.error === "aborted") {
        setListening(false);
        return;
      }
      hadErrorRef.current = true;
      setError(recognitionErrorMessage(event.error));
      setListening(false);
    };

    recognition.onend = () => {
      setListening(false);
      setInterim("");
      const text = finalTextRef.current.trim();
      finalTextRef.current = "";
      if (suppressResultRef.current) {
        suppressResultRef.current = false;
        return;
      }
      if (text && !hadErrorRef.current) {
        setError(null);
        onFinalRef.current(text);
      }
    };

    recognitionRef.current = recognition;
    return () => {
      try {
        recognition.abort();
      } catch {
        // Recognition may already be idle.
      }
      recognitionRef.current = null;
    };
  }, []);

  /* Voices ---------------------------------------------------------------- */
  useEffect(() => {
    if (!synthesisSupported) return;
    const synth = window.speechSynthesis;
    const update = () => {
      voicesRef.current = synth.getVoices();
    };
    update();
    synth.addEventListener?.("voiceschanged", update);
    return () => {
      synth.removeEventListener?.("voiceschanged", update);
    };
  }, [synthesisSupported]);

  /* Cleanup on unmount ---------------------------------------------------- */
  useEffect(() => {
    return () => {
      if (speakTimerRef.current !== null) window.clearTimeout(speakTimerRef.current);
      if (synthesisSupported) window.speechSynthesis.cancel();
    };
  }, [synthesisSupported]);

  const cancelSpeech = useCallback(() => {
    if (speakTimerRef.current !== null) {
      window.clearTimeout(speakTimerRef.current);
      speakTimerRef.current = null;
    }
    if (synthesisSupported) window.speechSynthesis.cancel();
    setSpeaking(false);
  }, [synthesisSupported]);

  const stopListening = useCallback(() => {
    const recognition = recognitionRef.current;
    if (!recognition) return;
    try {
      recognition.stop();
    } catch {
      // Already stopped.
    }
  }, []);

  const cancelListening = useCallback(() => {
    const recognition = recognitionRef.current;
    if (!recognition) return;
    suppressResultRef.current = true;
    finalTextRef.current = "";
    try {
      recognition.abort();
    } catch {
      suppressResultRef.current = false;
    }
    setListening(false);
    setInterim("");
  }, []);

  const startListening = useCallback(() => {
    const recognition = recognitionRef.current;
    if (!recognition) {
      setError("Voice input isn't supported in this browser. You can type your reply instead.");
      return;
    }
    cancelSpeech();
    setError(null);
    hadErrorRef.current = false;
    suppressResultRef.current = false;
    finalTextRef.current = "";
    setInterim("");
    try {
      recognition.start();
      setListening(true);
    } catch {
      setError("Voice input is already active. Tap the mic to stop, then try again.");
    }
  }, [cancelSpeech]);

  const speak = useCallback(
    (text: string) => {
      if (!synthesisSupported || !voiceEnabledRef.current) return;
      const synth = window.speechSynthesis;
      const spoken = speechFriendly(text);
      if (!spoken) return;

      if (speakTimerRef.current !== null) {
        window.clearTimeout(speakTimerRef.current);
        speakTimerRef.current = null;
      }
      synth.cancel();

      const utterance = new SpeechSynthesisUtterance(spoken);
      const voice = pickVoice(voicesRef.current.length > 0 ? voicesRef.current : synth.getVoices());
      if (voice) {
        utterance.voice = voice;
        utterance.lang = voice.lang;
      } else {
        utterance.lang = "en-GB";
      }
      utterance.rate = 0.93;
      utterance.pitch = 1.02;
      utterance.volume = 1;

      utterance.onstart = () => setSpeaking(true);
      utterance.onend = () => setSpeaking(false);
      utterance.onerror = () => setSpeaking(false);

      // A short gap after cancel() makes Chrome and Edge much more reliable.
      speakTimerRef.current = window.setTimeout(() => {
        speakTimerRef.current = null;
        if (!voiceEnabledRef.current) return;
        try {
          synth.speak(utterance);
        } catch {
          setSpeaking(false);
        }
      }, 70);
    },
    [synthesisSupported],
  );

  const toggleVoice = useCallback(() => {
    setVoiceEnabled((enabled) => {
      const next = !enabled;
      if (!next) {
        if (speakTimerRef.current !== null) window.clearTimeout(speakTimerRef.current);
        if (synthesisSupported) window.speechSynthesis.cancel();
        setSpeaking(false);
      }
      return next;
    });
  }, [synthesisSupported]);

  const clearError = useCallback(() => setError(null), []);

  return {
    recognitionSupported,
    synthesisSupported,
    listening,
    interim,
    speaking,
    voiceEnabled,
    toggleVoice,
    startListening,
    stopListening,
    cancelListening,
    speak,
    cancelSpeech,
    error,
    clearError,
  };
}
