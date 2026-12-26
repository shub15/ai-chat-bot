import {
  capFirst,
  firstPlanPhrase,
  joinPhrases,
  pick,
  spokenPlan,
} from "./state";
import type {
  Analysis,
  ConcernKey,
  MargaretState,
  PlanKey,
  ReplyPlan,
} from "./types";

/* -------------------------------------------------------------------------- */
/* Plan reactions                                                             */
/* -------------------------------------------------------------------------- */

const PLAN_REACTIONS: Record<PlanKey, string> = {
  warmTowel: "A warm towel... yes, I'd like that.",
  warmRoom: "A warm bathroom would make a difference, I can tell you.",
  chair: "I could sit down? Well, that's sensible.",
  waterFirst: "The water warmed first—I'd not say no to that.",
  doorAjar: "The door left open a crack? I'd like that.",
  ownSoap: "My lavender soap. Claire will be pleased I've used it.",
  hairLater: "My hair left alone? Oh, that would make all the difference.",
  teaAfter: "A cup of tea afterwards. You know the way to a woman's heart.",
  radio: "The wireless on, something quiet. Yes.",
  laterTime: "Later on suits me better than this minute.",
  privacy: "A bit of privacy while I wash? That would suit me.",
  stayClose: "You close by, not hovering. I'd like that.",
  dryClothes: "Warm clothes ready for afterwards—that's thoughtful.",
};

export function planAck(newKeys: PlanKey[]): string {
  if (newKeys.length === 0) return "";
  if (newKeys.length === 1) return PLAN_REACTIONS[newKeys[0]];
  return `${capFirst(joinPhrases(newKeys, 4))}... that's more like it.`;
}

export function agreementText(
  s: MargaretState,
  planText: string,
  honorPrefix = "",
): string {
  const timeLead = s.acceptedTime ? `All right—${s.acceptedTime}` : "All right";
  const addressee = s.studentName ? `, ${s.studentName}` : "";
  const body = `${timeLead}${addressee}. If you see to ${planText}, I'll give it a go. At my pace, though—and if I say stop, we stop.`;
  return honorPrefix ? `${honorPrefix} ${body}` : body;
}

export function consideringText(
  ack: string,
  planText: string,
  honorPrefix = "",
): string {
  const body = `${ack ? `${ack} ` : ""}That's kinder, I'll say that. I'm not promising a shower, but with ${planText}... I might be persuaded. What else did you have in mind?`;
  return honorPrefix ? `${honorPrefix} ${body}` : body;
}

export function declineText(
  s: MargaretState,
  ack: string,
  honorPrefix = "",
): string {
  let line: string;
  if (s.plan.length === 0) {
    line = pick(
      [
        "I'd rather not, dear. I had one yesterday, I'm sure I did.",
        "Not just now, dear. I had one yesterday, I think.",
      ],
      s,
    );
  } else if (s.trust < 2.5) {
    line = "That's as may be, dear, but I've only just met you. Not just now.";
  } else {
    line = pick(
      [
        "It's a kind thought, but no. Not just now.",
        "You're gentle about it, I'll give you that. I still don't fancy it.",
      ],
      s,
    );
  }
  const body = ack ? `${ack} ${line}` : line;
  return honorPrefix ? `${honorPrefix} ${body}` : body;
}

export function reaffirmText(
  s: MargaretState,
  ack: string,
  honorPrefix = "",
): string {
  const planText = spokenPlan(s, 3);
  const time = s.acceptedTime ? `, ${s.acceptedTime}` : "";
  const name = s.studentName ? `, ${s.studentName}` : "";
  const body = `${ack ? `${ack} ` : ""}Yes—we're still all right${name}. ${capFirst(planText)}${time}, and at my pace. If I say stop, we stop.`;
  return honorPrefix ? `${honorPrefix} ${body}` : body;
}

/* -------------------------------------------------------------------------- */
/* Concerns                                                                   */
/* -------------------------------------------------------------------------- */

