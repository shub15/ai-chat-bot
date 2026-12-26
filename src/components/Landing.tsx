import { SCENARIO, SESSION_LIMIT_SECONDS, TRAINER } from "../engine/config";
import {
  ArrowRightIcon,
  ChatIcon,
  ClockIcon,
  FlowerIcon,
  FlowerMark,
  HeartIcon,
  LeafIcon,
  MicIcon,
  ShieldIcon,
  SparkleIcon,
} from "./Icons";
import { Portrait } from "./Portrait";

interface LandingProps {
  onStart: () => void;
  recognitionSupported: boolean;
}

const PRINCIPLES = [
  {
    number: "01",
    icon: ChatIcon,
    title: "Ask before you advise",
    body: "Margaret has her reasons. Open questions and reflections will tell you far more than a list of solutions.",
  },
  {
    number: "02",
    icon: HeartIcon,
    title: "Notice what's underneath",
    body: "A ‘no’ is rarely the whole story. Listen for cold bathrooms, wet hair, privacy and the fear of being hurried.",
  },
  {
    number: "03",
    icon: ShieldIcon,
    title: "Make room for a real ‘no’",
    body: "Consent is ongoing and dignity is in the details. A respectful ‘no’ today is a valid outcome—not a failure.",
  },
];

export function Landing({ onStart, recognitionSupported }: LandingProps) {
  const minutes = Math.round(SESSION_LIMIT_SECONDS / 60);

  return (
    <div className="landing">
      <header className="site-header container">
        <a className="brand" href="#top" aria-label="Margaret Practice Lab home">
          <FlowerMark className="brand-mark" />
          <span className="brand-copy">
            <strong>Margaret</strong>
            <span>Practice Lab</span>
          </span>
        </a>
        <nav className="site-nav" aria-label="Primary">
          <a href="#how-it-works">How it works</a>
          <a href="#scenario">The scenario</a>
          <button type="button" className="btn btn-small btn-dark" onClick={onStart}>
            Start practising
          </button>
        </nav>
      </header>

      <main id="top">
        <section className="hero container">
          <div className="hero-copy">
            <span className="eyebrow">
              <span className="eyebrow-dot" aria-hidden="true" />
              Voice-first practice for care students
            </span>
            <h1>
              Meet Margaret. She’d <em>rather not</em> have a shower today.
            </h1>
            <p className="hero-lede">
              A ten-minute voice conversation with a fictional 82-year-old resident.
              There is no script and no perfect answer—just a real person to listen to,
              and a choice about how you respond.
            </p>
            <div className="hero-actions">
              <button type="button" className="btn btn-primary btn-large" onClick={onStart}>
                <MicIcon width={19} height={19} />
                Start a conversation
                <ArrowRightIcon width={18} height={18} />
              </button>
              <a className="btn btn-quiet btn-large" href="#how-it-works">
                See how it works
              </a>
            </div>
            <ul className="hero-assurances" aria-label="Session details">
              <li>
                <ClockIcon width={16} height={16} /> About {minutes} minutes
              </li>
              <li>
                <SparkleIcon width={16} height={16} /> Voice or typing
              </li>
              <li>
                <HeartIcon width={16} height={16} /> Reflection at the end
              </li>
            </ul>
          </div>

          <div className="hero-art" aria-label="Margaret Ellison">
            <div className="hero-blob" aria-hidden="true" />
            <div className="portrait-frame">
              <Portrait className="portrait-svg" />
              <div className="portrait-status">
                <span className="live-dot" aria-hidden="true" />
                In character
              </div>
            </div>

            <div className="hero-tag hero-tag--top" aria-hidden="true">
              <span className="hero-tag-icon">
                <FlowerIcon width={18} height={18} />
              </span>
              <span>
                <small>Today’s visit</small>
                <strong>Morning shower</strong>
              </span>
            </div>

            <figure className="quote-card">
              <blockquote>
                “I had a shower yesterday, you know—I’m sure I did.”
              </blockquote>
              <figcaption>
                <span className="quote-avatar" aria-hidden="true">
                  M
                </span>
                <span>
                  <strong>Margaret Ellison</strong>
                  <small>82 · Rosewood House</small>
                </span>
              </figcaption>
            </figure>

            <div className="voice-wave" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
              <span />
            </div>
          </div>
        </section>

        <section className="sound-strip">
          <div className="container sound-strip-inner">
            <div className="sound-strip-item">
              <MicIcon width={22} height={22} />
              <div>
                <strong>Speak naturally</strong>
                <span>Tap the microphone and talk, or type if you prefer.</span>
              </div>
            </div>
            <div className="sound-strip-item">
              <FlowerIcon width={22} height={22} />
              <div>
                <strong>Margaret answers aloud</strong>
                <span>She stays in character and remembers what you said.</span>
              </div>
            </div>
            <div className="sound-strip-item">
              <ShieldIcon width={22} height={22} />
              <div>
                <strong>Wellbeing comes first</strong>
                <span>If you’re struggling, the scenario pauses to point you to support.</span>
              </div>
            </div>
          </div>
        </section>

        <section className="section container" id="how-it-works">
          <div className="section-heading">
            <span className="eyebrow">
              <span className="eyebrow-dot" aria-hidden="true" />
              What you’ll practise
            </span>
            <h2>A small conversation with a lot to notice.</h2>
            <p>
              Margaret isn’t a puzzle to solve. Every response you give shapes how safe she
              feels—and how much she tells you.
            </p>
          </div>
          <div className="principle-grid">
            {PRINCIPLES.map(({ number, icon: Icon, title, body }) => (
              <article className="principle-card" key={number}>
                <div className="principle-top">
                  <span className="principle-icon">
                    <Icon width={23} height={23} />
                  </span>
                  <span className="principle-number">{number}</span>
                </div>
                <h3>{title}</h3>
                <p>{body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="section container scenario-section" id="scenario">
          <div className="scenario-card scenario-card--light">
            <span className="eyebrow">
              <span className="eyebrow-dot" aria-hidden="true" />
              The morning handover
            </span>
            <h2>Rosewood House, just before breakfast.</h2>
            <p className="scenario-brief">{SCENARIO.brief}</p>
            <div className="scenario-aim">
              <span className="scenario-aim-icon">
                <LeafIcon width={20} height={20} />
              </span>
              <div>
                <strong>Your aim</strong>
                <p>{SCENARIO.aim}</p>
              </div>
            </div>
            <dl className="scenario-facts">
              <div>
                <dt>Resident</dt>
                <dd>{SCENARIO.residentName}, {SCENARIO.age}</dd>
              </div>
              <div>
                <dt>Setting</dt>
                <dd>{SCENARIO.setting}</dd>
              </div>
              <div>
                <dt>Format</dt>
                <dd>Voice or text · {minutes} min</dd>
              </div>
            </dl>
          </div>

          <aside className="scenario-card scenario-card--dark">
            <span className="eyebrow eyebrow--light">
              <span className="eyebrow-dot" aria-hidden="true" />
              Before you begin
            </span>
            <h3>How the practice works</h3>
            <ul className="before-list">
              <li>
                <span className="before-num">1</span>
                <p>
                  <strong>Use your voice—or your keyboard.</strong>{" "}
                  {recognitionSupported
                    ? "Tap the microphone to speak. Live speech recognition works best in Chrome or Edge over a secure connection."
                    : "Live speech recognition isn’t available in this browser, so you can type your replies. Margaret will still answer aloud where supported."}
                </p>
              </li>
              <li>
                <span className="before-num">2</span>
                <p>
                  <strong>Stay in the moment.</strong> There are no dialogue trees. What you
                  ask, remember and offer changes what Margaret says next.
                </p>
              </li>
              <li>
                <span className="before-num">3</span>
                <p>
                  <strong>Your wellbeing matters most.</strong> If you feel genuinely
                  distressed, the simulation steps out of character and points you to your
                  trainer.
                </p>
              </li>
            </ul>
            <div className="trainer-note">
              <ShieldIcon width={18} height={18} />
              <p>
                Trainer contact in this prototype: {TRAINER.name}, {TRAINER.phone},{" "}
                {TRAINER.email}. <span>Example details—replace with your programme’s.</span>
              </p>
            </div>
            <button type="button" className="btn btn-light btn-large" onClick={onStart}>
              <MicIcon width={18} height={18} />
              I’m ready—meet Margaret
              <ArrowRightIcon width={18} height={18} />
            </button>
          </aside>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container site-footer-inner">
          <div className="brand brand--footer">
            <FlowerMark className="brand-mark" />
            <span className="brand-copy">
              <strong>Margaret</strong>
              <span>Practice Lab</span>
            </span>
          </div>
          <p>
            A fictional scenario for learning. Margaret is not a real resident. This
            prototype is an AI simulation, not a substitute for supervised clinical
            training or real crisis support.
          </p>
          <span className="footer-note">Made for careful conversations.</span>
        </div>
      </footer>
    </div>
  );
}
