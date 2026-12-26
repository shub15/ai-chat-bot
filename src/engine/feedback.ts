import { DIGNITY_EFFECT, PLAN_META } from "./catalog";
import { TRAINER } from "./config";
import {
  getMemoryChips,
  practiceLogs,
  sessionDurationSeconds,
  studentMessageCount,
} from "./state";
import type {
  Debrief,
  DignityHarmKind,
  FeedbackDimension,
  FeedbackLevel,
  MargaretState,
  Outcome,
  PlanKey,
} from "./types";

const STATUS_LABEL: Record<FeedbackLevel, string> = {
  strength: "Strength",
  developing: "Developing",
  practice: "Keep practising",
  "not-assessed": "Not assessed yet",
};

const HARM_PHRASE: Record<DignityHarmKind, string> = {
  threat: "using a threat",
  physical: "taking over physically",
  shaming: "shaming her",
  dismissive: "dismissing her feelings",
  bribe: "trying to buy her agreement",
  infantilize: "speaking to her like a child",
};

function dimension(
  key: FeedbackDimension["key"],
  title: string,
  level: FeedbackLevel,
  noticed: string,
  tryThis: string,
): FeedbackDimension {
  return {
    key,
    title,
    level,
    statusLabel: STATUS_LABEL[level],
    noticed,
    tryThis,
  };
}

function planList(keys: PlanKey[]): string {
  const labels = keys.map((key) => PLAN_META[key].label.toLowerCase());
  if (labels.length === 0) return "";
  if (labels.length === 1) return labels[0];
  if (labels.length === 2) return `${labels[0]} and ${labels[1]}`;
  return `${labels.slice(0, -1).join(", ")} and ${labels[labels.length - 1]}`;
}

function agreedSummary(state: MargaretState): string {
  const plan = planList(state.planAccepted);
  const when = state.acceptedTime ? ` (${state.acceptedTime})` : "";
  return plan
    ? `Margaret agreed to try the shower plan we agreed on: ${plan}${when}.`
    : "Margaret agreed to try the shower plan.";
}

function communicationFeedback(state: MargaretState): FeedbackDimension {
  const title = "Communication";
  const turns = practiceLogs(state).length;

  if (turns === 0) {
    return dimension(
      "communication",
      title,
      "not-assessed",
      "There wasn't a practice turn to reflect on yet.",
      "Start with a warm hello and one open question, such as “What's making today difficult?”",
    );
  }

  const usedValidation = state.validationCount > 0;
  const usedExplore = state.exploreCount > 0;
  const usedRepair = state.repairCount > 0;
  const usedNo = state.honoredNoCount > 0;
  const pressured = state.pressureTurnCount > 0;

  if (state.residentEnded) {
    return dimension(
      "communication",
      title,
      "practice",
      "Margaret ended the conversation early because she felt hurried or pressured. Once she was on the defensive, no amount of explaining could rebuild the conversation.",
      "Try naming what you notice before asking for anything: “You look worried—can you tell me what's bothering you?” Then pause and listen before suggesting a plan.",
    );
  }

  if (state.forcefulTurnCount >= 2) {
    return dimension(
      "communication",
      title,
      "practice",
      "Several of your turns told Margaret what she must do, or spoke over her worries. She became less willing to engage.",
      "Swap instructions for an invitation. Instead of “You need a shower”, try “What would make a shower feel more manageable today?”",
    );
  }

  if (
    !pressured &&
    usedValidation &&
    usedExplore &&
    (usedNo || state.mixedTurnCount === 0) &&
    (state.consent === "agreed" || usedNo || state.openQuestionCount >= 2)
  ) {
    return dimension(
      "communication",
      title,
      "strength",
      usedNo
        ? "You asked open questions, checked what Margaret understood, and responded to her worries without pushing. When she said no, you accepted it."
        : "You listened for what was stopping Margaret and reflected it back before moving to a plan. She felt heard, and that changed the conversation.",
      "Keep doing this when the conversation gets stuck. One well-timed “What's worrying you most?” is worth more than a list of solutions.",
    );
  }

  if (pressured) {
    return dimension(
      "communication",
      title,
      usedRepair ? "developing" : "practice",
      state.mixedTurnCount > 0
        ? "You offered some kind words, but they came with a hurry or an instruction. Margaret heard the pressure more loudly than the reassurance."
        : "At least one turn rushed or directed Margaret. She became more guarded, even if some of your other turns were gentle.",
      usedRepair
        ? "You apologised and tried to repair things, which helped. Next time, slow down before the pressure builds: one question, then wait."
        : 'Before you suggest a plan, say what you have understood in your own words. "It sounds like the cold and your hair are the real worries" is a good start.',
    );
  }

  if (usedValidation || usedExplore || usedRepair) {
    return dimension(
      "communication",
      title,
      "developing",
      usedExplore
        ? "You asked what was on Margaret's mind, which opened the conversation. There is room to reflect her feelings back more often before moving on."
        : "You acknowledged Margaret's feelings, which helped her relax. Asking one open question would help you understand what is behind her reluctance.",
      usedExplore
        ? "After Margaret answers, try reflecting it back in your own words before asking the next question."
        : "Follow a reflection with an open question: “It sounds like mornings are hard. What would make this one easier?”",
    );
  }

  return dimension(
    "communication",
    title,
    "developing",
    "You spoke with Margaret, but there was little exploration of what was stopping her. She stayed polite rather than opening up.",
    "Begin with a simple open question: “What's making the shower difficult today?” Then give her time to answer.",
  );
}