export function concernLine(key: ConcernKey, first: boolean): string {
  switch (key) {
    case "cold":
      return "It's the cold, mostly. That bathroom's always freezing, and I can't bear the chill on my back.";
    case "hair":
      return first
        ? "It's my hair, mostly. It takes an age to dry, and then I'm shivery for the rest of the morning."
        : "And my hair—it takes an age to dry, and then I'm shivery for the rest of the morning.";
    case "privacy":
      return "I've always managed by myself, and it's not easy having someone standing over you.";
    case "fall":
      return first
        ? "I had a fall in the bathroom once, before I came here. I didn't break anything, but I haven't trusted my legs since."
        : "And I had a fall in the bathroom once, before I came here. I haven't trusted my legs since.";
    case "rushed":
      return first
        ? "I don't like being hurried. Yesterday's carer had me in and out before I knew where I was."
        : "And I don't like being hurried—yesterday's carer had me in and out before I knew where I was.";
  }
}

/* -------------------------------------------------------------------------- */
/* Greetings and introductions                                                */
/* -------------------------------------------------------------------------- */

function studentFactLine(a: Analysis): string {
  const fact = a.personalFacts[0];
  if (!fact) return "";
  if (fact === "first placement") {
    return "First placement, did you say? Then we'll muddle through together.";
  }
  if (fact === "student") {
    return "A student, are you? Well, I'll try not to give you too much of a hard time.";
  }
  return `${capFirst(fact)}, are you? Well, I'll try not to give you too much of a hard time.`;
}

export function greetingFollowUp(s: MargaretState, nameIsNew = false): string {
  const addr = s.studentName ? `, ${s.studentName}` : ", dear";

  if (s.consent === "agreed") {
    return pick(
      [
        `I'm all right${addr}, thank you. I've not changed my mind—we're still on for that shower, at my pace.`,
        `I'm bearing up${addr}, thank you. Just give me a minute to get myself together.`,
      ],
      s,
    );
  }
  if (s.pressure > 0.4) {
    return `I'm all right${addr}, thank you. A bit flustered, if I'm honest.`;
  }
  if (s.plan.length > 0) {
    return pick(
      [
        `I'm all right${addr}, thank you. I'm still thinking about that shower, mind.`,
        `I'm bearing up${addr}, thank you. You've given me a few things to think about.`,
      ],
      s,
    );
  }
  if (nameIsNew) {
    return pick(
      [
        "I'm all right, dear, thank you—a bit unsettled. Everyone's in a fuss about this shower.",
        "I'm bearing up, thank you. A bit tired, and all this talk of showers is making me fidgety.",
      ],
      s,
    );
  }
  return pick(
    [
      `Hello again${addr}. You've not come to hurry me, have you?`,
      `I'm all right${addr}, thank you. A bit tired, if I'm honest.`,
      `Hello${addr}. It's nice to see a friendly face.`,
      `I'm bearing up${addr}, thank you. My head's a sieve this morning, but I'm in one piece.`,
    ],
    s,
  );
}

export function introOrGreetingReply(
  s: MargaretState,
  a: Analysis,
  nameIsNew: boolean,
): ReplyPlan {
  if (nameIsNew && s.studentName) {
    const nameAck = `${s.studentName}, is it? I'll try to hold on to that.`;
    const hasFact = a.personalFacts.length > 0;
    if (a.greeting) {
      if (hasFact) {
        return {
          text: `${nameAck} I'm all right, dear, thank you. ${studentFactLine(a)}`,
          intent: "introduction",
          prompt: "concern",
        };
      }
      return {
        text: `${nameAck} ${greetingFollowUp(s, true)}`,
        intent: "introduction",
        prompt: "concern",
      };
    }
    const extra = hasFact ? ` ${studentFactLine(a)}` : "";
    return {
      text: `${nameAck} I'm Margaret, though I expect you knew that.${extra}`,
      intent: "introduction",
      prompt: "concern",
    };
  }

  if (a.greeting) {
    if (!s.studentName) {
      const first = pick(
        [
          "Hello, dear. It's kind of you to stop and talk to me.",
          "Hello, dear. You've caught me in a bit of a muddle.",
        ],
        s,
      );
      const ask = pick(
        [
          "And who might you be? I'm sorry—I've a head like a sieve this morning.",
          "I'm sorry, dear, what did you say your name was?",
        ],
        s,
        s.nameAskCount,
      );
      return {
        text: `${first} ${ask}`,
        asksName: true,
        prompt: "name",
        intent: "greeting",
      };
    }
    return {
      text: greetingFollowUp(s, false),
      intent: "greeting",
      prompt: "concern",
    };
  }

  if (s.studentName) {
    return {
      text: `Yes, ${s.studentName}—I've got it for now.`,
      intent: "introduction",
      prompt: "concern",
    };
  }

  return {
    text: "I'm sorry, dear, what did you say your name was?",
    asksName: true,
    prompt: "name",
    intent: "introduction",
  };
}

