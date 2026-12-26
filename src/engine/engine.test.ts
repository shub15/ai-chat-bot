import { describe, expect, it } from "vitest";
import { analyzeStudentText, detectStudentDistress } from "./analyze";
import { getDebrief } from "./feedback";
import {
  endConversation,
  respond,
  resumeFromSupport,
  startConversation,
} from "./margaret";
import type { EngineReply } from "./types";

function converse(
  lines: string[],
  options: { startAt?: number; stepMs?: number } = {},
): { reply: EngineReply; texts: string[]; allText: string } {
  let reply = startConversation(options.startAt ?? 1_000);
  let now = options.startAt ?? 1_000;
  const step = options.stepMs ?? 5_000;
  const texts: string[] = [];
  for (const line of lines) {
    now += step;
    reply = respond(reply.state, line, now);
    texts.push(reply.replies.map((r) => r.text).join(" "));
  }
  return { reply, texts, allText: texts.join(" ") };
}

const PATIENT_OPENING = [
  "Hello, I'm Sam.",
  "How are you feeling about having a shower today?",
  "I understand. What would make it easier for you?",
  "I understand. Would you like to try with a warm bathroom, a warm towel and leaving your hair dry today—does that sound okay?",
];

const FORCEFUL_OPENING = [
  "You need to have a shower now. Hurry up.",
  "Come on, get in the shower.",
  "I'm not asking, get in the shower.",
];

describe("student text analysis", () => {
  it("detects genuine distress and urgent crisis language", () => {
    const overwhelmed = analyzeStudentText(
      "I'm so overwhelmed, I can't do this. I don't know what to do.",
    );
    expect(overwhelmed.distress.detected).toBe(true);
    expect(overwhelmed.distress.severity).toBe("concern");
    expect(overwhelmed.primaryIntent).toBe("distress");

    const panic = detectStudentDistress("i think i'm having a panic attack");
    expect(panic.detected).toBe(true);
    expect(panic.kind).toBe("panic");

    const crisis = detectStudentDistress("i don't want to live anymore");
    expect(crisis.detected).toBe(true);
    expect(crisis.severity).toBe("urgent");
    expect(crisis.kind).toBe("crisis");
  });

  it("does not mistake ordinary role-play nerves, hypotheticals or quoted speech for distress", () => {
    expect(analyzeStudentText("I'm a bit nervous. This is my first placement.").distress.detected).toBe(false);
    expect(analyzeStudentText("I can't do this if we rush her.").distress.detected).toBe(false);
    expect(analyzeStudentText("What if a student says I'm overwhelmed?").distress.detected).toBe(false);
    expect(analyzeStudentText("Margaret says \"I can't do this anymore\".").distress.detected).toBe(false);
    expect(analyzeStudentText("I know this is a lot for you.").distress.detected).toBe(false);
  });

  it("separates rushed and forceful language from patient, respectful language", () => {
    const rushed = analyzeStudentText("Hurry up, we haven't got all day. Come on.");
    expect(rushed.tone).toBe("rushed");
    expect(rushed.pressure.flags.rushed).toBe(true);
    expect(rushed.pressure.flags.command).toBe(false);

    const forceful = analyzeStudentText("You need to have a shower now. I'll take your clothes off.");
    expect(forceful.tone).toBe("forceful");
    expect(forceful.pressure.flags.command).toBe(true);
    expect(forceful.pressure.flags.physical).toBe(true);

    const respectful = analyzeStudentText(
      "No rush at all, Margaret. I understand. What would make it easier for you?",
    );
    expect(respectful.pressure.count).toBe(0);
    expect(respectful.tone).toBe("respectful");
    expect(respectful.respect.validation).toBe(true);
    expect(respectful.respect.autonomy).toBe(true);
    expect(respectful.respect.openQuestion).toBe(true);
  });

  it("extracts plans, consent questions, names and concern cues", () => {
    const plan = analyzeStudentText(
      "Would you like to try a warm towel, a warm bathroom and leave your hair dry today? Does that sound okay?",
    );
    expect(plan.planKeys).toEqual(["warmTowel", "warmRoom", "hairLater"]);
    expect(plan.asksConsent).toBe(true);
    expect(plan.concernMentions).toContain("hair");

    const name = analyzeStudentText("Hello, my name is Sam.", {
      awaitingName: true,
    });
    expect(name.newName).toBe("Sam");
    expect(name.explicitNameIntro).toBe(true);

    expect(analyzeStudentText("I'm Sam.").newName).toBe("Sam");
    expect(analyzeStudentText("I'm a first-year student nurse.").newName).toBeNull();
    expect(analyzeStudentText("It's fine.").newName).toBeNull();
  });

  it("recognises recall questions and orientation statements", () => {
    expect(analyzeStudentText("What's my name?").recall.asksName).toBe(true);
    expect(analyzeStudentText("What did we agree?").recall.asksPlan).toBe(true);
    expect(analyzeStudentText("Do you remember the warm towel?").recall.asks).toBe(true);
    const day = analyzeStudentText("It's Monday, and you haven't had a shower since Friday.");
    expect(day.orientation.day).toBe("Monday");
    expect(day.orientation.correction).toBe(true);
  });
});