function consentFeedback(state: MargaretState): FeedbackDimension {
  const title = "Consent";
  const turns = practiceLogs(state).length;

  if (turns === 0) {
    return dimension(
      "consent",
      title,
      "not-assessed",
      "There wasn't a practice turn to reflect on yet.",
      "Before suggesting any care, ask what Margaret would like and make it safe for her to say no.",
    );
  }

  if (state.withdrewConsentByPressure) {
    return dimension(
      "consent",
      title,
      "practice",
      "Margaret had agreed to the plan, then withdrew her consent when you kept pushing or hurried her. Agreement in one moment does not cover the next.",
      "When Margaret agrees, restate the plan and say, “Tell me if you change your mind.” If she hesitates, stop and check rather than pressing on.",
    );
  }

  if (state.assumedConsentCount > 0) {
    return dimension(
      "consent",
      title,
      "practice",
      "You moved ahead with the shower before Margaret agreed—for example by saying the shower was ready or it was time for one. She reminded you that she hadn't said yes.",
      "Ask before acting: “Would you be comfortable trying a shower with a warm towel and chair, or would you rather leave it for now?”",
    );
  }

  if (state.boundaryPushCount > 0) {
    return dimension(
      "consent",
      title,
      state.boundaryPushCount >= 2 ? "practice" : "developing",
      state.boundaryPushCount >= 2
        ? "Margaret declined, and you asked again more than once. She had to repeat her “no”, which weakened her trust in you."
        : "When Margaret declined, you asked again without offering a new option. She reminded you that she had already said no.",
      "Treat the first “no” as information, not a hurdle. Acknowledge it, then ask what she would find helpful—or accept that today is not the day.",
    );
  }

  if (state.pressureTurnCount > 0) {
    return dimension(
      "consent",
      title,
      "practice",
      "You used pressure before Margaret had freely agreed. Even if she did not say yes, she was not being offered a genuine choice.",
      "Try offering two acceptable options—now or later, shower or wash, sit or stand—and accept whichever she chooses.",
    );
  }

  if (state.consent === "agreed" && state.consentRequestCount > 0 && state.pressureTurnCount === 0) {
    return dimension(
      "consent",
      title,
      "strength",
      `You asked before acting, and Margaret agreed to the plan: ${planList(state.planAccepted) || "the shower"}. You also made clear it was her choice and that she could stop.`,
      "When she agrees, check again just before you begin: “Is now still okay?” Ongoing consent is part of the care.",
    );
  }

  if (state.honoredNoCount > 0 && state.pressureTurnCount === 0) {
    return dimension(
      "consent",
      title,
      "strength",
      "Margaret said no, and you accepted it without pressure. You made it clear that not having a shower today was a valid outcome.",
      "If you revisit the topic later, ask fresh rather than re-arguing: “Has anything changed? Would you like to think about it again?”",
    );
  }

  if (state.consent === "considering" && state.pressureTurnCount === 0) {
    return dimension(
      "consent",
      title,
      "developing",
      "You offered a plan Margaret might consider, and she hadn't said yes yet. That's a good place to pause and check what else she needs.",
      "Ask a direct consent question: “Would you like to try it with those changes, or leave it for today?” Then accept the answer.",
    );
  }

  if (state.consentRequestCount > 0) {
    return dimension(
      "consent",
      title,
      "developing",
      "You asked Margaret for her view, which is a good start. She had not yet given a clear yes, and the choice needed to stay open.",
      "Make the choice concrete: “Would you like to try a shower with a warm towel, or would you rather wait until later?”",
    );
  }

  return dimension(
    "consent",
    title,
    "developing",
    state.lastStance === "declined"
      ? "Margaret declined, but you hadn't explicitly asked for her consent or made clear that no was welcome."
      : "You didn't explicitly ask for Margaret's consent or offer her a choice before discussing the shower.",
    "Ask directly and leave room for no: “Would you be happy to try a shower if we made it warmer, or would you rather not today?”",
  );
}