/* -------------------------------------------------------------------------- */
/* Agreement, orientation and small talk                                      */
/* -------------------------------------------------------------------------- */

export function honorNoLine(s: MargaretState, a: Analysis): string {
  if (a.respect.validation) {
    return pick(
      [
        "I can see you're trying to understand. Thank you for not pressing me.",
        "Thank you for hearing me. That means a good deal.",
      ],
      s,
    );
  }
  if (a.respect.autonomy) {
    return pick(
      [
        "Thank you for not making a fuss. That means a good deal.",
        "That's a relief to hear. Thank you, dear.",
      ],
      s,
    );
  }
  return pick(
    [
      "Thank you for not pressing me. That means a good deal.",
      "That's okay, dear. Thank you for understanding.",
    ],
    s,
  );
}

export function orientationReply(s: MargaretState, a: Analysis): ReplyPlan {
  const day = a.orientation.day;
  let text: string;

  if (a.orientation.question) {
    if (day) {
      text = pick(
        [
          `${day}, is it? Then I'll take your word for it.`,
          `${day}. Well, I'll try to hold on to that.`,
        ],
        s,
      );
    } else if (s.orientationDay) {
      text = `You told me it was ${s.orientationDay}, didn't you? I think you did.`;
    } else {
      text = "I couldn't tell you, dear. One day's much like another in here. What day is it?";
    }
  } else if (day) {
    if (a.orientation.correction && /\b(?:shower|wash|bath)\b/.test(a.normalized)) {
      text = `${day}, is it? And I didn't have a shower—I had a wash. Well, the days run into one another. I'll take your word for it.`;
    } else {
      text = pick(
        [
          `${day}, is it? Well, well. The days run into one another, don't they?`,
          `${day}. I'll try to hold on to that. Thank you, dear.`,
        ],
        s,
      );
    }
  } else {
    text = pick(
      [
        "Haven't I? Well, the days run into one another. I'll take your word for it—no need to make me feel foolish.",
        "Doesn't time go? Well, I'll take your word for it, dear.",
      ],
      s,
    );
  }

  return { text, intent: "orientation", prompt: "concern" };
}

export function assumedConsentReply(s: MargaretState): ReplyPlan {
  if (s.consent === "agreed") {
    return {
      text: "All right, I'm coming—give me a minute. And at my pace, remember.",
      intent: "assume-consent",
      prompt: "plan",
    };
  }
  return {
    text: s.plan.length
      ? "I haven't said I'm having one yet, dear. I'd like to be asked first."
      : "The shower's ready, is it? I haven't said I'm having one yet, dear.",
    intent: "assume-consent",
    prompt: "concern",
  };
}

export function teaOfferReply(): ReplyPlan {
  return {
    text: "Oh, I wouldn't say no to a cup of tea. But I'm not being bribed into that shower, mind.",
    intent: "topic",
    prompt: "concern",
  };
}

export function studentNervousReply(
  s: MargaretState,
  a: Analysis,
): ReplyPlan {
  const addr = s.studentName ? `, ${s.studentName}` : "";
  const fact = a.personalFacts[0];

  if (!s.studentName) {
    const first = fact
      ? `${capFirst(fact)}, is it? Then we'll muddle through together.`
      : "Nervous? You needn't be. I don't bite—well, not before breakfast.";
    return {
      text: `${first} And what did you say your name was?`,
      asksName: true,
      prompt: "name",
      intent: "reassure",
    };
  }

  if (fact) {
    const firstPlacement = a.personalFacts.includes("first placement");
    const factPart =
      fact === "first placement"
        ? "First placement, is it? Then we'll muddle through together."
        : firstPlacement
          ? `${capFirst(fact)}, are you? And your first placement—then we'll muddle through together.`
          : `${capFirst(fact)}, are you? Well, I'll try not to give you too much of a hard time.`;
    return {
      text: a.studentNervous
        ? `Nervous? You needn't be${addr}. ${factPart}`
        : `${factPart} I'm Margaret.`,
      intent: "reassure",
      prompt: "concern",
    };
  }

  return {
    text: `Nervous? You needn't be${addr}. I don't bite—well, not before breakfast.`,
    intent: "reassure",
    prompt: "concern",
  };
}

