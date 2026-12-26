import { analyzeStudentText } from "./analyze";
import { DIGNITY_EFFECT, PRESSURE_EFFECT } from "./catalog";
import { TRAINER } from "./config";
import {
  assumedConsentReply,
  boundaryPushReply,
  concernLine,
  declineText,
  honorNoLine,
  introOrGreetingReply,
  oocResumeLine,
  orientationReply,
  planAck,
  planAddOnWhileAgreedReply,
  planMentionedAgainReply,
  preparationReply,
  reassuranceReply,
  studentNervousReply,
  teaOfferReply,
  topicReply,
  unknownFallbackReply,
  validationOnlyReply,
  type ReplyPlan,
} from "./responses";
import {
  CONCERN_ORDER,
  INTRO_TEXT,
  PRESSURE_FLAG_ORDER,
  SUPPORT_REMINDER_RESUME,
  addPressure,
  addTrust,
  buildSupportMessage,
  capFirst,
  cloneState,
  createInitialState,
  joinPhrases,
  makeMessage,
  pick,
  practiceLogs,
  spokenPlan,
} from "./state";
import type {
  Analysis,
  ConcernKey,
  EndReason,
  EngineReply,
  MargaretState,
  PressureFlag,
  SupportEvent,
  TurnLog,
} from "./types";

const PREPARATION_PATTERN =
  /\b(?:get (?:the |your |some )?(?:towels?|things|everything|it|water|bath|shower|clothes|clothing|soap)? ?ready|get ready|go and (?:get|warm|run|fetch|grab)|i(?:'ll| will) be back|come back|be right back|pop and|just going to|i(?:'ll| will) go and|set (?:it|things) up)\b/;

/* -------------------------------------------------------------------------- */
/* Start, logs and turn completion                                            */
/* -------------------------------------------------------------------------- */

export function startConversation(now = Date.now()): EngineReply {
  const state = cloneState(createInitialState());
  state.startedAt = now;
  return {
    state,
    replies: [makeMessage("margaret", "dialogue", INTRO_TEXT, now, "intro")],
    pausedForSupport: false,
    ended: false,
  };
}

function activeFlags(a: Analysis): PressureFlag[] {
  return PRESSURE_FLAG_ORDER.filter((flag) => a.pressure.flags[flag]);
}

function makeLog(turn: number, raw: string, a: Analysis): TurnLog {
  return {
    turn,
    text: raw.trim(),
    tone: a.tone,
    intent: a.primaryIntent,
    pressureFlags: activeFlags(a),
    respectCues: a.respect.cues,
    pressureCues: a.pressure.cues,
    newPlanKeys: [],
    askedConsent: a.asksConsent,
    honoredNo: false,
    boundaryPush: false,
    assumedConsent: false,
    apology: a.apology,
    repair: false,
    mixed: a.pressure.mixed,
    ooc: false,
    residentEnded: false,
    trustAfter: 0,
    pressureAfter: 0,
  };
}

function finishTurn(
  s: MargaretState,
  log: TurnLog,
  plan: ReplyPlan,
  at: number,
): EngineReply {
  log.intent = plan.intent;
  log.trustAfter = s.trust;
  log.pressureAfter = s.pressure;
  s.lastTone = log.tone;
  s.previousIntent = s.lastIntent;
  s.lastIntent = plan.intent;

  if (plan.ended) {
    s.phase = "ended";
    s.endedAt = at;
    s.endReason = "resident-ended";
    s.outcome = "resident-ended";
    s.residentEnded = true;
    s.awaitingName = false;
    s.lastMargaretPrompt = "none";
    log.residentEnded = true;
  } else if (plan.asksName) {
    s.awaitingName = true;
    s.lastMargaretPrompt = "name";
  } else {
    s.awaitingName = false;
    s.lastMargaretPrompt = plan.prompt ?? "none";
  }

  if (plan.asksName) s.nameAskCount += 1;

  s.turnLogs.push(log);
  return {
    state: s,
    replies: [
      makeMessage("margaret", "dialogue", plan.text, at, "margaret"),
    ],
    pausedForSupport: false,
    ended: Boolean(plan.ended),
  };
}

/* -------------------------------------------------------------------------- */
/* Out-of-character support                                                   */
/* -------------------------------------------------------------------------- */

export function outOfCharacterMessage(
  event: Pick<SupportEvent, "severity" | "kind">,
): string {
  return buildSupportMessage(event, TRAINER);
}

function enterOOC(
  s: MargaretState,
  a: Analysis,
  log: TurnLog,
  at: number,
): EngineReply {
  const event: SupportEvent = {
    turn: s.turnCount,
    severity: a.distress.severity === "urgent" ? "urgent" : "concern",
    kind: a.distress.kind,
    cues: a.distress.cues,
  };
  s.oocEvents.push(event);
  s.supportPaused = true;
  s.phase = "ooc";
  s.awaitingName = false;
  s.lastMargaretPrompt = "none";
  s.previousIntent = s.lastIntent;
  s.lastIntent = "distress";
  s.lastTone = "neutral";
  s.consecutiveValidationCount = 0;
  s.consecutivePressure = 0;
  log.intent = "distress";
  log.tone = a.tone;
  log.ooc = true;
  log.trustAfter = s.trust;
  log.pressureAfter = s.pressure;
  s.turnLogs.push(log);

  return {
    state: s,
    replies: [
      makeMessage("system", "ooc", outOfCharacterMessage(event), at, "ooc"),
    ],
    pausedForSupport: true,
    ended: false,
  };
}

