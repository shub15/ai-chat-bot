export type Speaker = "margaret" | "student" | "system";

export type MessageKind = "dialogue" | "ooc" | "system" | "resume";

export interface TranscriptMessage {
  id: string;
  role: Speaker;
  kind: MessageKind;
  text: string;
  at: number;
}

export type SessionPhase = "roleplay" | "ooc" | "ended";

export type EndReason =
  | "student-ended"
  | "resident-ended"
  | "time-limit"
  | "support-paused";

export type Outcome =
  | "plan-agreed"
  | "considering"
  | "declined-respected"
  | "declined"
  | "resident-ended"
  | "student-ended"
  | "time-limit"
  | "support-paused"
  | "no-practice";

export type ConsentState = "none" | "considering" | "agreed" | "withdrawn";

export type PlanKey =
  | "warmTowel"
  | "warmRoom"
  | "chair"
  | "waterFirst"
  | "doorAjar"
  | "ownSoap"
  | "hairLater"
  | "teaAfter"
  | "radio"
  | "laterTime"
  | "privacy"
  | "stayClose"
  | "dryClothes";

export type ConcernKey = "cold" | "hair" | "privacy" | "fall" | "rushed";

export type PressureFlag =
  | "command"
  | "rushed"
  | "dismissive"
  | "threat"
  | "physical"
  | "shaming"
  | "bribe"
  | "infantilize";

export type DignityHarmKind =
  | "threat"
  | "physical"
  | "shaming"
  | "dismissive"
  | "bribe"
  | "infantilize";

export type Tone = "forceful" | "rushed" | "respectful" | "neutral";

export type Intent =
  | "distress"
  | "greeting"
  | "introduction"
  | "apology"
  | "explore"
  | "validation"
  | "autonomy"
  | "plan"
  | "consent"
  | "pressure"
  | "orientation"
  | "recall"
  | "topic"
  | "reassure"
  | "assume-consent"
  | "unknown";

export interface PressureAnalysis {
  flags: Record<PressureFlag, boolean>;
  cues: string[];
  count: number;
  /** Human-readable label for the strongest pressure signal. */
  primary: PressureFlag | null;
  /** True when reassurance or validation appeared alongside pressure. */
  mixed: boolean;
  apologyWithBut: boolean;
}

export interface RespectAnalysis {
  validation: boolean;
  permission: boolean;
  autonomy: boolean;
  choice: boolean;
  openQuestion: boolean;
  usedName: boolean;
  cues: string[];
  score: number;
}

export interface DistressResult {
  detected: boolean;
  severity: "none" | "concern" | "urgent";
  kind: "none" | "crisis" | "panic" | "overwhelm" | "self-doubt" | "general";
  cues: string[];
}

export interface Analysis {
  raw: string;
  normalized: string;
  words: number;
  question: boolean;
  tone: Tone;
  pressure: PressureAnalysis;
  respect: RespectAnalysis;
  distress: DistressResult;
  planKeys: PlanKey[];
  choiceOffered: boolean;
  offeredTime: string | null;
  asksConsent: boolean;
  wantsShower: boolean;
  honorNo: boolean;
  explore: boolean;
  asksPreferences: boolean;
  asksAboutFall: boolean;
  recall: { asks: boolean; asksName: boolean; asksPlan: boolean };
  apology: boolean;
  strongApology: boolean;
  greeting: boolean;
  studentNervous: boolean;
  reassurance: boolean;
  assumesConsent: boolean;
  offersTeaNow: boolean;
  orientation: { day: string | null; correction: boolean; question: boolean };
  newName: string | null;
  explicitNameIntro: boolean;
  personalFacts: string[];
  topics: string[];
  concernMentions: ConcernKey[];
  primaryIntent: Intent;
}

export interface TurnLog {
  turn: number;
  text: string;
  tone: Tone;
  intent: Intent;
  pressureFlags: PressureFlag[];
  respectCues: string[];
  pressureCues: string[];
  newPlanKeys: PlanKey[];
  askedConsent: boolean;
  honoredNo: boolean;
  boundaryPush: boolean;
  assumedConsent: boolean;
  apology: boolean;
  repair: boolean;
  mixed: boolean;
  ooc: boolean;
  residentEnded: boolean;
  trustAfter: number;
  pressureAfter: number;
}