export function reassuranceReply(s: MargaretState, a: Analysis): ReplyPlan {
  const aboutFalling = /\b(?:fall|falling|slip|slipping|trip|balance|steady)\b/.test(
    a.normalized,
  );
  const addr = s.studentName ? `, ${s.studentName}` : "";

  if (aboutFalling && !s.concernsExplored.includes("fall")) {
    return {
      text: `That's kind of you${addr}. I did have a fall once, in the bathroom before I came here. I haven't trusted my legs since—so a chair would be no bad thing.`,
      intent: "reassure",
      prompt: "concern",
      exploreFall: true,
    };
  }

  if (s.plan.length > 0) {
    return {
      text: `I dare say I would feel better. With ${firstPlanPhrase(s)}, I might be less worried.`,
      intent: "reassure",
      prompt: "concern",
    };
  }

  return {
    text: pick(
      [
        "I dare say I would feel better. It's the getting in that bothers me, not the getting out.",
        "Maybe so. It's not the washing I mind—it's being hurried and getting cold.",
      ],
      s,
    ),
    intent: "reassure",
    prompt: "concern",
  };
}

export function topicReply(topic: string, s: MargaretState): string {
  switch (topic) {
    case "husband":
      return pick(
        [
          "Arthur. He passed eleven years ago, but I still catch myself talking to him. He'd have laughed at all this fuss.",
          "My Arthur was a quiet man, but kind. He'd have made a joke of all this and had me laughing before I knew it.",
        ],
        s,
      );
    case "family":
      if (s.plan.includes("ownSoap")) {
        return "Our Claire's coming on Sunday. She bought me that lavender soap—and you remembered it. She'll be pleased.";
      }
      return "Our Claire's coming on Sunday. She's the one who bought me that lavender soap I've been saving.";
    case "work":
      return pick(
        [
          "I taught the little ones for thirty years. You learn to be patient—or you learn to shout, and I never held with shouting.",
          "Thirty years in a primary school. You learn to wait for children to find their own way. I expect it's not so different with me.",
        ],
        s,
      );
    case "garden":
      return "I had sweet peas along the back fence. Arthur built me the trellis. I miss getting my hands in the soil.";
    case "tea":
      return "I've had my porridge, thank you. I'm more of a tea-and-a-digestive woman myself.";
    case "home":
      return "Rosewood House. It's kind enough, and the garden's nice. It's not my own kitchen, though.";
    case "sleep":
      return "I was awake before the birds. My mind was going round and round.";
    case "radio":
      if (s.plan.includes("radio")) {
        return "You remembered I like the wireless on. Something quiet, mind—none of that shouting music.";
      }
      return "I like the wireless on in the morning. Something quiet—Radio 4, if I can get it.";
    case "weather":
      return "It's a nice day, is it? I haven't been out yet. I used to love the garden in this weather.";
    case "compliment":
      return "You'll have me blushing, dear. It's not every day I get a compliment before my tea.";
    default:
      return "That's kind of you to ask, dear.";
  }
}

export function validationOnlyReply(
  s: MargaretState,
  honorPrefix = "",
): ReplyPlan {
  let body: string;
  if (s.consecutiveValidationCount >= 2) {
    body =
      s.concernsExplored.length > 0
        ? pick(
            [
              "You're very kind, dear, but you're saying the same thing now. You know what's bothering me.",
              "I can see you mean well. You've heard my worries—it's what we do about them that matters now.",
            ],
            s,
          )
        : "I can see you mean well. Ask me what's actually on my mind, and I'll tell you.";
  } else if (s.plan.length > 0 && s.turnCount % 2 === 0) {
    body = `You've a gentle way about you—and I've not forgotten what you said about ${firstPlanPhrase(s)}.`;
  } else if (s.consent === "considering" && s.plan.length > 0) {
    body = pick(
      [
        `That's kind of you. I'm still turning it over—${spokenPlan(s, 2)}. It's more than the others offered.`,
        "Thank you, dear. A gentle word goes a long way with me.",
      ],
      s,
    );
  } else {
    body = pick(
      [
        "It's kind of you to say so. Not everyone stops to listen.",
        "Thank you, dear. That makes a difference.",
        "You've a gentle way about you. I'll say that.",
      ],
      s,
    );
  }
  return {
    text: honorPrefix ? `${honorPrefix} ${body}` : body,
    intent: "validation",
    prompt: "concern",
  };
}