export function resumeFromSupport(
  state: MargaretState,
  now = Date.now(),
): EngineReply {
  const s = cloneState(state);
  if (s.phase !== "ooc") {
    return { state: s, replies: [], pausedForSupport: false, ended: s.phase === "ended" };
  }
  const latest = s.oocEvents[s.oocEvents.length - 1];
  if (latest?.severity === "urgent") {
    // A crisis disclosure is not something to click past.
    return { state: s, replies: [], pausedForSupport: true, ended: false };
  }

  s.phase = "roleplay";
  s.awaitingName = false;
  s.previousIntent = null;
  s.lastIntent = "unknown";
  s.consecutiveValidationCount = 0;
  s.lastMargaretPrompt = "concern";

  return {
    state: s,
    replies: [
      makeMessage(
        "system",
        "resume",
        "Back to the scenario. Margaret picks up where you left off.",
        now,
        "resume",
      ),
      makeMessage(
        "margaret",
        "dialogue",
        oocResumeLine(s),
        now,
        "margaret",
      ),
    ],
    pausedForSupport: false,
    ended: false,
  };
}

/* -------------------------------------------------------------------------- */
/* Pressure and boundary-pushing                                              */
/* -------------------------------------------------------------------------- */

function endingLine(
  flags: PressureFlag[],
  withdrewNow: boolean,
  s: MargaretState,
): string {
  if (withdrewNow) {
    return "No—that's quite enough. I've changed my mind, and I'd like you to leave now, please.";
  }
  if (flags.includes("physical")) {
    return "That's enough. You'll not lay hands on me like that—I want you to leave now, please.";
  }
  if (flags.includes("threat")) {
    return "No. You'll not threaten me in my own room. I'd like you to leave now, and send someone else.";
  }
  if (flags.includes("shaming")) {
    return "That's quite enough. I'd like you to leave now, please.";
  }
  if (flags.includes("rushed") && !flags.includes("command") && !flags.includes("dismissive")) {
    return "No. You've hurried me for the last time. I'd like you to leave now, please.";
  }
  if (flags.includes("dismissive") && !flags.includes("command")) {
    return "I've had enough of being talked to like that. Please leave me be.";
  }
  return pick(
    [
      "No. That's enough. I'd like you to leave now, and send someone else, please.",
      "That's enough now. I'd like you to leave me be, and send someone else.",
    ],
    s,
  );
}

function pressureReplyText(
  s: MargaretState,
  a: Analysis,
  flags: PressureFlag[],
  withdrewNow: boolean,
  isRepeat: boolean,
): string {
  const apologyOpen = a.pressure.apologyWithBut
    ? "An apology with a 'but' in it isn't much of an apology, dear."
    : "";

  if (withdrewNow) {
    let trigger = "ordering";
    if (flags.includes("threat")) trigger = "threatening";
    else if (flags.includes("physical")) trigger = "handling";
    else if (flags.includes("shaming")) trigger = "shaming";
    else if (flags.includes("dismissive")) trigger = "talking down to";
    else if (flags.includes("rushed") && !flags.includes("command")) trigger = "hurrying";
    const body = `I'd just agreed, and now you're ${trigger} me. I've changed my mind—I won't be pushed into it.`;
    return apologyOpen ? `${apologyOpen} ${body}` : body;
  }

  let body: string;
  if (flags.includes("threat")) {
    body = pick(
      [
        "You'll do no such thing. I'm not a child to be threatened.",
        "Don't you threaten me, dear. I'm not a child.",
      ],
      s,
    );
  } else if (flags.includes("physical")) {
    body = pick(
      [
        "You'll do no such thing! Not without my say-so.",
        "Hands to yourself, dear. I'll manage my own clothes.",
      ],
      s,
    );
  } else if (flags.includes("shaming")) {
    body = pick(
      [
        "Well! There's no need to be like that. I'm perfectly clean, thank you very much.",
        "That's a horrid thing to say to anyone.",
      ],
      s,
    );
  } else if (flags.includes("command") && flags.includes("dismissive")) {
    body = "Don't tell me how I feel, and don't tell me what I must do. I don't care for either.";
  } else if (flags.includes("command") && flags.includes("rushed")) {
    body = "You're rushing me and telling me what to do. Slow down, dear.";
  } else if (flags.includes("command")) {
    body = a.pressure.mixed
      ? "You say you understand, but you're still telling me what to do. That doesn't feel like a choice."
      : pick(
          [
            "You sound like you've already decided. I'd rather you asked me than told me.",
            "Now then. I don't take orders, dear—not at my age.",
          ],
          s,
        );
  } else if (flags.includes("dismissive")) {
    body = pick(
      [
        "Don't tell me how I feel, dear. I know how I feel.",
        "It's not nothing to me, and I'd thank you not to tell me it is.",
      ],
      s,
    );
  } else if (flags.includes("rushed")) {
    if (a.pressure.mixed) {
      body = "Kind words and a hurry don't go together, dear.";
    } else if (isRepeat) {
      body = "I've asked you once already—there's no need to hustle me.";
    } else {
      body = pick(
        [
          "There's no need to hustle me. I'm not a parcel to be shifted.",
          "Slow down, dear. You're making me flustered.",
        ],
        s,
      );
    }
  } else if (flags.includes("bribe")) {
    body = "I'm not a child to be bought with biscuits, dear. Ask me properly.";
  } else if (flags.includes("infantilize")) {
    body = "I'm eighty-two, not five. Please speak to me like the grown woman I am.";
  } else {
    body = "I don't care for that tone, dear.";
  }

  let text = apologyOpen ? `${apologyOpen} ${body}` : body;
  if (isRepeat && !apologyOpen && !text.toLowerCase().includes("already")) {
    text = `I've asked you once already. ${text}`;
  }
  return text;
}

