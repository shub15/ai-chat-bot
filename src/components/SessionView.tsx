import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { TRAINER, SESSION_LIMIT_SECONDS } from "../engine/config";
import { getMemoryChips } from "../engine/margaret";
import type { MargaretState, TranscriptMessage } from "../engine/types";
import type { SpeechController } from "../hooks/useSpeech";
import {
  ArrowRightIcon,
  ChevronDownIcon,
  ClockIcon,
  CloseIcon,
  FlowerIcon,
  FlowerMark,
  HeartIcon,
  MailIcon,
  MicIcon,
  PauseIcon,
  PhoneIcon,
  SendIcon,
  ShieldIcon,
  SparkleIcon,
  StopIcon,
  VolumeIcon,
  VolumeOffIcon,
} from "./Icons";
import { Portrait } from "./Portrait";

interface SessionViewProps {
  state: MargaretState;
  messages: TranscriptMessage[];
  speech: SpeechController;
  onSubmit: (text: string) => void;
  onResume: () => void;
  onEnd: () => void;
  onTimeUp: () => void;
}

function formatTime(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

/* -------------------------------------------------------------------------- */
/* Transcript                                                                 */
/* -------------------------------------------------------------------------- */

function Transcript({
  messages,
  interim,
}: {
  messages: TranscriptMessage[];
  interim: string;
}) {
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, interim]);

  return (
    <div className="transcript" role="log" aria-live="polite" aria-label="Conversation transcript">
      {messages.map((message) => {
        if (message.kind === "resume") {
          return (
            <div className="transcript-divider" key={message.id}>
              <span>{message.text}</span>
            </div>
          );
        }
        if (message.kind === "ooc") {
          const paragraphs = message.text.split(/\n{2,}/);
          return (
            <div className="ooc-message" key={message.id}>
              <div className="ooc-message-head">
                <span className="ooc-icon">
                  <HeartIcon width={17} height={17} />
                </span>
                <span>Out of character · a pause for you</span>
              </div>
              {paragraphs.map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
            </div>
          );
        }
        if (message.role === "student") {
          return (
            <div className="message message--student" key={message.id}>
              <span className="message-label">You</span>
              <div className="bubble bubble--student">{message.text}</div>
            </div>
          );
        }
        return (
          <div className="message message--margaret" key={message.id}>
            <span className="msg-avatar" aria-hidden="true">
              M
            </span>
            <div className="message-body">
              <span className="message-label">Margaret</span>
              <div className="bubble bubble--margaret">{message.text}</div>
            </div>
          </div>
        );
      })}
      {interim && (
        <div className="message message--student message--interim">
          <span className="message-label">You · listening</span>
          <div className="bubble bubble--student bubble--interim">{interim}</div>
        </div>
      )}
      <div ref={endRef} />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Support panel (out of character)                                           */
/* -------------------------------------------------------------------------- */

function SupportPanel({
  state,
  onResume,
  onEnd,
}: {
  state: MargaretState;
  onResume: () => void;
  onEnd: () => void;
}) {
  const latest = state.oocEvents[state.oocEvents.length - 1];
  const urgent = latest?.severity === "urgent";
  const telHref = `tel:${TRAINER.phone.replace(/\s+/g, "")}`;
  const mailHref = `mailto:${TRAINER.email}?subject=${encodeURIComponent(
    "Support after Margaret Practice Lab session",
  )}`;

  return (
    <section
      className={`support-panel${urgent ? " support-panel--urgent" : ""}`}
      aria-label="Out-of-character support"
    >
      <div className="support-top">
        <span className="support-heart">
          <HeartIcon width={22} height={22} />
        </span>
        <div>
          <span className="eyebrow eyebrow--terracotta">
            <span className="eyebrow-dot" aria-hidden="true" />
            Out of character · the scenario is paused
          </span>
          <h2>
            {urgent
              ? "Let’s stop here. Your safety comes first."
              : "You matter more than this exercise."}
          </h2>
        </div>
      </div>

      <p className="support-lede">
        {urgent
          ? "I’m an AI training simulator, not a crisis service. I’m not going to continue the role-play just now. Please reach out to a real person who can support you."
          : "I’m an AI training simulator—not a real carer—and how you’re feeling matters more than finishing this scenario. Take a slow breath. You don’t have to carry on."}
      </p>

      <div className="trainer-card">
        <div className="trainer-avatar" aria-hidden="true">
          PS
        </div>
        <div className="trainer-details">
          <span className="trainer-kicker">Speak to your trainer</span>
          <strong>{TRAINER.name}</strong>
          <span>{TRAINER.role} · Example contact</span>
        </div>
        <div className="trainer-actions">
          <a className="btn btn-small btn-outline" href={telHref}>
            <PhoneIcon width={16} height={16} />
            Call
          </a>
          <a className="btn btn-small btn-outline" href={mailHref}>
            <MailIcon width={16} height={16} />
            Email
          </a>
        </div>
      </div>

      <p className="support-safety">
        <ShieldIcon width={17} height={17} />
        {urgent
          ? "If you are in immediate danger, call your local emergency number now. Stay with someone you trust, and contact your trainer before coming back to the scenario."
          : "If you are in immediate danger, call your local emergency number. Otherwise, contact your trainer or someone you trust before deciding whether to continue."}
      </p>

      <div className="support-actions">
        {urgent ? (
          <span className="support-locked">
            <ShieldIcon width={16} height={16} />
            Continuing is disabled after a crisis disclosure
          </span>
        ) : (
          <button type="button" className="btn btn-outline" onClick={onResume}>
            I’m okay — continue
          </button>
        )}
        <button type="button" className="btn btn-primary" onClick={onEnd}>
          End &amp; see my reflection
          <ArrowRightIcon width={17} height={17} />
        </button>
      </div>
      <p className="support-footnote">
        {urgent
          ? "Your practice so far is saved for your reflection."
          : "You can also end here and see your reflection. Both choices are okay."}
      </p>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Composer                                                                   */
/* -------------------------------------------------------------------------- */

function Composer({
  speech,
  onSubmit,
}: {
  speech: SpeechController;
  onSubmit: (text: string) => void;
}) {
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setDraft("");
    onSubmit(text);
  };

  const toggleMic = () => {
    if (speech.listening) {
      speech.stopListening();
    } else {
      speech.startListening();
      inputRef.current?.focus({ preventScroll: true });
    }
  };

  const helper = !speech.recognitionSupported
    ? "Live voice input isn’t supported in this browser—typing works just as well. Margaret still replies aloud where available."
    : speech.voiceEnabled
      ? "Tap the microphone and speak, or type below. Margaret replies aloud."
      : "Voice replies are off. Tap the speaker icon above to turn them back on.";

  return (
    <div className="composer-wrap">
      {speech.error && (
        <div className="composer-alert" role="alert">
          <span>{speech.error}</span>
          <button type="button" onClick={speech.clearError} aria-label="Dismiss message">
            <CloseIcon width={16} height={16} />
          </button>
        </div>
      )}

      {speech.listening && (
        <div className="listening-banner" role="status">
          <span className="listening-bars" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
            <i />
          </span>
          <span>
            <strong>Listening…</strong>{" "}
            {speech.interim ? "Keep going, or tap stop when you’ve finished." : "Say what you’d like to ask Margaret."}
          </span>
          <button type="button" className="listening-stop" onClick={speech.stopListening}>
            Stop
          </button>
        </div>
      )}

      <form className="composer" onSubmit={handleSubmit}>
        <button
          type="button"
          className={`mic-button${speech.listening ? " is-listening" : ""}`}
          onClick={toggleMic}
          disabled={!speech.recognitionSupported}
          aria-pressed={speech.listening}
          aria-label={speech.listening ? "Stop listening" : "Speak to Margaret"}
          title={
            speech.recognitionSupported
              ? speech.listening
                ? "Stop listening"
                : "Tap to speak"
              : "Voice input isn’t supported in this browser"
          }
        >
          {speech.listening ? (
            <StopIcon width={22} height={22} />
          ) : (
            <MicIcon width={24} height={24} />
          )}
        </button>

        <label className="sr-only" htmlFor="student-message">
          Your reply to Margaret
        </label>
        <input
          id="student-message"
          ref={inputRef}
          className="composer-input"
          type="text"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder={
            speech.listening ? "Listening… tap stop when you’re done" : "Or type what you’d say to Margaret…"
          }
          autoComplete="off"
          maxLength={600}
          disabled={speech.listening}
        />
        <button
          type="submit"
          className="send-button"
          disabled={!draft.trim() || speech.listening}
          aria-label="Send reply"
          title="Send reply"
        >
          <SendIcon width={19} height={19} />
        </button>
      </form>

      <p className="composer-helper">
        <span className={`helper-dot${speech.listening ? " is-live" : ""}`} aria-hidden="true" />
        {helper}
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Session                                                                    */
/* -------------------------------------------------------------------------- */

export function SessionView({
  state,
  messages,
  speech,
  onSubmit,
  onResume,
  onEnd,
  onTimeUp,
}: SessionViewProps) {
  const [now, setNow] = useState(() => Date.now());
  const timeUpFired = useRef(false);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const elapsed = state.startedAt
    ? Math.max(0, Math.floor((now - state.startedAt) / 1000))
    : 0;
  const remaining = Math.max(0, SESSION_LIMIT_SECONDS - elapsed);
  const progress = Math.min(1, remaining / SESSION_LIMIT_SECONDS);
  const timeLow = remaining <= 60;

  useEffect(() => {
    if (remaining <= 0 && !timeUpFired.current && state.phase !== "ended") {
      timeUpFired.current = true;
      onTimeUp();
    }
  }, [remaining, onTimeUp, state.phase]);

  const chips = useMemo(() => getMemoryChips(state, 6), [state]);
  const inSupport = state.phase === "ooc";
  const endedByMargaret = state.phase === "ended";
  const statusLabel = inSupport
    ? "Paused for support"
    : endedByMargaret
      ? "Conversation ended"
      : speech.speaking
        ? "Margaret is speaking"
        : speech.listening
          ? "Margaret is listening"
          : "In character";

  return (
    <div className="session-screen">
      <header className="session-header">
        <div className="container session-header-inner">
          <div className="brand brand--compact">
            <FlowerMark className="brand-mark" />
            <span className="brand-copy">
              <strong>Margaret</strong>
              <span>Practice Lab</span>
            </span>
          </div>

          <div className="session-title-block">
            <span className={`session-status${inSupport ? " is-paused" : ""}`}>
              <span className="live-dot" aria-hidden="true" />
              {inSupport ? "Out of character" : endedByMargaret ? "Session ended" : "Live practice"}
            </span>
            <span className="session-scene">Rosewood House · Morning shift</span>
          </div>

          <div className="session-controls">
            <div
              className={`timer-pill${timeLow ? " is-low" : ""}`}
              title="Time remaining in this practice session"
            >
              <ClockIcon width={16} height={16} />
              <span>{formatTime(remaining)}</span>
            </div>
            <button
              type="button"
              className="icon-button"
              onClick={speech.toggleVoice}
              disabled={!speech.synthesisSupported}
              aria-pressed={speech.voiceEnabled}
              aria-label={speech.voiceEnabled ? "Turn Margaret’s voice off" : "Turn Margaret’s voice on"}
              title={
                speech.synthesisSupported
                  ? speech.voiceEnabled
                    ? "Margaret’s voice is on"
                    : "Margaret’s voice is off"
                  : "Voice replies aren’t supported in this browser"
              }
            >
              {speech.voiceEnabled ? (
                <VolumeIcon width={19} height={19} />
              ) : (
                <VolumeOffIcon width={19} height={19} />
              )}
            </button>
            <button
              type="button"
              className="btn btn-small btn-outline end-button"
              onClick={onEnd}
            >
              End &amp; reflect
            </button>
          </div>
        </div>
        <div className="session-progress" aria-hidden="true">
          <span style={{ width: `${Math.round((1 - progress) * 100)}%` }} />
        </div>
      </header>

      <main className="container session-layout">
        <aside className="session-side">
          <div className="session-portrait-card">
            <div className="session-portrait">
              <Portrait className="portrait-svg" />
              <div className={`portrait-status${speech.speaking ? " is-speaking" : ""}${inSupport ? " is-paused" : ""}`}>
                {speech.speaking && !inSupport ? (
                  <span className="speaking-bars" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                    <i />
                  </span>
                ) : inSupport ? (
                  <PauseIcon width={12} height={12} />
                ) : (
                  <span className="live-dot" aria-hidden="true" />
                )}
                {statusLabel}
              </div>
            </div>
            <div className="session-identity">
              <div>
                <h1>Margaret Ellison</h1>
                <p>82 · Rosewood House</p>
              </div>
              <span className="session-chip">Mild memory loss</span>
            </div>
          </div>

          <div className="memory-card">
            <div className="memory-head">
              <span className="memory-icon">
                <SparkleIcon width={17} height={17} />
              </span>
              <h2>What Margaret has picked up</h2>
            </div>
            <p className="memory-help">
              Her memory isn’t perfect, but she holds on to what matters. Ask her what she
              remembers.
            </p>
            {chips.length > 0 ? (
              <ul className="memory-chips" aria-label="Details Margaret has picked up">
                {chips.map((chip, index) => (
                  <li key={`${chip.kind}-${chip.value}-${index}`} className={`memory-chip memory-chip--${chip.kind}`}>
                    <span>{chip.label}</span>
                    <strong>{chip.value}</strong>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="memory-empty">
                Nothing yet. Introduce yourself, or ask what’s on her mind.
              </p>
            )}
            {chips.length > 0 && (
              <p className="memory-foot">
                Try asking: <em>“What do you remember about our plan?”</em>
              </p>
            )}
          </div>
        </aside>

        <section className="conversation-card" aria-label="Conversation with Margaret">
          <div className="conversation-top">
            <div className="conversation-scene">
              <span className="scene-icon" aria-hidden="true">
                <FlowerIcon width={18} height={18} />
              </span>
              <div>
                <strong>{inSupport ? "Role-play paused" : endedByMargaret ? "Margaret has ended the conversation" : "A quiet morning at Rosewood House"}</strong>
                <span>
                  {inSupport
                    ? "You’re out of character. Take your time."
                    : endedByMargaret
                      ? "Take a breath, then read your reflection."
                      : "Margaret has declined a shower twice this morning."}
                </span>
              </div>
            </div>
            <span className="turn-count">
              {state.studentTurns.length} {state.studentTurns.length === 1 ? "reply" : "replies"}
            </span>
          </div>

          <div className="mobile-identity">
            <span className="mobile-identity-avatar" aria-hidden="true">
              M
            </span>
            <span className="mobile-identity-copy">
              <strong>Margaret Ellison</strong>
              <span>82 · Rosewood House · Mild memory loss</span>
            </span>
            <span className={`mobile-identity-status${speech.speaking && !inSupport ? " is-speaking" : ""}`}>
              <span className="live-dot" aria-hidden="true" />
              {statusLabel}
            </span>
          </div>

          {!inSupport && !endedByMargaret && chips.length > 0 && (
            <details className="mobile-memory">
              <summary>
                <span>
                  What Margaret has picked up
                  <em>{chips.length}</em>
                </span>
                <ChevronDownIcon className="details-chevron" width={17} height={17} />
              </summary>
              <ul className="memory-chips" aria-label="Details Margaret has picked up">
                {chips.map((chip, index) => (
                  <li
                    key={`${chip.kind}-${chip.value}-${index}`}
                    className={`memory-chip memory-chip--${chip.kind}`}
                  >
                    <span>{chip.label}</span>
                    <strong>{chip.value}</strong>
                  </li>
                ))}
              </ul>
            </details>
          )}

          <Transcript messages={messages} interim={inSupport ? "" : speech.interim} />

          {inSupport ? (
            <SupportPanel state={state} onResume={onResume} onEnd={onEnd} />
          ) : endedByMargaret ? (
            <section className="ended-panel" aria-label="Conversation ended">
              <div className="ended-copy">
                <span className="ended-icon">
                  <PauseIcon width={18} height={18} />
                </span>
                <div>
                  <h2>Margaret asked you to leave.</h2>
                  <p>
                    When she feels pushed, she ends the conversation. That’s a valid
                    consequence—not a failed script. See what she noticed and what to try
                    next time.
                  </p>
                </div>
              </div>
              <button type="button" className="btn btn-primary" onClick={onEnd}>
                See your reflection
                <ArrowRightIcon width={17} height={17} />
              </button>
            </section>
          ) : (
            <Composer speech={speech} onSubmit={onSubmit} />
          )}
        </section>
      </main>

      <p className="session-disclaimer container">
        Fictional scenario · AI simulation · Margaret is not a real resident · Voice recognition
        availability varies by browser
      </p>
    </div>
  );
}