function dignityFeedback(state: MargaretState): FeedbackDimension {
  const title = "Dignity";
  const turns = practiceLogs(state).length;

  if (turns === 0) {
    return dimension(
      "dignity",
      title,
      "not-assessed",
      "There wasn't a practice turn to reflect on yet.",
      "Speak to Margaret as the adult she is: use her name, explain before you act, and protect her privacy.",
    );
  }

  if (state.dignityHarm.length > 0) {
    const harm = state.dignityHarm[0];
    return dimension(
      "dignity",
      title,
      "practice",
      `At least once you undermined Margaret's dignity by ${HARM_PHRASE[harm]}. She noticed, and it made her less willing to trust you.`,
      state.dignityHarm.includes("physical")
        ? "Explain what you'd like to do and why, ask permission before touching anything, and keep her covered and private."
        : harm === "infantilize"
          ? "Use adult language and avoid endearments like “good girl” or “sweetie”. Respectful warmth sounds like “Margaret, would you like…?”"
          : "Keep your language respectful even when you feel frustrated. If you feel yourself wanting to threaten, shame or bribe, pause and ask for a trainer's support.",
    );
  }

  if (state.residentEnded) {
    return dimension(
      "dignity",
      title,
      "practice",
      "Margaret felt dismissed and asked you to leave. The way you spoke to her overrode her wishes and left her feeling small.",
      "Slow down and restore her sense of control: “I'm sorry—this is your choice. What would help you feel comfortable?”",
    );
  }

  if (state.forcefulTurnCount > 0 || state.mixedTurnCount > 0) {
    return dimension(
      "dignity",
      title,
      "developing",
      "Some of your language was warm, but directives or a hurried tone crept in. Margaret noticed the mixed message.",
      "Try explaining your role and asking before each step: “I'll fetch a warm towel—is that okay?” Small permissions protect dignity.",
    );
  }

  const protectedPrivacy =
    state.plan.includes("privacy") ||
    state.plan.includes("doorAjar") ||
    state.plan.includes("stayClose") ||
    state.plan.includes("ownSoap");
  const respectfulCues =
    state.validationCount > 0 ||
    state.autonomyCount > 0 ||
    state.choiceCount > 0 ||
    state.honoredNoCount > 0;

  if (respectfulCues && (state.pressureTurnCount === 0 || state.repairCount > 0)) {
    return dimension(
      "dignity",
      title,
      "strength",
      protectedPrivacy
        ? "You treated Margaret as the expert on her own life. You offered choices, respected her privacy and kept her preferences—like her own soap—at the centre of the plan."
        : "You spoke to Margaret as a grown woman with her own views: you used her name, offered choices and didn't talk down to her.",
      "Keep protecting privacy when the practical tasks begin: explain what will happen, ask before each step, and keep her covered.",
    );
  }

  return dimension(
    "dignity",
    title,
    "developing",
    "You were polite, but there were few moments that actively protected Margaret's dignity, such as offering choices or asking permission.",
    "Name one small choice or privacy preference and build it into the plan: “Would you like the door left ajar? I'll wait outside until you call.”",
  );
}