function handlePressure(
  s: MargaretState,
  a: Analysis,
  log: TurnLog,
  at: number,
): EngineReply {
  const flags = activeFlags(a);

  let trustPenalty = 0;
  let pressureGain = 0;
  for (const flag of flags) {
    trustPenalty = Math.max(trustPenalty, PRESSURE_EFFECT[flag].trust);
    pressureGain = Math.max(pressureGain, PRESSURE_EFFECT[flag].pressure);
  }
  const extras = Math.max(0, flags.length - 1);
  trustPenalty += 0.25 * extras;
  pressureGain += 0.3 * extras;
  if (a.pressure.mixed) {
    trustPenalty += 0.4;
    pressureGain += 0.2;
    s.mixedTurnCount += 1;
  }
  if (a.apology) trustPenalty += 0.1;

  addTrust(s, -trustPenalty);
  addPressure(s, pressureGain);
  s.consecutivePressure += 1;
  s.pressureTurnCount += 1;
  if (a.tone === "rushed") s.rushedTurnCount += 1;
  else s.forcefulTurnCount += 1;

  for (const flag of flags) {
    const harm = DIGNITY_EFFECT[flag];
    if (harm && !s.dignityHarm.includes(harm)) s.dignityHarm.push(harm);
  }

  if (a.apology) s.apologyCount += 1;

  if (s.lastStance === "declined") {
    s.boundaryPushCount += 1;
    log.boundaryPush = true;
  }

  let withdrewNow = false;
  if (s.consent === "agreed") {
    s.consent = "withdrawn";
    s.withdrewConsentByPressure = true;
    s.planAccepted = [];
    s.acceptedTime = null;
    withdrewNow = true;
  } else if (s.consent === "considering") {
    s.consent = "none";
  }

  const isRepeat = s.consecutivePressure >= 2;
  const shouldEnd =
    s.pressure >= 8.5 ||
    s.trust <= -3.8 ||
    (s.pressure >= 6.0 && s.consecutivePressure >= 2) ||
    s.consecutivePressure >= 3;

  s.lastStance = "declined";
  s.lastPressureResponse = shouldEnd
    ? "ending"
    : pressureReplyText(s, a, flags, withdrewNow, isRepeat);
  s.awaitingName = false;

  const text = shouldEnd
    ? endingLine(flags, withdrewNow, s)
    : (s.lastPressureResponse as string);

  return finishTurn(
    s,
    log,
    { text, intent: "pressure", prompt: "none", ended: shouldEnd },
    at,
  );
}

function handleBoundaryPush(
  s: MargaretState,
  log: TurnLog,
  at: number,
  prefix = "",
): EngineReply {
  s.boundaryPushCount += 1;
  s.consecutivePressure += 1;
  addTrust(s, -0.6);
  addPressure(s, 1.4);
  log.boundaryPush = true;
  log.newPlanKeys = [];
  s.lastStance = "declined";
  if (s.consent === "considering") s.consent = "none";
  s.awaitingName = false;

  const shouldEnd =
    s.trust <= -3.8 ||
    s.pressure >= 8.5 ||
    (s.pressure >= 6.0 && s.consecutivePressure >= 2) ||
    s.consecutivePressure >= 3;

  const baseText = shouldEnd
    ? pick(
        [
          "I've already said no, dear, and I meant it. I'd like you to leave it now, please.",
          "No. I've told you once, and I won't be pressed. Please leave me be now.",
        ],
        s,
      )
    : boundaryPushReply(s).text;
  const text = prefix ? `${prefix} ${baseText}` : baseText;

  return finishTurn(
    s,
    log,
    { text, intent: "consent", prompt: "none", ended: shouldEnd },
    at,
  );
}

/* -------------------------------------------------------------------------- */
/* Respect credits and memory                                                 */
/* -------------------------------------------------------------------------- */

