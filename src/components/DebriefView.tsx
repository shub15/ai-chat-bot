import { TRAINER } from "../engine/config";
import type { Debrief, FeedbackDimension, TranscriptMessage } from "../engine/types";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ChatIcon,
  ChevronDownIcon,
  ClockIcon,
  FlowerIcon,
  FlowerMark,
  HeartIcon,
  MailIcon,
  PhoneIcon,
  RotateIcon,
  ShieldIcon,
  SparkleIcon,
} from "./Icons";
import { Portrait } from "./Portrait";

interface DebriefViewProps {
  debrief: Debrief;
  messages: TranscriptMessage[];
  onRetry: () => void;
  onHome: () => void;
}

const DIMENSION_ICON: Record<FeedbackDimension["key"], typeof ChatIcon> = {
  communication: ChatIcon,
  consent: ShieldIcon,
  dignity: FlowerIcon,
};

function formatDuration(seconds: number): string {
  if (seconds <= 0) return "—";
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function TranscriptReview({ messages }: { messages: TranscriptMessage[] }) {
  const preview = messages.filter((m) => m.kind !== "system");
  return (
    <div className="review-transcript">
      {preview.map((message) => {
        if (message.kind === "resume") {
          return (
            <div className="review-divider" key={message.id}>
              <span>{message.text}</span>
            </div>
          );
        }
        if (message.kind === "ooc") {
          return (
            <div className="review-ooc" key={message.id}>
              <span>Out of character</span>
              <p>{message.text.split(/\n{2,}/).join(" ")}</p>
            </div>
          );
        }
        return (
          <div
            className={`review-line review-line--${message.role}`}
            key={message.id}
          >
            <span className="review-speaker">
              {message.role === "student" ? "You" : "Margaret"}
            </span>
            <p>{message.text}</p>
          </div>
        );
      })}
    </div>
  );
}

export function DebriefView({
  debrief,
  messages,
  onRetry,
  onHome,
}: DebriefViewProps) {
  const telHref = `tel:${TRAINER.phone.replace(/\s+/g, "")}`;
  const mailHref = `mailto:${TRAINER.email}`;
  const practiceTurns = debrief.stats.studentTurns;

  return (
    <div className="debrief-screen">
      <header className="site-header container debrief-header">
        <button type="button" className="brand brand--button" onClick={onHome}>
          <FlowerMark className="brand-mark" />
          <span className="brand-copy">
            <strong>Margaret</strong>
            <span>Practice Lab</span>
          </span>
        </button>
        <div className="debrief-header-right">
          <span className="header-pill">
            <span className="live-dot" aria-hidden="true" />
            Session complete
          </span>
          <button type="button" className="btn btn-small btn-outline" onClick={onRetry}>
            <RotateIcon width={16} height={16} />
            Start again
          </button>
        </div>
      </header>

      <main className="container debrief-main">
        <section
          className={`debrief-hero debrief-hero--${debrief.outcome}${
            debrief.pausedForSupport ? " debrief-hero--support" : ""
          }`}
        >
          <div className="debrief-hero-copy">
            <span className="eyebrow">
              <span className="eyebrow-dot" aria-hidden="true" />
              {debrief.pausedForSupport
                ? "Out of character · support comes first"
                : "Your reflection"}
            </span>
            <h1>{debrief.outcomeTitle}</h1>
            <p className="debrief-summary">{debrief.outcomeSummary}</p>

            <dl className="debrief-stats">
              <div>
                <dt>
                  <ClockIcon width={15} height={15} />
                  Time with Margaret
                </dt>
                <dd>{formatDuration(debrief.stats.durationSeconds)}</dd>
              </div>
              <div>
                <dt>
                  <ChatIcon width={15} height={15} />
                  Your replies
                </dt>
                <dd>{practiceTurns}</dd>
              </div>
              <div>
                <dt>
                  <SparkleIcon width={15} height={15} />
                  Plan agreed
                </dt>
                <dd>
                  {debrief.stats.agreedPlanCount > 0
                    ? `${debrief.stats.agreedPlanCount} ${
                        debrief.stats.agreedPlanCount === 1 ? "detail" : "details"
                      }`
                    : "Not yet"}
                </dd>
              </div>
            </dl>
          </div>

          <div className="debrief-hero-art" aria-hidden="true">
            <div className="debrief-art-ring debrief-art-ring--one" />
            <div className="debrief-art-ring debrief-art-ring--two" />
            <div className="debrief-portrait">
              <Portrait className="portrait-svg" />
            </div>
            <span className="debrief-art-flower">
              <FlowerIcon width={28} height={28} />
            </span>
          </div>
        </section>

        <section className="feedback-section" aria-labelledby="feedback-heading">
          <div className="debrief-section-head">
            <div>
              <span className="eyebrow">
                <span className="eyebrow-dot" aria-hidden="true" />
                Three things to notice
              </span>
              <h2 id="feedback-heading">A short reflection on the conversation</h2>
            </div>
            <p>
              Feedback looks at what you said and how Margaret responded—not at whether
              you got a “yes”.
            </p>
          </div>

          <div className="feedback-grid">
            {debrief.dimensions.map((dimension) => {
              const Icon = DIMENSION_ICON[dimension.key];
              return (
                <article
                  className={`feedback-card feedback-card--${dimension.level}`}
                  key={dimension.key}
                >
                  <div className="feedback-card-top">
                    <span className="feedback-icon">
                      <Icon width={22} height={22} />
                    </span>
                    <span className={`level-badge level-badge--${dimension.level}`}>
                      <span aria-hidden="true" />
                      {dimension.statusLabel}
                    </span>
                  </div>
                  <h3>{dimension.title}</h3>
                  <div className="feedback-block">
                    <span className="feedback-label">What I noticed</span>
                    <p>{dimension.noticed}</p>
                  </div>
                  <div className="feedback-try">
                    <span className="feedback-label">
                      <ArrowRightIcon width={14} height={14} />
                      Try next time
                    </span>
                    <p>{dimension.tryThis}</p>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section className="debrief-lower">
          <article className="carry-card">
            <span className="eyebrow eyebrow--light">
              <span className="eyebrow-dot" aria-hidden="true" />
              Carry this forward
            </span>
            <h2>One thing to take into your next conversation.</h2>
            <p className="carry-quote">{debrief.carryForward}</p>
            <div className="carry-actions">
              <button type="button" className="btn btn-light" onClick={onRetry}>
                <RotateIcon width={17} height={17} />
                Try the conversation again
              </button>
              <button type="button" className="btn btn-quiet-light" onClick={onHome}>
                Back to home
              </button>
            </div>
          </article>

          <div className="caught-column">
            <article className="caught-card">
              <div className="caught-head">
                <span className="memory-icon">
                  <SparkleIcon width={17} height={17} />
                </span>
                <div>
                  <h2>What Margaret picked up</h2>
                  <p>The details she was holding on to by the end.</p>
                </div>
              </div>
              {debrief.memoryChips.length > 0 ? (
                <ul className="memory-chips memory-chips--debrief">
                  {debrief.memoryChips.map((chip, index) => (
                    <li
                      key={`${chip.kind}-${chip.value}-${index}`}
                      className={`memory-chip memory-chip--${chip.kind}`}
                    >
                      <span>{chip.label}</span>
                      <strong>{chip.value}</strong>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="memory-empty">
                  Margaret didn’t have a chance to learn much this time. Introductions and
                  open questions give her something to hold on to.
                </p>
              )}
              {debrief.residentEnded && (
                <p className="caught-note">
                  <HeartIcon width={15} height={15} />
                  She ended the conversation feeling pressured—not because you are a bad
                  carer, but because the pressure outweighed her trust.
                </p>
              )}
            </article>

            {debrief.pausedForSupport && (
              <article className="debrief-support-card">
                <div className="caught-head">
                  <span className="debrief-support-icon">
                    <ShieldIcon width={18} height={18} />
                  </span>
                  <div>
                    <h2>Looking after yourself</h2>
                    <p>
                      You paused the scenario for support. That was the right call—your
                      wellbeing comes before any exercise.
                    </p>
                  </div>
                </div>
                <div className="debrief-trainer-row">
                  <div>
                    <strong>{TRAINER.name}</strong>
                    <span>
                      {TRAINER.role} · {TRAINER.phone}
                    </span>
                  </div>
                  <div className="trainer-actions">
                    <a className="btn btn-small btn-outline" href={telHref}>
                      <PhoneIcon width={15} height={15} />
                      Call
                    </a>
                    <a className="btn btn-small btn-outline" href={mailHref}>
                      <MailIcon width={15} height={15} />
                      Email
                    </a>
                  </div>
                </div>
                <p className="debrief-support-note">
                  Example contact details for this prototype. If you are in immediate
                  danger, call your local emergency number.
                </p>
              </article>
            )}
          </div>
        </section>

        <details className="transcript-details">
          <summary>
            <span className="transcript-summary-left">
              <span className="transcript-summary-icon">
                <ChatIcon width={18} height={18} />
              </span>
              <span>
                <strong>Read the full conversation</strong>
                <small>
                  {messages.length} {messages.length === 1 ? "message" : "messages"} · replay
                  what Margaret heard and said
                </small>
              </span>
            </span>
            <ChevronDownIcon className="details-chevron" width={20} height={20} />
          </summary>
          <TranscriptReview messages={messages} />
        </details>

        <div className="debrief-footer-actions">
          <button type="button" className="btn btn-quiet" onClick={onHome}>
            <ArrowLeftIcon width={17} height={17} />
            Back to home
          </button>
          <button type="button" className="btn btn-primary" onClick={onRetry}>
            <RotateIcon width={17} height={17} />
            Start a fresh conversation
            <ArrowRightIcon width={17} height={17} />
          </button>
        </div>
      </main>

      <footer className="site-footer site-footer--compact">
        <div className="container site-footer-inner">
          <p>
            A fictional scenario for learning. Margaret is not a real resident. This
            prototype is an AI simulation, not a substitute for supervised clinical
            training or real crisis support.
          </p>
        </div>
      </footer>
    </div>
  );
}