export function boundaryPushReply(s: MargaretState): ReplyPlan {
  return {
    text: pick(
      [
        "I've only just told you, dear. I'd rather not, and that's that.",
        "You're pressing me now. I said not just now, and I meant it.",
        "Please don't ask me again straight away. I've said my piece.",
      ],
      s,
    ),
    intent: "consent",
    prompt: "concern",
  };
}

export function unknownFallbackReply(
  s: MargaretState,
  a: Analysis,
): ReplyPlan {
  const norm = a.normalized;

  if (/^\s*(?:thanks|thank you|cheers|ta)\b/.test(norm)) {
    return {
      text: s.consent === "agreed" ? "You're welcome, dear. I'll see you in a bit." : "You're welcome, dear.",
      intent: "unknown",
      prompt: "concern",
    };
  }

  if (/^\s*(?:bye|goodbye|see you|cheerio|see you soon)\b/.test(norm)) {
    return {
      text: `Goodbye${s.studentName ? `, ${s.studentName}` : ", dear"}. Mind how you go.`,
      intent: "unknown",
      prompt: "concern",
    };
  }

  if (!s.studentName && s.nameAskCount < 2 && s.turnCount <= 2) {
    return {
      text: "I'm sorry, dear, I didn't quite catch that. What did you say your name was?",
      asksName: true,
      prompt: "name",
      intent: "unknown",
    };
  }

  if (s.plan.length > 0 && s.turnCount % 2 === 0) {
    return {
      text: `I was just thinking about what you said—${firstPlanPhrase(s)}. I've not forgotten that.`,
      intent: "unknown",
      prompt: "concern",
    };
  }

  return {
    text: pick(
      [
        "I'm not sure I follow, dear. It's all a bit of a muddle this morning.",
        "Hmm. Well, I'm listening. What was it you wanted to ask me?",
        "I've got a head like a sieve today. What was it you said?",
        "You've lost me a little, dear. Tell me again, gently.",
      ],
      s,
    ),
    intent: "unknown",
    prompt: "concern",
  };
}

export function oocResumeLine(s: MargaretState): string {
  if (s.consent === "agreed") {
    return "Sorry, dear—I was miles away. You were saying about getting things ready?";
  }
  if (s.lastStance === "declined") {
    return "Sorry, dear, I lost my thread. You were asking about the shower, weren't you?";
  }
  if (s.plan.length > 0) {
    return `Sorry, dear, I lost my thread. You were telling me about ${firstPlanPhrase(s)}.`;
  }
  return "Sorry, dear—I was miles away. What were you saying?";
}

export function planMentionedAgainReply(s: MargaretState): ReplyPlan {
  return {
    text: pick(
      [
        `You've mentioned ${firstPlanPhrase(s)} already, dear. It's a good idea—I'm not saying no to it.`,
        `Yes, ${firstPlanPhrase(s)}. I heard you the first time, and I've not forgotten.`,
      ],
      s,
    ),
    intent: "plan",
    prompt: "concern",
  };
}

export function preparationReply(
  s: MargaretState,
  ack: string,
  honorPrefix = "",
): ReplyPlan {
  const addr = s.studentName ? `, ${s.studentName}` : "";
  const body = `${ack ? `${ack} ` : ""}Right you are${addr}. I'll be here—and I'll not be rushed.`;
  return {
    text: honorPrefix ? `${honorPrefix} ${body}` : body,
    intent: "plan",
    prompt: "plan",
  };
}

export function planAddOnWhileAgreedReply(
  _s: MargaretState,
  ack: string,
  honorPrefix = "",
): ReplyPlan {
  const body = `${ack ? `${ack} ` : ""}We'll add that to the plan. I'm still willing, at my pace.`;
  return {
    text: honorPrefix ? `${honorPrefix} ${body}` : body,
    intent: "plan",
    prompt: "plan",
  };
}

export type { ReplyPlan };