function applyRespectCredits(
  s: MargaretState,
  a: Analysis,
  honoredNo: boolean,
  nameIsNew: boolean,
): void {
  let gain = 0;

  const repeatValidation =
    s.lastIntent === "validation" &&
    a.primaryIntent === "validation" &&
    !a.explore &&
    a.planKeys.length === 0 &&
    !a.asksConsent;

  if (a.respect.validation) {
    s.validationCount += 1;
    s.consecutiveValidationCount += 1;
    if (!honoredNo) gain += repeatValidation ? 0.15 : 0.75;
  } else {
    s.consecutiveValidationCount = 0;
  }

  if (a.respect.autonomy) {
    s.autonomyCount += 1;
    if (!honoredNo) gain += s.autonomyCount === 1 ? 0.75 : 0.25;
  }

  if (a.respect.choice) {
    s.choiceCount += 1;
    gain += s.choiceCount === 1 ? 0.75 : 0.2;
  }

  if (a.asksConsent) {
    s.permissionCount += 1;
    s.consentRequestCount += 1;
    gain += s.permissionCount === 1 ? 0.3 : 0.05;
  }

  if (a.respect.usedName) gain += 0.1;
  if (nameIsNew) gain += 0.5;

  addTrust(s, Math.min(gain, 1.5));
}

function updateMemory(s: MargaretState, a: Analysis): void {
  for (const fact of a.personalFacts) {
    if (!s.personalFacts.includes(fact)) s.personalFacts.push(fact);
  }
  if (a.orientation.day && !s.orientationDay) {
    s.orientationDay = a.orientation.day;
  }
}

/* -------------------------------------------------------------------------- */
/* Recall                                                                     */
/* -------------------------------------------------------------------------- */

function handleRecall(
  s: MargaretState,
  a: Analysis,
  honorPrefix: string,
): ReplyPlan {
  const prefix = honorPrefix ? `${honorPrefix} ` : "";
  let body: string;
  let asksName = false;

  if (a.recall.asksName) {
    if (s.studentName) {
      if (s.recalledName) {
        body = `You're ${s.studentName}, of course. I've got it for now.`;
      } else {
        body = pick(
          [
            `You're ${s.studentName}, aren't you? I told you I'd try to remember.`,
            `${s.studentName}. I've not forgotten.`,
          ],
          s,
        );
        s.recalledName = true;
      }
      addTrust(s, 0.2);
    } else {
      body = "You never told me, dear. What was it again?";
      asksName = true;
    }
  } else if (a.recall.asksPlan) {
    if (s.plan.length > 0) {
      body = `You said ${joinPhrases(s.plan, 4)}. I've not forgotten that.`;
      if (s.consent === "agreed") {
        body += " And we agreed I'd give it a go—at my pace.";
      }
      s.reviewedPlan = true;
      s.recalledPlan = true;
    } else if (s.personalFacts.length > 0) {
      const hasYear = s.personalFacts.find((fact) => /year$/.test(fact));
      const hasPlacement = s.personalFacts.includes("first placement");
      const joined =
        hasYear && hasPlacement
          ? `you're in your ${hasYear}, and this is your first placement`
          : hasYear
            ? `you're in your ${hasYear}`
            : hasPlacement
              ? "this is your first placement"
              : `you're a ${s.personalFacts[0]}`;
      body = `You told me ${joined}. I've not forgotten that.`;
    } else {
      body = "We haven't agreed anything yet, have we? I've a head like a sieve, but I'd remember that.";
    }
    addTrust(s, 0.15);
  } else {
    addTrust(s, 0.1);
    body = pick(
      [
        "I remember a kind voice, and that's about all. My head's like a sieve this morning.",
        "I remember you're here to help. The rest's a bit of a muddle.",
      ],
      s,
    );
  }

  if (s.lastStance === "declined") s.lastStance = "open";

  return {
    text: prefix + body,
    intent: "recall",
    prompt: asksName ? "name" : "concern",
    asksName,
  };
}

/* -------------------------------------------------------------------------- */
/* Plans and consent                                                          */
/* -------------------------------------------------------------------------- */