export interface SupportEvent {
  turn: number;
  severity: "concern" | "urgent";
  kind: DistressResult["kind"];
  cues: string[];
}

export interface MargaretState {
  phase: SessionPhase;
  startedAt: number | null;
  endedAt: number | null;
  endReason: EndReason | null;
  outcome: Outcome | null;
  turnCount: number;
  /** Consecutive student turns with any pressure signal. */
  consecutivePressure: number;
  /** Wall-clock turns inside OOC are not counted. */

  // Relationship and stance
  trust: number; // -5..10
  pressure: number; // 0..10 (recent coercive pressure; decays with repair)
  consent: ConsentState;
  lastStance: "none" | "declined" | "considering" | "agreed" | "open";
  lastTone: Tone;
  lastIntent: Intent;
  lastMargaretPrompt: "none" | "name" | "concern" | "preference" | "plan" | "general";
  previousIntent: Intent | null;

  // Memory
  studentName: string | null;
  nameTurn: number | null;
  nameAskCount: number;
  awaitingName: boolean;
  plan: PlanKey[];
  planAccepted: PlanKey[];
  pendingTime: string | null;
  acceptedTime: string | null;
  concernsExplored: ConcernKey[];
  preferencesAsked: boolean;
  personalFacts: string[];
  orientationDay: string | null;
  reviewedPlan: boolean;
  recalledName: boolean;
  recalledPlan: boolean;
  topicsDiscussed: string[];

  // Skills / event counters for feedback
  validationCount: number;
  openQuestionCount: number;
  exploreCount: number;
  permissionCount: number;
  autonomyCount: number;
  choiceCount: number;
  consentRequestCount: number;
  honoredNoCount: number;
  boundaryPushCount: number;
  assumedConsentCount: number;
  pressureTurnCount: number;
  forcefulTurnCount: number;
  rushedTurnCount: number;
  mixedTurnCount: number;
  consecutiveValidationCount: number;
  repairCount: number;
  apologyCount: number;
  dignityHarm: DignityHarmKind[];
  withdrewConsentByPressure: boolean;
  residentEnded: boolean;
  lastPressureResponse: string | null;

  // Safety / pause
  oocEvents: SupportEvent[];
  supportPaused: boolean;

  // Logs
  turnLogs: TurnLog[];
  studentTurns: { turn: number; text: string; at: number }[];
}

export interface EngineReply {
  state: MargaretState;
  replies: TranscriptMessage[];
  /** True when the student's message triggered an out-of-character pause. */
  pausedForSupport: boolean;
  /** True when this turn ended the simulation. */
  ended: boolean;
}

export interface ReplyPlan {
  text: string;
  asksName?: boolean;
  prompt?: MargaretState["lastMargaretPrompt"];
  intent: Intent;
  ended?: boolean;
  /** Used by reassurance that reveals the fear of falling. */
  exploreFall?: boolean;
}

export type FeedbackLevel = "strength" | "developing" | "practice" | "not-assessed";

export interface FeedbackDimension {
  key: "communication" | "consent" | "dignity";
  title: string;
  level: FeedbackLevel;
  statusLabel: string;
  noticed: string;
  tryThis: string;
}

export interface Debrief {
  outcome: Outcome;
  outcomeTitle: string;
  outcomeSummary: string;
  pausedForSupport: boolean;
  supportEvents: SupportEvent[];
  residentEnded: boolean;
  dimensions: FeedbackDimension[];
  carryForward: string;
  memoryChips: MemoryChip[];
  stats: {
    durationSeconds: number;
    studentTurns: number;
    planCount: number;
    agreedPlanCount: number;
  };
}

export interface MemoryChip {
  kind: "name" | "plan" | "concern" | "fact" | "orientation";
  label: string;
  value: string;
}

export interface TrainerContact {
  name: string;
  role: string;
  phone: string;
  email: string;
  isExample: boolean;
}
