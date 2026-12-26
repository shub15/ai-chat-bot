import { useCallback, useEffect, useRef, useState } from "react";
import { DebriefView } from "./components/DebriefView";
import { Landing } from "./components/Landing";
import { SessionView } from "./components/SessionView";
import { getDebrief } from "./engine/feedback";
import {
  endConversation,
  respond,
  resumeFromSupport,
  startConversation,
} from "./engine/margaret";
import { makeMessage } from "./engine/state";
import type {
  Debrief,
  EndReason,
  MargaretState,
  TranscriptMessage,
} from "./engine/types";
import { useSpeech } from "./hooks/useSpeech";

type View = "landing" | "session" | "debrief";

interface SessionModel {
  state: MargaretState;
  messages: TranscriptMessage[];
}

export default function App() {
  const [view, setView] = useState<View>("landing");
  const [session, setSession] = useState<SessionModel | null>(null);
  const [debrief, setDebrief] = useState<Debrief | null>(null);

  const sessionRef = useRef<SessionModel | null>(null);
  sessionRef.current = session;
  const introTimerRef = useRef<number | null>(null);
  const submitRef = useRef<(text: string) => void>(() => {});

  const speech = useSpeech({
    onFinalResult: (text) => submitRef.current(text),
  });

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [view]);

  useEffect(() => {
    return () => {
      if (introTimerRef.current !== null) window.clearTimeout(introTimerRef.current);
    };
  }, []);

  const startNewSession = useCallback(() => {
    if (introTimerRef.current !== null) window.clearTimeout(introTimerRef.current);
    speech.cancelListening();
    speech.cancelSpeech();
    speech.clearError();

    const now = Date.now();
    const started = startConversation(now);
    const model: SessionModel = { state: started.state, messages: started.replies };
    setSession(model);
    sessionRef.current = model;
    setDebrief(null);
    setView("session");

    const intro = started.replies.find((message) => message.role === "margaret");
    if (intro) {
      introTimerRef.current = window.setTimeout(() => {
        speech.speak(intro.text);
      }, 280);
    }
  }, [speech]);

  const submitText = useCallback(
    (raw: string) => {
      const current = sessionRef.current;
      const text = raw.trim();
      if (!current || !text || current.state.phase !== "roleplay") return;

      speech.cancelListening();
      speech.cancelSpeech();
      speech.clearError();

      const now = Date.now();
      const studentMessage = makeMessage("student", "dialogue", text, now, "student");
      const result = respond(current.state, text, now);
      const next: SessionModel = {
        state: result.state,
        messages: [...current.messages, studentMessage, ...result.replies],
      };
      sessionRef.current = next;
      setSession(next);

      if (result.pausedForSupport) {
        speech.cancelSpeech();
        return;
      }
      const spoken = [...result.replies]
        .reverse()
        .find((message) => message.role === "margaret" && message.kind === "dialogue");
      if (spoken) speech.speak(spoken.text);
    },
    [speech],
  );
  submitRef.current = submitText;

  const handleResume = useCallback(() => {
    const current = sessionRef.current;
    if (!current || current.state.phase !== "ooc") return;
    speech.clearError();
    const result = resumeFromSupport(current.state, Date.now());
    if (result.replies.length === 0) return;
    const next: SessionModel = {
      state: result.state,
      messages: [...current.messages, ...result.replies],
    };
    sessionRef.current = next;
    setSession(next);

    const spoken = [...result.replies]
      .reverse()
      .find((message) => message.role === "margaret" && message.kind === "dialogue");
    if (spoken) speech.speak(spoken.text);
  }, [speech]);

  const finishSession = useCallback(
    (reason: EndReason) => {
      const current = sessionRef.current;
      if (!current) return;
      if (introTimerRef.current !== null) {
        window.clearTimeout(introTimerRef.current);
        introTimerRef.current = null;
      }
      speech.cancelListening();
      speech.cancelSpeech();
      speech.clearError();

      const now = Date.now();
      const effectiveReason: EndReason =
        current.state.phase === "ooc" ? "support-paused" : reason;
      const ended = endConversation(current.state, effectiveReason, now);
      const next: SessionModel = { state: ended.state, messages: current.messages };
      sessionRef.current = next;
      setSession(next);
      setDebrief(getDebrief(ended.state, now));
      setView("debrief");
    },
    [speech],
  );

  const handleEnd = useCallback(() => {
    finishSession("student-ended");
  }, [finishSession]);

  const handleTimeUp = useCallback(() => {
    finishSession("time-limit");
  }, [finishSession]);

  const goHome = useCallback(() => {
    if (introTimerRef.current !== null) {
      window.clearTimeout(introTimerRef.current);
      introTimerRef.current = null;
    }
    speech.cancelListening();
    speech.cancelSpeech();
    speech.clearError();
    setView("landing");
  }, [speech]);

  if (view === "session" && session) {
    return (
      <SessionView
        state={session.state}
        messages={session.messages}
        speech={speech}
        onSubmit={submitText}
        onResume={handleResume}
        onEnd={handleEnd}
        onTimeUp={handleTimeUp}
      />
    );
  }

  if (view === "debrief" && debrief && session) {
    return (
      <DebriefView
        debrief={debrief}
        messages={session.messages}
        onRetry={startNewSession}
        onHome={goHome}
      />
    );
  }

  return (
    <Landing
      onStart={startNewSession}
      recognitionSupported={speech.recognitionSupported}
    />
  );
}