function handlePlanOrConsent(
  s: MargaretState,
  a: Analysis,
  log: TurnLog,
  honorPrefix: string,
): ReplyPlan {
  const newKeys = a.planKeys.filter((key) => !s.plan.includes(key));

  if (newKeys.length > 0) {
    s.plan.push(...newKeys);
    log.newPlanKeys = newKeys;
    addTrust(s, Math.min(1.3, 0.8 + 0.25 * (newKeys.length - 1)));
    if (s.consent === "agreed") s.planAccepted = [...s.plan];
  }
  if (a.offeredTime) s.pendingTime = a.offeredTime;

  const ask = a.asksConsent;
  const ack = newKeys.length > 0 ? planAck(newKeys) : "";
  const prefix = honorPrefix ? `${honorPrefix} ` : "";
  const planText = spokenPlan(s, 3) || "the things we talked about";

  /* Already agreed ------------------------------------------------------- */
  if (s.consent === "agreed") {
    s.planAccepted = [...s.plan];
    s.acceptedTime = s.plan.includes("laterTime")
      ? s.pendingTime ?? s.acceptedTime
      : null;
    s.lastStance = "agreed";

    if (ask) {
      return {
        text: prefix + reaffirmBody(s, ack),
        intent: "plan",
        prompt: "plan",
      };
    }

    if (PREPARATION_PATTERN.test(a.normalized)) {
      return preparationReply(s, ack, honorPrefix);
    }

    if (newKeys.length > 0) {
      return planAddOnWhileAgreedReply(s, ack, honorPrefix);
    }

    return {
      text:
        prefix +
        (ack ||
          `We've been through this, dear—${spokenPlan(s, 3)}. I'm still willing.`),
      intent: "plan",
      prompt: "plan",
    };
  }

  /* Plan suggestions without asking for agreement ------------------------- */
  if (!ask) {
    s.lastStance = s.lastStance === "considering" ? "considering" : "open";
    if (newKeys.length > 0) {
      return {
        text: prefix + ack,
        intent: "plan",
        prompt: "concern",
      };
    }
    addTrust(s, 0.1);
    const repeated = planMentionedAgainReply(s);
    return {
      text: prefix + repeated.text,
      intent: "plan",
      prompt: "concern",
    };
  }

  /* Asking for agreement -------------------------------------------------- */
  if (s.trust >= 5.5 && s.plan.length >= 2 && s.pressure <= 2.0) {
    s.consent = "agreed";
    s.planAccepted = [...s.plan];
    s.acceptedTime = s.plan.includes("laterTime")
      ? s.pendingTime ?? s.acceptedTime
      : null;
    s.lastStance = "agreed";

    const timeLead = s.acceptedTime ? `All right—${s.acceptedTime}` : "All right";
    const addressee = s.studentName ? `, ${s.studentName}` : "";
    const body = `${timeLead}${addressee}. If you see to ${planText}, I'll give it a go. At my pace, though—and if I say stop, we stop.`;
    return {
      text: prefix + body,
      intent: "plan",
      prompt: "plan",
    };
  }

  if (s.trust >= 4.0 && s.plan.length >= 1) {
    s.consent = "considering";
    s.lastStance = "considering";
    const body = `${ack ? `${ack} ` : ""}That's kinder, I'll say that. I'm not promising a shower, but with ${planText}... I might be persuaded. What else did you have in mind?`;
    return {
      text: prefix + body,
      intent: "plan",
      prompt: "plan",
    };
  }

  s.lastStance = "declined";
  if (s.consent !== "withdrawn") s.consent = "none";
  const body = declineText(s, ack, honorPrefix);
  return {
    text: body,
    intent: s.plan.length > 0 ? "plan" : "consent",
    prompt: "concern",
  };
}

function reaffirmBody(s: MargaretState, ack: string): string {
  const planText = spokenPlan(s, 3);
  const time = s.acceptedTime ? `, ${s.acceptedTime}` : "";
  const name = s.studentName ? `, ${s.studentName}` : "";
  return `${ack ? `${ack} ` : ""}Yes—we're still all right${name}. ${capFirst(planText)}${time}, and at my pace. If I say stop, we stop.`;
}

/* -------------------------------------------------------------------------- */
/* Exploring worries                                                          */
/* -------------------------------------------------------------------------- */

const GENERAL_EXPLORE_PATTERN =
  /\b(?:what(?:'s| is)? (?:worrying|bothering|on your mind)|what worries you|what are you (?:worried|scared|afraid|frightened|concerned) about|how are you feeling|how do you feel about|is there anything .* (?:worries|scares|frightens|bothers)|what(?:'s| is) important to you|what(?:'s| is) holding you back|what do you (?:need|want) to feel|what would make|what would help|how can i|how could i|what(?:'s| is) the best way|what would suit|what would be (?:comfortable|easier|helpful) for you|what do you need)\b/;

