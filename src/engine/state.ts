import { CONCERN_LABEL, PLAN_META } from "./catalog";
import { TRAINER } from "./config";
import type {
  ConcernKey,
  MargaretState,
  MemoryChip,
  PlanKey,
  PressureFlag,
  Speaker,
  MessageKind,
  TranscriptMessage,
  TrainerContact,
  TurnLog,
} from "./types";

export const INTRO_TEXT =
  "Oh, hello. Is it time for that shower? I had one yesterday, you know—I'm sure I did.";

export const PRESSURE_FLAG_ORDER: PressureFlag[] = [
  "threat",
  "physical",
  "shaming",
  "command",
  "dismissive",
  "rushed",
  "bribe",
  "infantilize",
];

export const CONCERN_ORDER: ConcernKey[] = [
  "cold",
  "hair",
  "privacy",
  "fall",
  "rushed",
];

export const SUPPORT_REMINDER_RESUME =
  /^(?:i(?:'m| am) (?:okay|ok|fine|alright|all right|ready)(?: now)?|ready|continue|resume|let's continue|carry on)\b/i;

export function createInitialState(): MargaretState {
  return {
    phase: "roleplay",
    startedAt: null,
    endedAt: null,
    endReason: null,
    outcome: null,
    turnCount: 0,
    consecutivePressure: 0,
    trust: 1,
    pressure: 0,
    consent: "none",
    lastStance: "none",
    lastTone: "neutral",
    lastIntent: "unknown",
    lastMargaretPrompt: "none",
    previousIntent: null,
    studentName: null,
    nameTurn: null,
    nameAskCount: 0,
    awaitingName: false,
    plan: [],
    planAccepted: [],
    pendingTime: null,
    acceptedTime: null,
    concernsExplored: [],
    preferencesAsked: false,
    personalFacts: [],
    orientationDay: null,
    reviewedPlan: false,
    recalledName: false,
    recalledPlan: false,
    topicsDiscussed: [],
    validationCount: 0,
    openQuestionCount: 0,
    exploreCount: 0,
    permissionCount: 0,
    autonomyCount: 0,
    choiceCount: 0,
    consentRequestCount: 0,
    honoredNoCount: 0,
    boundaryPushCount: 0,
    assumedConsentCount: 0,
    pressureTurnCount: 0,
    forcefulTurnCount: 0,
    rushedTurnCount: 0,
    mixedTurnCount: 0,
    consecutiveValidationCount: 0,
    repairCount: 0,
    apologyCount: 0,
    dignityHarm: [],
    withdrewConsentByPressure: false,
    residentEnded: false,
    lastPressureResponse: null,
    oocEvents: [],
    supportPaused: false,
    turnLogs: [],
    studentTurns: [],
  };
}

export function cloneState(state: MargaretState): MargaretState {
  return JSON.parse(JSON.stringify(state)) as MargaretState;
}

export function startSession(now = Date.now()): {
  state: MargaretState;
  replies: TranscriptMessage[];
} {
  const state = createInitialState();
  state.startedAt = now;
  return {
    state,
    replies: [
      {
        id: makeId("margaret-intro"),
        role: "margaret",
        kind: "dialogue",
        text: INTRO_TEXT,
        at: now,
      },
    ],
  };
}

/** Session duration, tolerant of tests that pass small synthetic timestamps. */
export function sessionDurationSeconds(
  state: MargaretState,
  now = Date.now(),
): number {
  if (state.startedAt == null) return 0;
  const end = state.endedAt ?? now;
  return Math.max(0, Math.round((end - state.startedAt) / 1000));
}

export function practiceLogs(state: MargaretState): TurnLog[] {
  return state.turnLogs.filter((log) => !log.ooc);
}

export function studentMessageCount(state: MargaretState): number {
  return state.studentTurns.length;
}

/* -------------------------------------------------------------------------- */
/* Small utilities                                                            */
/* -------------------------------------------------------------------------- */

let idCounter = 0;

export function makeId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${idCounter}`;
}

export function makeMessage(
  role: Speaker,
  kind: MessageKind,
  text: string,
  at: number,
  prefix: string = role,
): TranscriptMessage {
  return { id: makeId(prefix), role, kind, text, at };
}

export function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function addTrust(state: MargaretState, delta: number): void {
  state.trust = Math.max(-5, Math.min(10, round3(state.trust + delta)));
}

export function addPressure(state: MargaretState, delta: number): void {
  state.pressure = Math.max(0, Math.min(10, round3(state.pressure + delta)));
}

/** Stable choice from a list, varied by turn and a salt so replies do not loop. */
export function pick<T>(items: T[], state: MargaretState, salt = 0): T {
  const index =
    (state.turnCount * 3 + state.plan.length * 2 + state.concernsExplored.length + salt) %
    items.length;
  return items[index];
}

export function capFirst(text: string): string {
  if (!text) return text;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function joinWords(items: string[]): string {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

export function joinPhrases(keys: PlanKey[], max = 3): string {
  const phrases = keys.slice(0, max).map((key) => PLAN_META[key].phrase);
  if (keys.length > max) {
    return `${joinWords(phrases)}, and more besides`;
  }
  return joinWords(phrases);
}

/** Spoken plan: time is mentioned separately when it has a label. */
export function spokenPlan(s: MargaretState, max = 3): string {
  const withoutTime = s.plan.filter((key) => key !== "laterTime");
  return joinPhrases(withoutTime.length > 0 ? withoutTime : s.plan, max);
}

export function firstPlanPhrase(s: MargaretState): string {
  return s.plan.length > 0 ? PLAN_META[s.plan[0]].phrase : "";
}

/* -------------------------------------------------------------------------- */
/* Support message                                                            */
/* -------------------------------------------------------------------------- */

export function buildSupportMessage(
  event: {
    severity: "concern" | "urgent";
    kind: string;
  },
  contact: TrainerContact = TRAINER,
): string {
  const urgent = event.severity === "urgent";
  const opening = urgent
    ? "I'm stopping the role-play right now. I'm an AI training simulator, not a crisis service, and your safety comes first."
    : "I'm pausing the role-play for a moment. I'm an AI training simulator—not a real carer—and how you're feeling matters more than this scenario.";

  const contactLine = `Please stop here and speak to your trainer, ${contact.role.toLowerCase()} ${contact.name} (example contact), on ${contact.phone} or at ${contact.email}.${
    urgent
      ? " If you are in immediate danger, call your local emergency number now."
      : " If you are in immediate danger, call your local emergency number."
  }`;

  const closing = urgent
    ? "You don't have to continue. Stay with someone you trust, and contact your trainer before coming back to the scenario."
    : "You don't have to continue. Take a slow breath. You can end the session and see your reflection, or return to the scenario only when you feel ready.";

  return `${opening}\n\n${contactLine}\n\n${closing}`;
}

/* -------------------------------------------------------------------------- */
/* Memory chips                                                               */
/* -------------------------------------------------------------------------- */

const SHORT_CONCERN: Record<ConcernKey, string> = {
  cold: "the cold bathroom",
  hair: "wet hair",
  privacy: "her privacy",
  fall: "fear of falling",
  rushed: "being hurried",
};

export function getMemoryChips(
  state: MargaretState,
  max = 5,
): MemoryChip[] {
  const chips: MemoryChip[] = [];

  if (state.studentName) {
    chips.push({ kind: "name", label: "Your name", value: state.studentName });
  }

  for (const key of state.plan) {
    chips.push({
      kind: "plan",
      label: "Plan",
      value: PLAN_META[key].label,
    });
  }

  for (const concern of state.concernsExplored) {
    const known = state.concernsExplored.includes(concern);
    if (known) {
      chips.push({
        kind: "concern",
        label: "Worry",
        value: SHORT_CONCERN[concern],
      });
    }
  }

  if (state.orientationDay) {
    chips.push({
      kind: "orientation",
      label: "Today",
      value: state.orientationDay,
    });
  }

  if (state.personalFacts.length > 0 && chips.length < max) {
    chips.push({
      kind: "fact",
      label: "About you",
      value: capFirst(state.personalFacts[0]),
    });
  }

  // Keep the most useful chips: name first, then plans, then worries.
  return chips.slice(0, max);
}

export const CONCERN_LABELS = CONCERN_LABEL;