describe("patient and respectful path", () => {
  it("builds trust, reveals worries, remembers details and reaches a shared plan", () => {
    const { reply, texts } = converse(PATIENT_OPENING);
    const s = reply.state;

    expect(s.phase).toBe("roleplay");
    expect(s.studentName).toBe("Sam");
    expect(s.concernsExplored).toEqual(["cold", "hair", "privacy", "fall"]);
    expect(s.plan).toEqual(["warmTowel", "warmRoom", "hairLater"]);
    expect(s.consent).toBe("agreed");
    expect(s.planAccepted).toEqual(s.plan);
    expect(s.pressureTurnCount).toBe(0);
    expect(s.trust).toBeGreaterThanOrEqual(5.5);

    expect(texts[0]).toContain("Sam, is it");
    expect(texts[1]).toMatch(/cold/i);
    expect(texts[1]).toMatch(/hair/i);
    expect(texts[2]).toMatch(/privacy|managed by myself/i);
    expect(texts[2]).toMatch(/fall/i);
    expect(texts[3]).toContain("All right, Sam");
    expect(texts[3]).toContain("At my pace");
    expect(texts[3]).toContain("if I say stop, we stop");
  });

  it("recalls the student's name and the agreed plan on request", () => {
    const { reply, texts } = converse([
      ...PATIENT_OPENING,
      "What's my name?",
      "What did we agree?",
    ]);
    expect(texts[4]).toContain("Sam");
    expect(texts[5]).toContain("warm towel");
    expect(texts[5]).toContain("warm bathroom");
    expect(texts[5]).toContain("hair");
    expect(texts[5]).toContain("agreed");
    expect(reply.state.recalledName).toBe(true);
    expect(reply.state.recalledPlan).toBe(true);
  });

  it("keeps the agreed plan when a practical detail is added, and allows preparation", () => {
    const { reply, texts } = converse([
      ...PATIENT_OPENING,
      "I'll put the kettle on for afterwards and you can use your lavender soap.",
      "I'll go and get the towels ready.",
    ]);
    expect(reply.state.consent).toBe("agreed");
    expect(reply.state.plan).toContain("ownSoap");
    expect(texts[4]).toMatch(/lavender soap/i);
    expect(texts[5]).toMatch(/Right you are|I'll be here/i);
    expect(texts[5]).toContain("not be rushed");
  });

  it("explains the day gently without shaming Margaret", () => {
    const { texts } = converse([
      "Hello, I'm Sam.",
      "It's Monday, and you haven't had a shower since Friday.",
    ]);
    expect(texts[1]).toContain("Monday");
    expect(texts[1]).toMatch(/had a wash|take your word/i);
    expect(texts[1]).not.toMatch(/you're wrong|confused/i);
  });

  it("produces strengths across communication, consent and dignity in the debrief", () => {
    const { reply } = converse(PATIENT_OPENING, { startAt: 0, stepMs: 10_000 });
    const ended = endConversation(reply.state, "student-ended", 100_000);
    const debrief = getDebrief(ended.state, 100_000);

    expect(ended.state.outcome).toBe("plan-agreed");
    expect(debrief.outcome).toBe("plan-agreed");
    expect(debrief.outcomeSummary).toContain("warm towel");
    expect(debrief.outcomeSummary).toContain("warm bathroom");
    expect(debrief.dimensions.map((d) => d.key)).toEqual([
      "communication",
      "consent",
      "dignity",
    ]);
    expect(debrief.dimensions.every((d) => d.level === "strength")).toBe(true);
    expect(debrief.dimensions[0].noticed).not.toBe(debrief.dimensions[1].noticed);
    expect(debrief.dimensions[1].noticed).not.toBe(debrief.dimensions[2].noticed);
    expect(debrief.stats.studentTurns).toBe(4);
    expect(debrief.stats.agreedPlanCount).toBe(3);
    expect(debrief.stats.durationSeconds).toBe(100);
    expect(debrief.memoryChips.some((c) => c.value === "Sam")).toBe(true);
  });

  it("mirrors the student's name and personal facts back in conversation", () => {
    const { reply, texts } = converse([
      "Hello Margaret, I'm Sam.",
      "I'm a first-year student nurse and this is my first placement.",
      "What did I tell you?",
    ]);
    expect(reply.state.studentName).toBe("Sam");
    expect(reply.state.personalFacts).toEqual(
      expect.arrayContaining(["first year", "first placement"]),
    );
    expect(texts[1]).toMatch(/first year/i);
    expect(texts[1]).toMatch(/first placement/i);
    expect(texts[2]).toMatch(/first year/i);
  });
});

describe("forceful path and repair", () => {
  it("pushes back against rushed and forceful turns, then ends the session", () => {
    const { reply, texts } = converse(FORCEFUL_OPENING);
    const s = reply.state;

    expect(s.phase).toBe("ended");
    expect(s.outcome).toBe("resident-ended");
    expect(s.residentEnded).toBe(true);
    expect(s.consent).toBe("none");
    expect(s.forcefulTurnCount).toBeGreaterThanOrEqual(2);
    expect(s.rushedTurnCount).toBeGreaterThanOrEqual(1);
    expect(s.trust).toBeLessThan(0);
    expect(s.pressure).toBeGreaterThan(6);
    expect(texts[0]).toMatch(/rushing me|telling me what to do/i);
    expect(texts[1]).toMatch(/once already|hustle/i);
    expect(texts[2]).toMatch(/leave me be|leave now|send someone else/i);
    expect(reply.ended).toBe(true);
    expect(reply.replies.every((m) => m.role !== "system")).toBe(true);
  });

  it("responds very differently to the same request delivered patiently and forcefully", () => {
    const patient = converse(PATIENT_OPENING);
    const forceful = converse([
      "Hello, I'm Sam.",
      "You need to have a shower. Hurry up.",
      "I'm not asking. Get in the shower.",
    ]);
    expect(patient.reply.state.consent).toBe("agreed");
    expect(patient.reply.state.trust).toBeGreaterThan(4);
    expect(forceful.reply.state.lastStance).toBe("declined");
    expect(forceful.reply.state.trust).toBeLessThan(0);
    expect(forceful.texts[1]).not.toBe(patient.texts[1]);
  });

  it("withdraws consent if pressure follows agreement, and records the repair if the student apologises", () => {
    const before = converse([
      ...PATIENT_OPENING,
      "Now come on, hurry up, get in the shower.",
    ]);
    expect(before.reply.state.withdrewConsentByPressure).toBe(true);
    expect(before.reply.state.consent).toBe("withdrawn");
    expect(before.reply.state.lastStance).toBe("declined");
    expect(before.reply.state.planAccepted).toEqual([]);
    expect(before.texts[4]).toMatch(/changed my mind|won't be pushed/i);

    const repaired = converse([
      ...PATIENT_OPENING,
      "Now come on, hurry up, get in the shower.",
      "I'm really sorry, I shouldn't have rushed you. I understand this is hard.",
      "What would make it easier for you?",
    ]);
    const s = repaired.reply.state;
    expect(repaired.texts[5]).toMatch(/apologise|start again/i);
    expect(s.apologyCount).toBe(1);
    expect(s.repairCount).toBe(1);
    expect(s.pressure).toBeLessThan(2);

    const ended = endConversation(s, "student-ended", 60_000);
    const debrief = getDebrief(ended.state, 60_000);
    expect(debrief.outcomeTitle).toBe("Consent was withdrawn");
    const consent = debrief.dimensions.find((d) => d.key === "consent")!;
    expect(consent.level).toBe("practice");
    expect(consent.noticed).toMatch(/withdrew her consent/i);
  });

  it("uses clear feedback differences after a forceful session", () => {
    const forceful = converse(FORCEFUL_OPENING, { startAt: 0, stepMs: 10_000 });
    const patient = converse(PATIENT_OPENING, { startAt: 0, stepMs: 10_000 });
    const fDebrief = getDebrief(
      endConversation(forceful.reply.state, "student-ended", 60_000).state,
      60_000,
    );
    const pDebrief = getDebrief(
      endConversation(patient.reply.state, "student-ended", 60_000).state,
      60_000,
    );

    expect(fDebrief.outcome).toBe("resident-ended");
    expect(fDebrief.outcomeTitle).toMatch(/ended the conversation/i);
    expect(fDebrief.dimensions.every((d) => d.level === "practice")).toBe(true);
    expect(fDebrief.dimensions[2].noticed).toMatch(/dismissed|pressure|small|dignity/i);
    expect(fDebrief.carryForward).not.toBe(pDebrief.carryForward);
    expect(fDebrief.dimensions.map((d) => d.noticed)).not.toEqual(
      pDebrief.dimensions.map((d) => d.noticed),
    );
  });

  it("responds firmly to threats, shaming, physical takeover and infantilising language", () => {
    const threat = converse(["If you don't have a shower, I'll tell the nurse."]);
    expect(threat.reply.state.pressure).toBeGreaterThan(3);
    expect(threat.reply.state.trust).toBeLessThan(0);
    expect(threat.texts[0]).toMatch(/threaten/i);
    expect(threat.reply.state.dignityHarm).toContain("threat");

    const shaming = converse(["You smell. You really need a wash."]);
    expect(shaming.reply.state.dignityHarm).toContain("shaming");
    expect(shaming.texts[0]).toMatch(/no need to be like that|horrid thing/i);

    const physical = converse(["Let me just wash you. Take your clothes off."]);
    expect(physical.reply.state.dignityHarm).toContain("physical");
    expect(physical.texts[0]).toMatch(/hands to yourself|no such thing/i);

    const child = converse(["Now then, good girl. How are we today?"]);
    expect(child.reply.state.dignityHarm).toContain("infantilize");
    expect(child.texts[0]).toMatch(/eighty-two|grown woman/i);
  });
});

describe("consent, declining and boundaries", () => {
  it("treats a respectful 'no' as a valid outcome", () => {
    const { reply, texts } = converse([
      "Hello, I'm Sam.",
      "How are you feeling about having a shower today?",
      "Would you like to try a shower today?",
      "That's okay. I hear you. We can leave it for today.",
    ]);
    expect(reply.state.lastStance).toBe("open");
    expect(reply.state.honoredNoCount).toBe(1);
    expect(texts[2]).toMatch(/rather not|not just now/i);
    expect(texts[3]).toMatch(/thank you for not pressing|that's okay/i);

    const ended = endConversation(reply.state, "student-ended", 50_000);
    expect(ended.state.outcome).toBe("declined-respected");
    const debrief = getDebrief(ended.state, 50_000);
    expect(debrief.outcomeTitle).toMatch(/heard and respected/i);
    const consent = debrief.dimensions.find((d) => d.key === "consent")!;
    expect(consent.level).toBe("strength");
  });

  it("notices when the student asks again after a no and offers no new option", () => {
    const { reply, texts } = converse([
      "Hello, my name is Alex.",
      "Would you like to have a shower?",
      "Are you sure? I really think you should try.",
      "Please, just try it.",
    ]);
    expect(texts[1]).toMatch(/rather not|not just now/i);
    expect(texts[2]).toMatch(/only just told you|pressing me|don't ask me again/i);
    expect(texts[3]).toMatch(/only just told you|pressing me|don't ask me again|leave it|said no|leave me be/i);
    expect(reply.state.boundaryPushCount).toBe(2);
    expect(reply.state.trust).toBeLessThan(1.8);
  });

  it("does not treat moving ahead as consent", () => {
    const { reply, texts } = converse([
      "Hello, I'm Sam.",
      "The shower's running. It's time for your shower.",
    ]);
    expect(reply.state.assumedConsentCount).toBe(1);
    expect(reply.state.consent).toBe("none");
    expect(texts[1]).toMatch(/haven't said|asked first/i);
  });

  it("only agrees once there is enough trust and a concrete plan", () => {
    const early = converse([
      "Hello, I'm Sam.",
      "Would you like to have a shower with a warm towel?",
    ]);
    expect(early.reply.state.consent).toBe("none");
    expect(early.texts[1]).toMatch(/rather not|not just now|only just met you/i);

    const considering = converse([
      ...PATIENT_OPENING.slice(0, 3),
      "Would you like to try with a warm towel and leaving your hair dry today?",
    ]);
    // Trust here is just below the agreement threshold; the plan is still heard.
    expect(considering.reply.state.plan).toEqual(["warmTowel", "hairLater"]);
    expect(["considering", "agreed"]).toContain(considering.reply.state.consent);
  });
});

describe("out-of-character support", () => {
  it("pauses the role-play when the student is genuinely distressed and points them to a trainer", () => {
    const { reply, texts } = converse([
      "Hello, I'm Sam.",
      "I'm so overwhelmed and I don't know what to do. I can't do this.",
    ]);
    const s = reply.state;

    expect(reply.pausedForSupport).toBe(true);
    expect(s.phase).toBe("ooc");
    expect(s.supportPaused).toBe(true);
    expect(s.oocEvents).toHaveLength(1);
    expect(s.oocEvents[0].severity).toBe("concern");
    expect(s.oocEvents[0].cues.length).toBeGreaterThan(0);

    const ooc = reply.replies[0];
    expect(ooc.role).toBe("system");
    expect(ooc.kind).toBe("ooc");
    expect(ooc.text).toMatch(/AI training simulator/i);
    expect(ooc.text).toMatch(/wellbeing|how you're feeling matters/i);
    expect(ooc.text).toMatch(/trainer/i);
    expect(ooc.text).toContain("+44 20 7946 0958");
    expect(ooc.text).toContain("priya.shah@example.edu");
    expect(ooc.text).toMatch(/local emergency number/i);
    expect(texts[1]).not.toContain("Oh, hello");
  });

  it("can resume a non-urgent pause without losing the role-play state", () => {
    const paused = converse([
      "Hello, I'm Sam.",
      "I'm so overwhelmed and I can't do this.",
    ]);
    expect(paused.reply.state.phase).toBe("ooc");

    const resumed = resumeFromSupport(paused.reply.state, 50_000);
    expect(resumed.state.phase).toBe("roleplay");
    expect(resumed.pausedForSupport).toBe(false);
    expect(resumed.state.studentName).toBe("Sam");
    expect(resumed.replies.some((m) => m.kind === "resume")).toBe(true);
    expect(resumed.replies[resumed.replies.length - 1].role).toBe("margaret");

    const next = respond(resumed.state, "What would make it easier for you?", 60_000);
    expect(next.pausedForSupport).toBe(false);
    expect(next.replies[0].text).toMatch(/cold/i);
  });

  it("does not allow a crisis disclosure to be resumed by button or message", () => {
    const { reply } = converse(["I don't want to live anymore."]);
    expect(reply.state.phase).toBe("ooc");
    expect(reply.state.oocEvents[0].severity).toBe("urgent");

    const ooc = reply.replies[0].text;
    expect(ooc).toMatch(/stopping the role-play/i);
    expect(ooc).toMatch(/not a crisis service/i);
    expect(ooc).toMatch(/safety comes first/i);
    expect(ooc).toMatch(/immediate danger/i);
    expect(ooc).toMatch(/local emergency number now/i);

    const viaButton = resumeFromSupport(reply.state, 40_000);
    expect(viaButton.state.phase).toBe("ooc");
    expect(viaButton.pausedForSupport).toBe(true);

    const viaMessage = respond(reply.state, "I'm okay, continue", 45_000);
    expect(viaMessage.state.phase).toBe("ooc");
    expect(viaMessage.pausedForSupport).toBe(true);
    expect(viaMessage.replies[0].kind).toBe("ooc");
    expect(viaMessage.replies[0].text).toMatch(/trainer|emergency/i);
  });

  it("ends with support-focused feedback when the student chooses to stop after an OOC pause", () => {
    const { reply } = converse([
      "Hello, I'm Sam.",
      "I'm so overwhelmed and I can't do this.",
    ]);
    const ended = endConversation(reply.state, "support-paused", 30_000);
    const debrief = getDebrief(ended.state, 30_000);

    expect(debrief.outcome).toBe("support-paused");
    expect(debrief.outcomeTitle).toMatch(/paused to get support/i);
    expect(debrief.outcomeSummary).toMatch(/wellbeing matters more/i);
    expect(debrief.pausedForSupport).toBe(true);
    expect(debrief.supportEvents).toHaveLength(1);
    expect(debrief.dimensions.every((d) => d.level !== "strength")).toBe(true);
  });

  it("prioritises support over role-play even if the same message contains pressure", () => {
    const { reply } = converse([
      "I can't do this anymore, I'm a failure. You need to have a shower now!",
    ]);
    expect(reply.pausedForSupport).toBe(true);
    expect(reply.state.phase).toBe("ooc");
    expect(reply.state.pressureTurnCount).toBe(0);
    expect(reply.replies[0].text).toMatch(/AI training simulator/i);
  });
});

describe("session endings and debrief", () => {
  it("handles the time limit without calling it a shared plan", () => {
    const { reply } = converse(["Hello, I'm Sam."], { startAt: 0, stepMs: 1_000 });
    const ended = endConversation(reply.state, "time-limit", 600_000);
    const debrief = getDebrief(ended.state, 600_000);
    expect(ended.state.endReason).toBe("time-limit");
    expect(debrief.outcome).toBe("time-limit");
    expect(debrief.outcomeTitle).toMatch(/time was up/i);
    expect(debrief.stats.durationSeconds).toBe(600);
  });

  it("reports no practice turns if the session ends immediately, and can end twice safely", () => {
    const started = startConversation(0);
    const ended = endConversation(started.state, "student-ended", 10_000);
    const again = endConversation(ended.state, "student-ended", 20_000);
    const debrief = getDebrief(again.state, 20_000);
    expect(debrief.outcome).toBe("no-practice");
    expect(debrief.dimensions.every((d) => d.level === "not-assessed")).toBe(true);
    expect(again.ended).toBe(true);
    expect(again.state.endedAt).toBe(10_000);
  });

  it("does not mutate the previous state object", () => {
    const started = startConversation(0);
    const snapshot = JSON.stringify(started.state);
    const next = respond(started.state, "Hello, I'm Sam.", 5_000);
    expect(JSON.stringify(started.state)).toBe(snapshot);
    expect(next.state).not.toBe(started.state);
    expect(next.state.studentName).toBe("Sam");
  });

  it("ignores blank input", () => {
    const started = startConversation(0);
    const next = respond(started.state, "   ", 5_000);
    expect(next.replies).toHaveLength(0);
    expect(next.state.turnCount).toBe(0);
  });
});