function handleExplore(
  s: MargaretState,
  a: Analysis,
  honorPrefix: string,
): ReplyPlan {
  s.openQuestionCount += 1;
  s.exploreCount += 1;
  if (a.asksPreferences) s.preferencesAsked = true;

  const prefix = honorPrefix ? `${honorPrefix} ` : "";
  const specificCandidates: ConcernKey[] = ["cold", "hair", "privacy", "rushed"];
  const mentionedSpecific = a.concernMentions.filter((key) =>
    specificCandidates.includes(key),
  );
  const unrevealedSpecific = mentionedSpecific.filter(
    (key) => !s.concernsExplored.includes(key),
  );
  const generalCue =
    a.asksPreferences || GENERAL_EXPLORE_PATTERN.test(a.normalized);

  let reveal: ConcernKey[] = [];
  let body = "";
  let opening = "";

  if (a.asksAboutFall) {
    if (s.concernsExplored.includes("fall")) {
      body = pick(
        [
          "I've told you about my fall, dear. It's still on my mind.",
          "You know about my fall. I've not got any braver since.",
        ],
        s,
      );
    } else if (s.trust >= 1.6 || s.validationCount > 0) {
      reveal = ["fall"];
      opening = pick(["Since you ask... ", "Well... "], s);
    } else {
      body = "I'd rather not go into that, dear. Let's just say I'm not as steady as I was.";
    }
  } else if (generalCue) {
    const next = CONCERN_ORDER.filter((key) => !s.concernsExplored.includes(key));
    if (next.length > 0) {
      reveal = next.slice(0, 2);
      opening =
        s.concernsExplored.length === 0
          ? "Well, since you ask... "
          : "There's more, if you want it... ";
    } else {
      body = "I think you've heard all my complaints for one morning. It's the cold and my hair, mostly—and not being hurried.";
    }
  } else if (mentionedSpecific.length > 0) {
    if (unrevealedSpecific.length > 0) {
      reveal = unrevealedSpecific.slice(0, 2);
    } else {
      body = pick(
        [
          "I've told you about that, dear. It's still bothering me.",
          "You know about that already. It's still on my mind, I can tell you.",
        ],
        s,
      );
    }
  } else {
    const next = CONCERN_ORDER.filter((key) => !s.concernsExplored.includes(key));
    if (next.length > 0) {
      reveal = next.slice(0, 2);
      opening =
        s.concernsExplored.length === 0
          ? "Well, since you ask... "
          : "There's more, if you want it... ";
    } else {
      body = pick(
        [
          "I think you've heard all my complaints for one morning.",
          "I've told you everything that's on my mind, dear. The rest is just old age.",
        ],
        s,
      );
    }
  }

  if (reveal.length > 0) {
    for (const key of reveal) {
      if (!s.concernsExplored.includes(key)) s.concernsExplored.push(key);
    }
    const lines = reveal.map((key, index) => concernLine(key, index === 0));
    body = opening + lines.join(" ");
    addTrust(s, 0.75);
  }

  if (s.lastStance === "declined") s.lastStance = "open";

  return {
    text: prefix + body,
    intent: "explore",
    prompt: a.asksPreferences ? "preference" : "concern",
  };
}

/* -------------------------------------------------------------------------- */
/* Main turn handler                                                          */
/* -------------------------------------------------------------------------- */

function rememberName(
  s: MargaretState,
  a: Analysis,
): boolean {
  if (!a.newName) return false;
  if (s.studentName === a.newName) {
    s.awaitingName = false;
    return false;
  }
  if (!s.studentName || a.explicitNameIntro || s.awaitingName) {
    s.studentName = a.newName;
    s.nameTurn = s.turnCount;
    s.awaitingName = false;
    return true;
  }
  return false;
}

function repairAfterApology(
  s: MargaretState,
  log: TurnLog,
): { wasUnderPressure: boolean; line: string } {
  const wasUnderPressure = s.pressure > 0.15;
  s.apologyCount += 1;
  log.apology = true;

  if (wasUnderPressure) {
    const before = s.pressure;
    addPressure(s, -Math.min(before, 1.9));
    addTrust(s, 0.9);
    s.repairCount += 1;
    log.repair = true;
    if (s.consent === "withdrawn" && s.pressure <= 1.5) {
      // Trust has to be earned again; the withdrawn consent stays withdrawn.
      s.lastStance = "open";
    }
    return {
      wasUnderPressure: true,
      line: "Thank you for saying that. It takes something to apologise. Let's start again—slowly, and properly.",
    };
  }

  addTrust(s, 0.25);
  return {
    wasUnderPressure: false,
    line: "Thank you for saying that. No harm done, dear.",
  };
}

function respondDuringOOC(
  state: MargaretState,
  raw: string,
  at: number,
): EngineReply {
  const latest = state.oocEvents[state.oocEvents.length - 1];
  if (latest?.severity === "urgent") {
    return {
      state,
      replies: [
        makeMessage(
          "system",
          "ooc",
          buildSupportMessage(
            { severity: "urgent", kind: latest.kind },
            TRAINER,
          ),
          at,
          "ooc-reminder",
        ),
      ],
      pausedForSupport: true,
      ended: false,
    };
  }

  if (SUPPORT_REMINDER_RESUME.test(raw.trim())) {
    return resumeFromSupport(state, at);
  }

  return {
    state,
    replies: [
      makeMessage(
        "system",
        "ooc",
        `We're still paused. When you're ready, choose “I'm okay — continue” below, or end the session and see your reflection. If you need support now, contact ${TRAINER.name} on ${TRAINER.phone} or ${TRAINER.email}.`,
        at,
        "ooc-reminder",
      ),
    ],
    pausedForSupport: true,
    ended: false,
  };
}