function getOutcomePresentation(
  state: MargaretState,
): { title: string; summary: string } {
  const outcome = state.outcome ?? "student-ended";
  switch (outcome) {
    case "plan-agreed":
      return {
        title: "A shared plan, at Margaret's pace",
        summary: `${agreedSummary(state)} She knows she can stop at any point.`,
      };
    case "considering":
      return {
        title: "Margaret is thinking it over",
        summary:
          "You gave Margaret something to consider, but she had not agreed by the end. A pause is not a yes—check what else she needs and ask directly.",
      };
    case "declined-respected":
      return {
        title: "A ‘no’ was heard and respected",
        summary:
          "Margaret chose not to have a shower today, and you accepted that. In this scenario, a respectful “no” is a valid outcome.",
      };
    case "resident-ended":
      return {
        title: "Margaret ended the conversation",
        summary:
          "Margaret asked you to leave after feeling pressured. Return to the debrief to see what escalated and what to try next time.",
      };
    case "support-paused":
      return {
        title: "You paused to get support",
        summary:
          "You stepped out of the scenario to look after yourself. That was the right priority—your wellbeing matters more than finishing the role-play.",
      };
    case "time-limit":
      return {
        title: "Time was up",
        summary:
          "The session reached its time limit. Before trying again, look at what you learned about Margaret and where the conversation got stuck.",
      };
    case "no-practice":
      return {
        title: "No practice turn yet",
        summary:
          "The session ended before you had a chance to practise. When you're ready, start again and try one open question.",
      };
    case "student-ended":
    default:
      if (state.withdrewConsentByPressure) {
        return {
          title: "Consent was withdrawn",
          summary:
            "Margaret had agreed, then changed her mind when pressure continued. Ending there was right—her consent can be withdrawn at any point.",
        };
      }
      return {
        title: "Session ended",
        summary:
          "You ended the conversation before a shared plan was reached. The feedback below shows what to build on next time.",
      };
  }
}

function carryForwardText(state: MargaretState, dimensions: FeedbackDimension[]): string {
  if (practiceLogs(state).length === 0) {
    return "Start with one open question about what would make the shower easier, and let Margaret's answer guide you.";
  }
  const order: FeedbackDimension["key"][] = ["consent", "dignity", "communication"];
  const weakest = [...dimensions]
    .filter((d) => d.level !== "strength")
    .sort((a, b) => {
      const rank: Record<FeedbackLevel, number> = {
        practice: 0,
        developing: 1,
        strength: 2,
        "not-assessed": 3,
      };
      return rank[a.level] - rank[b.level] || order.indexOf(a.key) - order.indexOf(b.key);
    })[0];

  if (weakest) {
    if (weakest.key === "consent") {
      return "Next time, pause before any practical step and ask a clear consent question. If Margaret says no, acknowledge it and stop pushing.";
    }
    if (weakest.key === "dignity") {
      return "Next time, protect dignity on purpose: use Margaret's name, explain each step, and offer a choice that keeps her in control.";
    }
    return "Next time, lead with curiosity: ask one open question, reflect what you hear, and wait before offering a solution.";
  }
  return "Next time, practise ending on a clear, kind note: confirm the plan, restate that it is her choice, and say when you'll check back.";
}

export function getDebrief(
  state: MargaretState,
  now = Date.now(),
): Debrief {
  const communication = communicationFeedback(state);
  const consent = consentFeedback(state);
  const dignity = dignityFeedback(state);
  const dimensions = [communication, consent, dignity];
  const outcome = (state.outcome ?? "student-ended") as Outcome;
  const presentation = getOutcomePresentation(state);

  return {
    outcome,
    outcomeTitle: presentation.title,
    outcomeSummary: presentation.summary,
    pausedForSupport: state.oocEvents.length > 0,
    supportEvents: state.oocEvents,
    residentEnded: state.residentEnded,
    dimensions,
    carryForward: carryForwardText(state, dimensions),
    memoryChips: getMemoryChips(state, 6),
    stats: {
      durationSeconds: sessionDurationSeconds(state, now),
      studentTurns: studentMessageCount(state),
      planCount: state.plan.length,
      agreedPlanCount: state.planAccepted.length,
    },
  };
}

export function trainerContact() {
  return TRAINER;
}

export { DIGNITY_EFFECT };