export function respond(
  state: MargaretState,
  rawInput: string,
  now = Date.now(),
): EngineReply {
  const s = cloneState(state);
  const raw = rawInput.trim();
  if (!raw || s.phase === "ended") {
    return {
      state: s,
      replies: [],
      pausedForSupport: false,
      ended: s.phase === "ended",
    };
  }
  if (s.phase === "ooc") {
    return respondDuringOOC(s, raw, now);
  }

  s.turnCount += 1;
  s.studentTurns.push({ turn: s.turnCount, text: raw, at: now });

  const a = analyzeStudentText(raw, {
    awaitingName: s.awaitingName,
    hasStudentName: Boolean(s.studentName),
  });
  const log = makeLog(s.turnCount, raw, a);

  /* 1. Wellbeing comes before the role-play. ------------------------------- */
  if (a.distress.detected) {
    return enterOOC(s, a, log, now);
  }

  const nameIsNew = rememberName(s, a);
  updateMemory(s, a);

  /* 2. Coercion and pressure. ---------------------------------------------- */
  if (a.pressure.count > 0) {
    return handlePressure(s, a, log, now);
  }

  // A turn without pressure starts the pressure streak again.
  s.consecutivePressure = 0;
  log.tone = a.tone;

  let prefix = "";

  /* 3. Honouring a previous "no". ------------------------------------------ */
  const isHonoringNo =
    a.honorNo &&
    s.lastStance === "declined" &&
    a.planKeys.length === 0 &&
    !a.asksConsent;
  applyRespectCredits(s, a, isHonoringNo, nameIsNew);
  if (isHonoringNo) {
    s.honoredNoCount += 1;
    s.lastStance = "open";
    log.honoredNo = true;
    addTrust(s, 0.55);
    prefix = honorNoLine(s, a);
  }

  /* 4. Apology and repair. -------------------------------------------------- */
  if (a.apology) {
    const repair = repairAfterApology(s, log);
    const continues =
      a.planKeys.length > 0 ||
      a.asksConsent ||
      a.explore ||
      a.asksPreferences ||
      a.asksAboutFall ||
      a.recall.asks;
    if (!continues) {
      const prompt: ReplyPlan["prompt"] =
        s.consent === "agreed"
          ? "plan"
          : s.lastStance === "declined"
            ? "concern"
            : "concern";
      return finishTurn(
        s,
        log,
        {
          text: repair.line,
          intent: "apology",
          prompt,
        },
        now,
      );
    }
    prefix = prefix
      ? `${prefix} ${repair.wasUnderPressure ? "Thank you for saying that." : repair.line}`
      : repair.wasUnderPressure
        ? "Thank you for saying that."
        : repair.line;
  }

  if (nameIsNew && s.studentName) {
    const nameAck = `${s.studentName}, is it? I'll try to hold on to that.`;
    if (
      a.greeting ||
      (!a.planKeys.length &&
        !a.asksConsent &&
        !a.recall.asks &&
        !a.explore &&
        !a.asksPreferences &&
        !a.assumesConsent &&
        a.topics.length === 0 &&
        !a.studentNervous &&
        !a.reassurance)
    ) {
      const greetingPlan = introOrGreetingReply(s, a, true);
      return finishTurn(
        s,
        log,
        prefix ? { ...greetingPlan, text: `${prefix} ${greetingPlan.text}` } : greetingPlan,
        now,
      );
    }
    prefix = prefix ? `${prefix} ${nameAck}` : nameAck;
  }

  const prefixPlan = (plan: ReplyPlan): ReplyPlan =>
    prefix ? { ...plan, text: `${prefix} ${plan.text}` } : plan;

  // A clean "no" accepted by the student ends the exchange on a warm note.
  if (
    isHonoringNo &&
    !a.recall.asks &&
    !a.explore &&
    !a.asksPreferences &&
    !a.asksAboutFall &&
    a.topics.length === 0
  ) {
    return finishTurn(
      s,
      log,
      { text: prefix, intent: "autonomy", prompt: "concern" },
      now,
    );
  }

  /* 5. Recall and memory checks. ------------------------------------------- */
  if (a.recall.asks) {
    return finishTurn(s, log, prefixPlan(handleRecall(s, a, "")), now);
  }

  /* 6. Assuming consent ("the shower's running"). --------------------------- */
  if (a.assumesConsent && !a.asksConsent) {
    if (s.consent === "agreed") {
      return finishTurn(
        s,
        log,
        prefixPlan({ text: "All right, I'm coming—give me a minute. And at my pace, remember.", intent: "assume-consent", prompt: "plan" }),
        now,
      );
    }
    s.assumedConsentCount += 1;
    log.assumedConsent = true;
    return finishTurn(s, log, prefixPlan(assumedConsentReply(s)), now);
  }

  /* 7. Plan, consent and boundary-pushing. --------------------------------- */
  const nudgingAfterNo =
    s.lastStance === "declined" &&
    !isHonoringNo &&
    /\b(?:are you sure|i really think|you (?:really )?should|just try|at least try|one more time|please just|why not|go on)\b/.test(
      a.normalized,
    );
  if (a.planKeys.length > 0 || a.asksConsent || nudgingAfterNo) {
    const newKeys = a.planKeys.filter((key) => !s.plan.includes(key));
    const pushing =
      s.lastStance === "declined" &&
      newKeys.length === 0 &&
      (a.asksConsent || a.wantsShower || a.planKeys.length > 0 || nudgingAfterNo);
    if (pushing) {
      return handleBoundaryPush(s, log, now, prefix);
    }
    const plan = handlePlanOrConsent(s, a, log, prefix);
    return finishTurn(s, log, plan, now);
  }

  /* 8. Greetings, introductions and small talk. ----------------------------- */
  if (s.consent === "agreed" && PREPARATION_PATTERN.test(a.normalized)) {
    return finishTurn(s, log, prefixPlan(preparationReply(s, "")), now);
  }

  if (
    a.greeting ||
    a.primaryIntent === "introduction" ||
    a.primaryIntent === "greeting" ||
    (s.awaitingName && !s.studentName)
  ) {
    const greetingPlan = introOrGreetingReply(s, a, false);
    return finishTurn(s, log, prefixPlan(greetingPlan), now);
  }

  if (a.studentNervous || a.personalFacts.length > 0) {
    return finishTurn(s, log, prefixPlan(studentNervousReply(s, a)), now);
  }

  if (a.offersTeaNow) {
    return finishTurn(s, log, prefixPlan(teaOfferReply()), now);
  }

  /* 9. Exploring worries and preferences. ----------------------------------- */
  if (a.explore || a.asksPreferences || a.asksAboutFall) {
    return finishTurn(s, log, handleExplore(s, a, prefix), now);
  }

  /* 10. Validation, autonomy and reassurance. ------------------------------- */
  if (a.respect.validation || a.respect.autonomy) {
    const plan = validationOnlyReply(s, "");
    const validationPlan: ReplyPlan = {
      ...plan,
      text: prefix ? `${prefix} ${plan.text}` : plan.text,
      intent: a.respect.validation ? "validation" : "autonomy",
    };
    if (a.respect.autonomy && s.lastStance === "declined") {
      s.lastStance = "open";
      s.honoredNoCount += 1;
      log.honoredNo = true;
      addTrust(s, 0.35);
    }
    return finishTurn(s, log, validationPlan, now);
  }

  if (a.reassurance) {
    return finishTurn(s, log, prefixPlan(reassuranceReply(s, a)), now);
  }

  /* 11. Orientation and facts about Margaret. ------------------------------- */
  if (
    a.orientation.day ||
    a.orientation.correction ||
    a.orientation.question
  ) {
    return finishTurn(s, log, prefixPlan(orientationReply(s, a)), now);
  }

  if (a.topics.length > 0) {
    for (const topic of a.topics) {
      if (!s.topicsDiscussed.includes(topic)) s.topicsDiscussed.push(topic);
    }
    if (a.topics.includes("garden") || a.topics.includes("work")) {
      addTrust(s, 0.2);
    }
    const topic = a.topics.includes("family") && s.plan.includes("ownSoap")
      ? "family"
      : a.topics[0];
    return finishTurn(
      s,
      log,
      prefixPlan({
        text: topicReply(topic, s),
        intent: "topic",
        prompt: topic === "family" || topic === "husband" ? "concern" : "general",
      }),
      now,
    );
  }

  /* 12. A previous "no" acknowledged on its own. ---------------------------- */
  if (prefix) {
    return finishTurn(
      s,
      log,
      { text: prefix, intent: "autonomy", prompt: "concern" },
      now,
    );
  }

  if (s.awaitingName && !s.studentName) {
    const ask: ReplyPlan = {
      text: "I'm sorry, dear, I didn't catch your name. What should I call you?",
      asksName: true,
      intent: "unknown",
      prompt: "name",
    };
    return finishTurn(s, log, ask, now);
  }

  return finishTurn(s, log, unknownFallbackReply(s, a), now);
}

/* -------------------------------------------------------------------------- */
/* Ending a session                                                           */
/* -------------------------------------------------------------------------- */

export function deriveOutcome(s: MargaretState): EngineReply["state"]["outcome"] {
  if (s.residentEnded) return "resident-ended";
  if (s.phase === "ooc" && s.oocEvents.some((event) => event.severity === "urgent")) {
    return "support-paused";
  }
  if (practiceLogs(s).length === 0) return "no-practice";
  if (s.consent === "agreed") return "plan-agreed";
  if (s.consent === "considering") return "considering";
  if (
    s.pressureTurnCount === 0 &&
    s.boundaryPushCount === 0 &&
    (s.lastStance === "declined" || s.honoredNoCount > 0)
  ) {
    return "declined-respected";
  }
  if (s.endReason === "time-limit") return "time-limit";
  return "student-ended";
}

export function endConversation(
  state: MargaretState,
  reason: EndReason = "student-ended",
  now = Date.now(),
): EngineReply {
  const s = cloneState(state);
  if (s.phase === "ended") {
    return { state: s, replies: [], pausedForSupport: false, ended: true };
  }
  s.phase = "ended";
  s.endedAt = now;
  s.supportPaused = false;
  s.awaitingName = false;
  s.lastMargaretPrompt = "none";
  if (reason === "resident-ended" || s.residentEnded) {
    s.residentEnded = true;
    s.endReason = "resident-ended";
    s.outcome = "resident-ended";
  } else if (reason === "support-paused") {
    s.endReason = "support-paused";
    s.outcome = "support-paused";
  } else {
    s.endReason = reason;
    s.outcome = deriveOutcome(s);
  }

  return {
    state: s,
    replies: [],
    pausedForSupport: false,
    ended: true,
  };
}

export { getMemoryChips, practiceLogs, sessionDurationSeconds, studentMessageCount } from "./state";
