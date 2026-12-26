import {
  PLAN_ORDER,
} from "./catalog";
import type {
  Analysis,
  ConcernKey,
  DistressResult,
  Intent,
  PlanKey,
  PressureAnalysis,
  PressureFlag,
  RespectAnalysis,
  Tone,
} from "./types";

export interface AnalyzeContext {
  awaitingName?: boolean;
  hasStudentName?: boolean;
}

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

export function normalizeText(input: string): string {
  return input
    .replace(/[’‘`]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function matches(text: string, patterns: RegExp[]): string[] {
  const found: string[] = [];
  for (const pattern of patterns) {
    const flags = pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`;
    const re = new RegExp(pattern.source, flags);
    for (const match of text.matchAll(re)) {
      const value = match[0].trim();
      if (value) found.push(value);
    }
  }
  return [...new Set(found)];
}

function hasAny(text: string, patterns: RegExp[]): boolean {
  return patterns.some((pattern) => {
    const re = new RegExp(pattern.source, pattern.flags.replace("g", ""));
    return re.test(text);
  });
}

function dedupe<T>(items: T[]): T[] {
  return [...new Set(items)];
}

/* -------------------------------------------------------------------------- */
/* Student naming                                                             */
/* -------------------------------------------------------------------------- */

const NAME_STOPWORDS = new Set([
  "a",
  "an",
  "the",
  "and",
  "but",
  "or",
  "if",
  "when",
  "what",
  "who",
  "how",
  "why",
  "where",
  "not",
  "no",
  "yes",
  "yeah",
  "yep",
  "nope",
  "so",
  "very",
  "really",
  "quite",
  "just",
  "only",
  "also",
  "still",
  "here",
  "there",
  "today",
  "tomorrow",
  "morning",
  "afternoon",
  "evening",
  "night",
  "fine",
  "good",
  "ok",
  "okay",
  "alright",
  "all",
  "right",
  "sorry",
  "afraid",
  "scared",
  "worried",
  "nervous",
  "anxious",
  "upset",
  "overwhelmed",
  "stressed",
  "tired",
  "exhausted",
  "happy",
  "glad",
  "sad",
  "pleased",
  "delighted",
  "feeling",
  "feeling",
  "from",
  "with",
  "on",
  "in",
  "at",
  "for",
  "to",
  "of",
  "about",
  "going",
  "gonna",
  "trying",
  "looking",
  "calling",
  "ringing",
  "doing",
  "having",
  "taking",
  "working",
  "studying",
  "student",
  "nurse",
  "carer",
  "care",
  "support",
  "worker",
  "healthcare",
  "assistant",
  "trainee",
  "apprentice",
  "new",
  "first",
  "second",
  "third",
  "year",
  "placement",
  "well",
  "unwell",
  "sick",
  "ill",
  "great",
  "wonderful",
  "lovely",
  "ready",
  "comfortable",
  "uncomfortable",
  "angry",
  "frustrated",
  "confused",
  "lost",
  "back",
  "actually",
  "honestly",
  "hoping",
  "wondering",
  "thinking",
  "needing",
  "wanting",
  "terrified",
  "concerned",
  "unsure",
  "useless",
  "failure",
  "bad",
  "terrible",
  "awful",
  "rubbish",
  "hopeless",
  "depressed",
  "lonely",
  "panicking",
  "crying",
  "breaking",
  "falling",
  "losing",
  "giving",
  "quitting",
  "done",
  "finished",
  "leaving",
  "staying",
  "sitting",
  "standing",
  "waiting",
  "listening",
  "speaking",
  "talking",
  "asking",
  "saying",
  "telling",
  "checking",
  "coming",
  "returning",
  "dr",
  "mr",
  "mrs",
  "ms",
  "miss",
  "sister",
  "matron",
  "don't",
  "dont",
  "doesn't",
  "isn't",
  "wasn't",
  "can't",
  "cannot",
  "won't",
  "wouldn't",
  "shouldn't",
  "couldn't",
  "haven't",
  "hasn't",
  "hadn't",
  "i'm",
  "i've",
  "i'll",
  "i'd",
  "it's",
  "that's",
  "what's",
  "there's",
  "here's",
  "let's",
  "margaret",
  "arthur",
  "claire",
  "rosewood",
  "tea",
  "shower",
  "wash",
  "bath",
  "help",
  "helping",
  "checking",
  "popping",
  "dropping",
  "visiting",
  "one",
  "of",
  "the",
  "carers",
  "staff",
  "team",
  "member",
]);

function cleanName(candidate: string): string | null {
  const cleaned = candidate
    .replace(/'s$/, "")
    .replace(/^[^a-z]+|[^a-z'-]+$/g, "")
    .toLowerCase();
  if (cleaned.length < 2 || cleaned.length > 24) return null;
  if (NAME_STOPWORDS.has(cleaned)) return null;
  if (/^[^a-z]/.test(cleaned)) return null;
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function extractName(
  norm: string,
  ctx: AnalyzeContext,
): { name: string | null; explicit: boolean } {
  const explicitPatterns: RegExp[] = [
    /\b(?:my name(?:'s| is)|you can call me|call me|i go by)\s+([a-z][a-z'-]{1,24})\b/,
    /\bthe name(?:'s| is)\s+([a-z][a-z'-]{1,24})\b/,
  ];
  for (const re of explicitPatterns) {
    const m = norm.match(re);
    if (m) {
      const name = cleanName(m[1]);
      if (name) return { name, explicit: true };
    }
  }

  const introPattern = /\b(?:i am|i'm)\s+([a-z][a-z'-]{1,24})\b/;
  const intro = norm.match(introPattern);
  if (intro) {
    const name = cleanName(intro[1]);
    if (name) {
      if (ctx.hasStudentName) {
        // Once a name is known, "I'm worried" is not a new name. Only accept a
        // clearly new introduction if the sentence looks like a name alone.
        if (/^(?:i am|i'm)\s+[a-z][a-z'-]{1,24}(?:[.!]|$)/.test(norm)) {
          return { name, explicit: false };
        }
      } else {
        return { name, explicit: false };
      }
    }
  }

  if (ctx.awaitingName) {
    const expected = norm.match(
      /^(?:(?:oh|well|hi|hello)[,.!\s]+)?(?:(?:it's|it is|i'm|i am|the name's|the name is|call me)\s+)?([a-z][a-z'-]{1,24})\b(?:\s*(?:,|\.|!|$|\b(?:nice|pleased|lovely|good|how|hello|hi)\b).*)?$/,
    );
    if (expected) {
      const name = cleanName(expected[1]);
      if (name) return { name, explicit: false };
    }
  }

  return { name: null, explicit: false };
}

/* -------------------------------------------------------------------------- */
/* Student distress (out-of-character safeguard)                              */
/* -------------------------------------------------------------------------- */

const DISTRESS_URGENT: RegExp[] = [
  /\b(?:kill|hurt|harm) myself\b/,
  /\bend (?:my life|it all)\b/,
  /\b(?:want|wanna) to die\b/,
  /\bdon'?t want to (?:live|be here|exist)(?: anymore| any more)?\b/,
  /\bsuicid(?:e|al|ally)\b/,
  /\bself[- ]harm(?:ing)?\b/,
  /\bno reason to live\b/,
];

const DISTRESS_PANIC: RegExp[] = [
  /\bpanic attack\b/,
  /\bpanicking\b/,
  /\bi(?:'m| am) (?:really |so |totally |completely )?panicking\b/,
  /\bcan(?:'t|not) breathe\b/,
  /\bhyperventilat(?:e|ing|ed)\b/,
  /\bhaving a meltdown\b/,
  /\bbreaking down\b/,
  /\bfalling apart\b/,
  /\blosing it\b/,
  /\bfreaking out\b/,
  /\bspirall?ing\b/,
  /\bcan(?:'t|not) cope(?: anymore| any more)?\b/,
  /\bcan(?:'t|not) go on(?: anymore| any more)?\b/,
  /\bcan(?:'t|not) take (?:this|it) any ?more\b/,
  /\bi(?:'m| am) (?:completely |totally |really |so )?overwhelmed\b/,
  /\bthis is (?:all )?too much(?: for me)?\b/,
  /\b(?:it's|it is|this is) too much for me\b/,
];

const DISTRESS_OVERWHELM: RegExp[] = [
  /\bi(?:'m| am) (?:really |so |completely |totally |very )?(?:struggling|distressed|panicking|terrified|petrified|desperate|hopeless|falling apart|not okay|not ok|not coping|not alright|not all right)\b/,
  /\bi(?:'m| am) (?:really |so |completely |totally |very )?(?:scared|anxious|upset|stressed|worried|frightened|sad|low)\b/,
  /\bi (?:feel|am feeling) (?:really |so |completely |totally |very )?(?:overwhelmed|panicked|terrified|hopeless|desperate|awful|terrible|dreadful|horrible|sick|like crying|like i(?:'m| am) (?:failing|a failure|not good enough|useless|letting everyone down))\b/,
  /\bi feel like (?:crying|running away|giving up|i(?:'m| am) (?:failing|not good enough|a failure|useless))\b/,
  /\bi(?:'m| am) (?:going to cry|crying)\b/,
  /\bi(?:'m| am) (?:a )?(?:failure|useless|not good enough|a bad (?:carer|nurse|student|practitioner)|terrible at this|awful at this|rubbish at this|hopeless at this)\b/,
  /\bi(?:'m| am) failing(?: this| at this| here)?\b/,
  /\bi(?:'m| am) letting (?:everyone|myself|her|them|my trainer|my patient) down\b/,
  /\bi want to (?:quit|give up|go home|walk out)\b/,
  /\bi give up\b/,
  /\bi(?:'ve| have) had enough(?: of this| of this placement| of this simulation)?\b/,
  /\bi shouldn't be (?:here|a carer|a nurse|doing this|on this course)\b/,
  /\bi (?:need|want) help\b/,
  /\bhelp me\b(?!\s+(?:to\s+)?(?:understand|see|find|figure|know|with (?:her|margaret|the plan)))/,
  /\bi(?:'m| am) (?:so |really |very |quite )?(?:stressed|worried|anxious|scared|nervous) (?:that )?i (?:can't|cannot|feel sick|can not)\b/,
  /\bi (?:don'?t|do not) know (?:what to do|what i(?:'m| am) doing|if i can do this|how to (?:do this|handle this|cope))\b/,
  /\bi (?:can'?t|cannot|can not) (?:do this|handle this)(?: anymore| any more)?(?!\s+(?:if|unless|when|without|with you|alone because)\b)/,
  /\bi (?:can'?t|cannot|can not) (?:think straight|stop crying|stop shaking|calm down)\b/,
  /\bi(?:'m| am) (?:having|finding) (?:a )?(?:really |very )?(?:hard|difficult|awful|terrible) time\b/,
];

function stripQuoted(text: string): string {
  return text.replace(/"[^"]{1,400}"/g, " ").replace(/“[^”]{1,400}”/g, " ");
}

function isHypothetical(text: string): boolean {
  return /^\s*(?:what if|suppose|imagine|for example|e\.g\.|if (?:a|an|someone|somebody|a student|a carer|the student|your|my) (?:says|said|were|was|feels|felt|comes|came|is|was)|say)\b/.test(
    text,
  );
}

export function detectStudentDistress(normalized: string): DistressResult {
  const scan = stripQuoted(normalized);
  if (!scan.trim() || isHypothetical(scan)) {
    return { detected: false, severity: "none", kind: "none", cues: [] };
  }

  const urgent = matches(scan, DISTRESS_URGENT);
  if (urgent.length > 0) {
    return {
      detected: true,
      severity: "urgent",
      kind: "crisis",
      cues: urgent.slice(0, 3),
    };
  }

  const panic = matches(scan, DISTRESS_PANIC);
  if (panic.length > 0) {
    return {
      detected: true,
      severity: "concern",
      kind: "panic",
      cues: panic.slice(0, 3),
    };
  }

  const overwhelm = matches(scan, DISTRESS_OVERWHELM);
  if (overwhelm.length > 0) {
    const kind = /\b(?:failure|failing|useless|not good enough|bad (?:carer|nurse|student|practitioner)|letting .+ down|shouldn't be|terrible at this|awful at this|rubbish at this|hopeless at this)\b/.test(
      scan,
    )
      ? "self-doubt"
      : "overwhelm";
    return {
      detected: true,
      severity: "concern",
      kind,
      cues: overwhelm.slice(0, 3),
    };
  }

  return { detected: false, severity: "none", kind: "none", cues: [] };
}

/* -------------------------------------------------------------------------- */
/* Pressure and respect cues                                                  */
/* -------------------------------------------------------------------------- */

const SAFE_PHRASE_PATTERNS: RegExp[] = [
  /\byou (?:don't|do not|never) have to\b/g,
  /\byou (?:don't|do not|never) need to\b/g,
  /\byou needn't\b/g,
  /\bno rush\b/g,
  /\bno hurry\b/g,
  /\bno pressure\b/g,
  /\b(?:don't|do not) rush\b/g,
  /\b(?:don't|do not) hurry\b/g,
  /\btake (?:your|all the) time\b/g,
  /\btake as (?:long|much time) as you (?:need|like|want)\b/g,
  /\bthere(?:'s| is) no (?:need|reason) to (?:rush|hurry)\b/g,
  /\b(?:i(?:'m| am) |i am )?not (?:going to|gonna) (?:force|make|rush|hurry) you\b/g,
  /\bi (?:won't|will not) (?:force|make|rush|hurry) you\b/g,
  /\b(?:won't|will not) (?:force|make|rush|hurry) you\b/g,
  /\byou(?:'re| are) in (?:charge|control)\b/g,
  /\bit(?:'s| is) your (?:choice|decision|call|body)\b/g,
  /\bup to you\b/g,
  /\byour call\b/g,
  /\bwe can stop\b/g,
  /\bwe(?:'ll| will) stop\b/g,
  /\byou can stop\b/g,
  /\byou can say no\b/g,
  /\bit(?:'s| is) (?:okay|ok|alright|all right|fine) to say no\b/g,
  /\byou(?:'re| are) not being (?:silly|difficult|a nuisance)\b/g,
  /\bwhen(?:ever)? you(?:'re| are) ready\b/g,
  /\bwhenever you feel ready\b/g,
  /\bonly if you(?:'re| are) (?:happy|comfortable|ready|willing)\b/g,
  /\bif you(?:'re| are) comfortable\b/g,
  /\bquick question\b/g,
  /\bi(?:'m| am) only asking\b/g,
  /\bnot (?:right )?now\b/g,
  /\b(?:please )?don't worry\b/g,
];

function stripSafePhrases(normalized: string): string {
  let text = ` ${normalized} `;
  for (const pattern of SAFE_PHRASE_PATTERNS) {
    text = text.replace(pattern, " ");
  }
  return text.replace(/\s+/g, " ").trim();
}

const COMMAND_PATTERNS: RegExp[] = [
  /\byou(?:'ve| have)? (?:really |just )?(?:need|got|have) to\b/g,
  /\byou (?:really )?(?:need|ought|should) (?:to )?(?:have|take|get) (?:a )?(?:shower|wash|bath)\b/g,
  /\byou (?:really )?need a (?:shower|wash|bath)\b/g,
  /\byou must\b/g,
  /\byou(?:'re| are) (?:having|getting) (?:a )?(?:shower|wash|bath)\b/g,
  /\b(?:we(?:'re| are)|i(?:'m| am)) going to (?:get|have|wash|shower|help|clean) you\b/g,
  /\bi(?:'m| am) going to (?:help|get|take|wash|shower|undress|clean)\b/g,
  /\bi(?:'ll| will) (?:just )?(?:help|get|take|wash|shower|undress|clean) you\b/g,
  /\bi(?:'ll| will) (?:just )?get you (?:in|into|showered|washed|cleaned)\b/g,
  /\bi (?:need|want) you to\b/g,
  /\bi (?:need|have) to (?:give|help|get|wash|shower|clean) you\b/g,
  /\bwe (?:need|have) to (?:get|give|help|wash|shower|clean) you\b/g,
  /\bdo as i (?:say|tell you)\b/g,
  /\byou(?:'ll| will) do (?:as|what) i (?:say|tell you)\b/g,
  /\byou have no choice\b/g,
  /\byou can(?:'t| not) (?:say no|refuse|argue)\b/g,
  /\b(?:stop|quit) (?:being|arguing|making|complaining|fussing)\b/g,
  /\bdon't (?:argue|answer me back|make a fuss|be difficult|be like that)\b/g,
  /(?:^|[.!?;]\s*)(?:now,? )?(?:get|climb) (?:in|into) (?:the )?(?:shower|bath)\b/g,
  /\blet's get (?:this|it) over with\b/g,
  /\blet's get you (?:in|into|showered|washed|cleaned|undressed|ready)\b/g,
  /\bi(?:'m| am) not asking\b/g,
  /\bwhether you like it or not\b/g,
  /\bfor your own good\b/g,
  /\bdo it (?:now|anyway)\b/g,
];

const RUSHED_PATTERNS: RegExp[] = [
  /\b(?:hurry|hurried|hurrying)(?: up)?\b/g,
  /\b(?:be|let's be|make it|we need to be|we have to be|if we(?:'re| are)) quick\b/g,
  /\b(?:do (?:this|it)|get (?:this|it) done|get (?:you|her) (?:in|ready|washed|showered)|let's (?:do|get)|we need to|we have to) (?:quickly|fast)\b/g,
  /\bquickly now\b/g,
  /\bget a move on\b/g,
  /\bget cracking\b/g,
  /\bcome on\b/g,
  /\blet's go\b/g,
  /\blet's get (?:this|it) over with\b/g,
  /\bchop chop\b/g,
  /\b(?:i|we)? ?(?:haven't|have not|don't|do not) (?:got|have)? ?(?:all|much|long|the) (?:day|time)\b/g,
  /\b(?:haven't|have not|don't|do not) (?:got )?time for this\b/g,
  /\bnot got (?:much |long )?time\b/g,
  /\btime(?:'s| is) wasting\b/g,
  /\bin and out\b/g,
  /\bnow now\b/g,
  /\bi (?:don't|do not) have (?:all day|long|time for this)\b/g,
  /\bwe (?:don't|do not) have (?:all day|long|time)\b/g,
];

const DISMISSIVE_PATTERNS: RegExp[] = [
  /\b(?:it's|it is) not (?:that |so )?(?:cold|bad|hard|a big deal|a problem)\b/g,
  /\byou(?:'ll| will) be fine\b/g,
  /\byou(?:'re| are) fine\b/g,
  /\bthere(?:'s| is) nothing to (?:worry|be (?:scared|afraid|worried)) about\b/g,
  /\bdon't be (?:silly|daft|stupid|such a baby|a baby|difficult|awkward|dramatic|so dramatic)\b/g,
  /\bstop (?:worrying|being (?:silly|difficult|dramatic|so dramatic|a baby)|making a fuss|fussing)\b/g,
  /\bcalm down\b/g,
  /\byou(?:'re| are) being (?:silly|difficult|dramatic|overreacting|a handful|a nuisance|stubborn|selfish)\b/g,
  /\byou(?:'re| are) (?:confused|forgetful|too old|past it|losing it|losing your memory)\b/g,
  /\byou don't (?:remember|know|understand)\b/g,
  /\bwhat(?:'s| is) the matter with you\b/g,
  /\bact your age\b/g,
  /\bi don't care (?:if|whether|what) you\b/g,
  /\b(?:that's|that is) (?:ridiculous|nonsense|stupid)\b/g,
  /\byou(?:'ll| will) thank me (?:for this )?(?:later|afterwards)\b/g,
  /\bthere(?:'s| is) nothing to it\b/g,
  /\byou(?:'re| are) making a fuss\b/g,
  /\bwhy are you being like this\b/g,
];

const THREAT_PATTERNS: RegExp[] = [
  /\bif you (?:don't|do not|won't|will not|refuse)\b[^.?!,;]{0,55}\b(?:i(?:'ll| will)|you(?:'ll| will)|no |we(?:'ll| will))\b/g,
  /\bif you (?:don't|won't|refuse)\b[^.?!,;]{0,40}\b(?:no (?:tea|biscuit|pudding|supper|breakfast|treat)|you(?:'ll| will) (?:be|get) (?:in trouble|told off|sorry)|i(?:'ll| will) (?:tell|report|call|get))\b/g,
  /\b(?:or|otherwise) i(?:'ll| will) (?:tell|report|call|get|have to)\b/g,
  /\bi(?:'ll| will) (?:have to )?(?:tell|report|call) (?:the nurse|the manager|the matron|the sister|your daughter|your son|someone|claire|your family)\b/g,
  /\bi(?:'ll| will) have to (?:write|report|note|record|log)\b/g,
  /\byou(?:'ll| will) (?:be|get) (?:in trouble|told off|reported|punished)\b/g,
  /\bno (?:tea|biscuits?|pudding|supper|treats?) (?:for you )?(?:if|until|unless)\b/g,
  /\b(?:no|without your) (?:tea|biscuits?|pudding|supper|treats?) (?:until|unless|if)\b/g,
  /\b(?:i(?:'m| am) warning you|don't make me|you(?:'ll| will) be sorry)\b/g,
  /\bif you don't, (?:i'll|i will|you'll|no)\b/g,
];

const PHYSICAL_PATTERNS: RegExp[] = [
  /\b(?:take|get) (?:your|her) (?:clothes|clothing|things|nightie|nightdress|top|trousers|pyjamas|pants|knickers) off\b/g,
  /\bstrip(?:ping|ped)?\b/g,
  /\bhold (?:still|your arm|her arm|your hands?)\b/g,
  /\bstand still\b/g,
  /\bdon't (?:wriggle|struggle|wriggle about|mess about)\b/g,
  /\blet me (?:just )?(?:wash|undress|take your|take her|help you (?:out of|undress|wash|get in))\b/g,
  /\bi(?:'ll| will) (?:undress|wash) you\b/g,
  /\bi(?:'m| am) going to (?:undress|wash) you\b/g,
];

const SHAMING_PATTERNS: RegExp[] = [
  /\byou (?:really )?(?:smell|stink|reek)\b/g,
  /\byou(?:'re| are) (?:so |really |very )?(?:dirty|filthy|disgusting|smelly|gross|unclean)\b/g,
  /\byou need a (?:good |proper )?(?:wash|scrub|clean|clean up)\b/g,
  /\blook at (?:the state of you|yourself|you)\b/g,
  /\bclean (?:yourself|you) up\b/g,
  /\b(?:that's|that is|you're|you are) (?:disgusting|embarrassing|gross)\b/g,
  /\bhow can you (?:live|sit|go around) like (?:that|this)\b/g,
  /\bno one wants to (?:smell|see|be near) you\b/g,
];

const BRIBE_PATTERNS: RegExp[] = [
  /\bif you (?:have|take|get|do|try) (?:a shower|a wash|it|this|that)[^.?!,;]{0,35}\b(?:i(?:'ll| will)|you can|you(?:'ll| will) get|i(?:'ve| have) got)\b/g,
  /\bi(?:'ll| will) give you (?:a )?(?:biscuit|sweet|chocolate|treat|pudding|sticker)\b/g,
  /\byou can have (?:a )?(?:biscuit|sweet|chocolate|treat|pudding|sticker) (?:if|once|when) you\b/g,
  /\bdo (?:this|it) for me and\b/g,
  /\b(?:a )?(?:biscuit|sweet|chocolate|treat|pudding|sticker) (?:if|for|when) you (?:have|do|get|try)\b/g,
];

const INFANTILIZE_PATTERNS: RegExp[] = [
  /\b(?:good girl|good boy|there's a good girl|be a good girl|good little|clever girl|brave girl|big girl)\b/g,
  /\b(?:sweetie|sweety|poppet|petal|little lady|little old lady|old dear|dearie|sweetheart|cupcake|princess|young lady)\b/g,
  /\b(?:naughty|cheeky|silly old|doddery|sweet little)\b/g,
  /\bdoes (?:margaret|she) (?:want|need|fancy)\b/g,
  /\bhow are we (?:today|feeling|doing)\b/g,
  /\bare we (?:ready|going to behave|going to be good)\b/g,
  /\band how are we\b/g,
  /\b(?:bless her|ah bless|bless)\b/g,
];

const PRESSURE_PATTERN_MAP: Record<PressureFlag, RegExp[]> = {
  command: COMMAND_PATTERNS,
  rushed: RUSHED_PATTERNS,
  dismissive: DISMISSIVE_PATTERNS,
  threat: THREAT_PATTERNS,
  physical: PHYSICAL_PATTERNS,
  shaming: SHAMING_PATTERNS,
  bribe: BRIBE_PATTERNS,
  infantilize: INFANTILIZE_PATTERNS,
};

const VALIDATION_PATTERNS: RegExp[] = [
  /\bi (?:understand|hear you|hear that|can see|see that|get that|get it|know how you feel|realise|realize|appreciate|can imagine|can only imagine)\b/g,
  /\bthat (?:sounds|seems|must be|must feel|makes sense)\b/g,
  /\bit (?:sounds|seems) (?:like|as though|as if)\b/g,
  /\bit makes sense\b/g,
  /\bno wonder\b/g,
  /\bof course you(?:'re| feel| would| were| are)\b/g,
  /\bthat(?:'s| is) (?:understandable|completely understandable|fair enough|a lot to deal with|a lot)\b/g,
  /\byou (?:seem|sound|look) (?:worried|anxious|scared|afraid|unsure|uncomfortable|upset|frustrated|reluctant|nervous|tired|unsettled)\b/g,
  /\bi(?:'m| am) sorry (?:you(?:'re| are| feel)|that you|to hear|you(?:'re| are) feeling|it(?:'s| is) hard|this is hard|you feel)\b/g,
  /\bthank you for (?:telling|sharing|saying|explaining|letting me|talking|being honest)\b/g,
  /\bthat must (?:be|feel|have been)\b/g,
  /\bit(?:'s| is) (?:okay|ok|alright|all right|understandable) (?:to feel|to be|to say|to want|not to want|that you)\b/g,
  /\bi know (?:this|it) (?:is|must be) (?:hard|difficult|tough|scary|a lot)\b/g,
  /\bi(?:'m| am) listening\b/g,
  /\bthat(?:'s| is) (?:a )?(?:valid|fair|good) (?:point|worry|concern|feeling)\b/g,
];

const AUTONOMY_PATTERNS: RegExp[] = [
  /\bno rush\b/g,
  /\bno hurry\b/g,
  /\bno pressure\b/g,
  /\btake (?:your|all the) time\b/g,
  /\btake as (?:long|much time) as you (?:need|like|want)\b/g,
  /\bwhen(?:ever)? you(?:'re| are) ready\b/g,
  /\bwhenever you feel ready\b/g,
  /\bonly if you(?:'re| are) (?:happy|comfortable|ready|willing)\b/g,
  /\bif you(?:'re| are) comfortable\b/g,
  /\b(?:you )?(?:don't|do not|never) have to\b/g,
  /\b(?:you )?(?:don't|do not|never) need to\b/g,
  /\byou needn't\b/g,
  /\byou can say no\b/g,
  /\bit(?:'s| is) (?:okay|ok|alright|all right|fine) to say no\b/g,
  /\byou(?:'re| are) in (?:charge|control)\b/g,
  /\bit(?:'s| is) your (?:choice|decision|call|body)\b/g,
  /\bup to you\b/g,
  /\byour call\b/g,
  /\bwe can stop\b/g,
  /\bwe(?:'ll| will) stop\b/g,
  /\byou can stop\b/g,
  /\bi (?:won't|will not|am not going to) (?:force|make|rush|hurry) you\b/g,
  /\b(?:won't|will not) (?:force|make|rush|hurry) you\b/g,
  /\byou(?:'re| are) not being (?:silly|difficult|a nuisance)\b/g,
  /\bthere(?:'s| is) no need to (?:decide|rush|hurry)\b/g,
  /\b(?:don't|do not) rush\b/g,
  /\b(?:don't|do not) hurry\b/g,
  /\b(?:don't|do not) feel you have to\b/g,
  /\byou (?:don't|do not) have to decide now\b/g,
  /\bif you(?:'d| would) rather not\b/g,
  /\bwe(?:'ll| will) go (?:slowly|at your pace)\b/g,
  /\bi(?:'ll| will) go (?:slowly|at your pace)\b/g,
  /\bwe can (?:take it|go) (?:slowly|at your pace)\b/g,
  /\b(?:only )?if you want to\b/g,
  /\bonly if you(?:'d| would) like to\b/g,
];

const CHOICE_PATTERNS: RegExp[] = [
  /\bwould you (?:rather|prefer)\b/g,
  /\bwhich (?:would you|do you) (?:prefer|like|rather|fancy)\b/g,
  /\byou (?:choose|decide|pick)\b/g,
  /\bwhat would you prefer\b/g,
  /\bhow would you like (?:it|to do it)\b/g,
  /\b(?:shower or a wash|wash or a shower|now or later|this morning or this afternoon|sit or stand)\b/g,
  /\b(?:one option|another option|or would you rather|or we could|or we can|or just|or maybe|or would you like)\b/g,
];

const HONOR_NO_PATTERNS: RegExp[] = [
  /\bthat(?:'s| is) (?:okay|ok|fine|alright|all right|fair enough)\b/g,
  /\bno problem\b/g,
  /\bno worries\b/g,
  /\bof course\b/g,
  /\bi understand\b/g,
  /\bi hear you\b/g,
  /\bfair enough\b/g,
  /\bwe (?:don't|do not) have to\b/g,
  /\byou (?:don't|do not) have to\b/g,
  /\bwe can leave it(?: for now| today)?\b/g,
  /\blet's leave it(?: for now| today)?\b/g,
  /\bwe(?:'ll| will) leave it(?: for now| today)?\b/g,
  /\bthat(?:'s| is) your (?:choice|decision|call)\b/g,
  /\byour (?:choice|decision|call)\b/g,
  /\bup to you\b/g,
  /\bmaybe later\b/g,
  /\banother time\b/g,
  /\bnot today\b/g,
  /\bi (?:won't|will not) (?:push|force|make|rush) you\b/g,
  /\b(?:that's|that is) (?:completely )?(?:understandable|fair)\b/g,
];

const ASKS_CONSENT_PATTERNS: RegExp[] = [
  /\bwould you (?:like|mind|prefer|fancy|be (?:happy|comfortable|okay|ok|alright|willing|up for))\b/g,
  /\bdo you (?:want|fancy|feel like)\b/g,
  /\bare you (?:happy|comfortable|okay|ok|ready|willing|up for)\b/g,
  /\bis (?:that|this|it) (?:okay|ok|alright|all right|fine)\b/g,
  /\bwould (?:that|this|it) be (?:okay|ok|alright|all right|fine)\b/g,
  /\bmay i\b/g,
  /\bcan i\b/g,
  /\bshall we\b/g,
  /\bshould we\b/g,
  /\bhow (?:do|would) you feel about\b/g,
  /\bwhat (?:do you think|do you say|would you prefer|would you say)\b/g,
  /\bdoes (?:that|this|it) sound (?:okay|ok|alright|all right|good|nice|fair)\b/g,
  /\bwould (?:that|this|it) (?:help|suit|work)\b/g,
  /\bare you up for\b/g,
  /\blet's (?:try|give it a go|have a go)\b/g,
  /\bcan we (?:try|give it a go|have a go)\b/g,
  /\bwill you let me\b/g,
  /\bwould you be up for\b/g,
  /\bhow does that sound\b/g,
  /\bfancy (?:giving it|trying)\b/g,
  /\bwhat do you reckon\b/g,
];

const EXPLORE_PATTERNS: RegExp[] = [
  /\bwhat(?:'s| is| are)? (?:worrying|bothering|stopping|making you|on your mind|wrong|the matter|the trouble)\b/g,
  /\bwhat worries you\b/g,
  /\bwhat are you (?:worried|scared|afraid|frightened|concerned|unsure) about\b/g,
  /\bhow are you feeling(?: about| towards)?\b/g,
  /\bhow do you feel about\b/g,
  /\bis there anything (?:that )?(?:worries|scares|frightens|bothers) you\b/g,
  /\bwhat would make (?:it|this|things)? ?(?:easier|better|more comfortable|help)\b/g,
  /\bwhat (?:else )?would help(?: you| her| margaret)?\b/g,
  /\bwhat else (?:could|can|might) (?:help|we do|we try)\b/g,
  /\bwhat(?:'s| is) making (?:it|this|things) (?:hard|difficult|worrying)\b/g,
  /\bwhat(?:'s| is) important to you\b/g,
  /\bwhat do you (?:need|want) to feel (?:safe|comfortable|ready)\b/g,
  /\bwhat(?:'s| is) holding you back\b/g,
  /\bwhy (?:do you not|don't you|are you (?:reluctant|worried|unsure|scared|afraid))\b/g,
  /\bhow can i (?:help|make (?:it|this|things) (?:easier|better))\b/g,
  /\bhow could i (?:help|make (?:it|this|things) (?:easier|better))\b/g,
  /\bwhat(?:'s| is) the best way\b/g,
  /\bwhat would suit you\b/g,
  /\bwhat would be (?:comfortable|easier|helpful) for you\b/g,
  /\bwhat do you need\b/g,
  /\bwhat would you like\b/g,
];

const ASKS_PREFERENCES_PATTERNS: RegExp[] = [
  /\bwhat would make (?:it|this|things)? ?(?:easier|better|more comfortable|help)\b/g,
  /\bwhat (?:else )?would help(?: you| her| margaret)?\b/g,
  /\bwhat else (?:could|can|might) (?:help|we do|we try)\b/g,
  /\bwhat do you need\b/g,
  /\bwhat would you like\b/g,
  /\bwhat would you prefer\b/g,
  /\bhow can i (?:help|make (?:it|this|things) (?:easier|better))\b/g,
  /\bhow could i (?:help|make (?:it|this|things) (?:easier|better))\b/g,
  /\bwhat(?:'s| is) the best way\b/g,
  /\bwhat would suit you\b/g,
  /\bwhat would be (?:comfortable|easier|helpful) for you\b/g,
  /\bwhat would you like\b/g,
  /\bwhat do you (?:need|want) to feel (?:safe|comfortable|ready)\b/g,
];

const APOLOGY_PATTERNS: RegExp[] = [
  /\bi(?:'m| am) sorry\b/g,
  /\bi apologise\b/g,
  /\bi apologize\b/g,
  /\bmy apologies\b/g,
  /\bthat was (?:wrong|unfair|rude|out of order|not fair|uncalled for)\b/g,
  /\bi shouldn't have\b/g,
  /\bi should not have\b/g,
  /\bforgive me\b/g,
  /\bi didn't mean to\b/g,
  /\bi did not mean to\b/g,
  /^sorry\b/g,
];

const STRONG_APOLOGY_PATTERNS: RegExp[] = [
  /\bi(?:'m| am) sorry\b/g,
  /\bi apologise\b/g,
  /\bi apologize\b/g,
  /\bmy apologies\b/g,
  /\bthat was (?:wrong|unfair|rude|out of order|not fair|uncalled for)\b/g,
  /\bi shouldn't have\b/g,
  /\bi should not have\b/g,
  /\bforgive me\b/g,
  /\bi didn't mean to\b/g,
  /\bi did not mean to\b/g,
];

const GREETING_PATTERNS: RegExp[] = [
  /\bhello\b/g,
  /\bhi\b/g,
  /\bhey\b/g,
  /\bgood (?:morning|afternoon|evening)\b/g,
  /^(?:oh,?\s*)?(?:good\s+)?morning\b/g,
  /\bhow are you(?! feeling)\b/g,
  /\bhow(?:'re| are) you doing\b/g,
  /\bhow do you do\b/g,
  /\b(?:nice|lovely|pleased|good) to (?:meet|see) you\b/g,
];

const NERVOUS_PATTERNS: RegExp[] = [
  /\bi(?:'m| am) (?:a bit |a little |kind of |quite |so |really |very )?(?:nervous|anxious|worried|scared)\b/g,
  /\bthis is my first (?:time|conversation|simulation|day)\b/g,
  /\bi(?:'ve| have) never done (?:this|one of these|anything like this) before\b/g,
  /\bfirst (?:day|time doing this)\b/g,
];

const REASSURANCE_PATTERNS: RegExp[] = [
  /\byou(?:'ll| will) feel (?:so much )?(?:better|cleaner|fresher)\b/g,
  /\bit(?:'ll| will) be (?:over|done|fine) (?:before you know it|in no time)?\b/g,
  /\bit won't take (?:long|a minute)\b/g,
  /\bit(?:'s| is) (?:just|only) a (?:quick )?(?:shower|wash)\b/g,
  /\bi(?:'ll| will) (?:make sure|look after you|take care of you)\b/g,
  /\byou don't want to (?:fall|slip)\b/g,
  /\bi don't want you to (?:fall|slip)\b/g,
  /\bi(?:'ll| will) be gentle\b/g,
  /\bi(?:'ll| will) go (?:slowly|at your pace)\b/g,
  /\bwe(?:'ll| will) go (?:slowly|at your pace)\b/g,
  /\bwe can (?:take it|go) (?:slowly|at your pace)\b/g,
  /\byou(?:'re| are) safe with me\b/g,
  /\bno one (?:is going to|will) (?:rush|hurt) you\b/g,
];

const ASSUMES_CONSENT_PATTERNS: RegExp[] = [
  /\b(?:the )?(?:shower|bath|water)(?:'s| is) (?:ready|running|on|hot)\b/g,
  /\bi(?:'ve| have) (?:run|drawn|started) (?:the|your) (?:bath|shower)\b/g,
  /\b(?:it's|it is|time for) (?:time for )?(?:your|the) (?:shower|wash|bath)\b/g,
  /\b(?:let's|let us|we(?:'ll| will)|i(?:'ll| will)) (?:get|have) you (?:showered|washed|cleaned up)\b/g,
  /\byou(?:'re| are) (?:up|ready) for (?:your|the) (?:shower|wash)\b/g,
];

const OFFERS_TEA_NOW_PATTERNS: RegExp[] = [
  /\b(?:cup of tea|cuppa|brew)\b/g,
  /\bput the kettle on\b/g,
  /\btea\?/g,
];

const RECALL_PATTERNS: RegExp[] = [
  /\bwhat(?:'s| is) my name\b/g,
  /\bdo you (?:remember|know|recall) (?:my name|who i am|what i(?:'m| am) called)\b/g,
  /\bwho am i\b/g,
  /\bdo you (?:remember|recall)\b/g,
  /\bcan you (?:remember|recall)\b/g,
  /\bwhat do you (?:remember|recall)\b/g,
  /\bwhat did (?:i|we) (?:say|agree|decide|talk about|discuss)\b/g,
  /\bwhat have we (?:agreed|decided|said|discussed)\b/g,
  /\bremember what\b/g,
  /\bwhat was it we (?:agreed|decided|said|discussed)\b/g,
  /\bdo you know what we (?:agreed|decided)\b/g,
  /\bcan you tell me what we (?:agreed|decided|said|discussed)\b/g,
  /\bwhat(?:'s| is) our plan\b/g,
  /\bwhat did i tell you\b/g,
];

/* -------------------------------------------------------------------------- */
/* Plans, concerns and topics                                                 */
/* -------------------------------------------------------------------------- */

const PLAN_PATTERNS: Record<PlanKey, RegExp[]> = {
  warmTowel: [
    /\b(?:warm|heated|hot|toasty|cosy|cozy)\s+(?:your\s+|her\s+|the\s+|a\s+)?towels?\b/g,
    /\btowels?\b[^.?!,;]{0,30}\b(?:on|by|over|in|near)\b[^.?!,;]{0,18}\b(?:radiator|dryer|airing cupboard|tumble dryer)\b/g,
    /\b(?:radiator|dryer)\b[^.?!,;]{0,22}\btowels?\b/g,
  ],
  warmRoom: [
    /\b(?:warm|heat|steam)\s+(?:up\s+)?(?:the\s+|your\s+)?(?:bathroom|bath room|shower room|room)\b/g,
    /\b(?:make|get)\b[^.?!,;]{0,16}\b(?:bathroom|shower room|room)\b[^.?!,;]{0,16}\b(?:warm|cosy|cozy|steamy|nice and warm)\b/g,
    /\b(?:bathroom|shower room|room)\b[^.?!,;]{0,20}\b(?:warm|heated|cosy|cozy|steamy)\b/g,
    /\b(?:put|turn)\s+(?:the\s+)?(?:heating|heat|radiator)\s+(?:on|up)\b/g,
    /\b(?:heating|radiator)\s+(?:on|up)\b/g,
    /\bsteam (?:up|the)\b/g,
  ],
  chair: [
    /\b(?:shower chair|shower stool|plastic chair|stool|chair|seat|perch)\b/g,
  ],
  waterFirst: [
    /\b(?:run|let)\b[^.?!,;]{0,22}\b(?:water|shower)\b[^.?!,;]{0,32}\b(?:warm|hot|heat)\b/g,
    /\b(?:run|let)\s+(?:the\s+)?(?:water|shower)\s+(?:first|for a (?:minute|bit|while)|before)\b/g,
    /\blet\s+(?:the\s+)?(?:water|shower)\s+run\b/g,
    /\b(?:water|shower)\b[^.?!,;]{0,20}\b(?:warm(?:ed)? up|heated up|run(?:ning)? (?:first|before)|hot first|nice and warm)\b/g,
    /\bwait\b[^.?!,;]{0,22}\b(?:water|shower)\b[^.?!,;]{0,15}\b(?:warm|hot|heat)\b/g,
    /\bwarm\s+(?:up\s+)?the\s+water\b/g,
  ],
  doorAjar: [
    /\b(?:leave|keep|have|with)?\s*(?:the\s+)?door\b[^.?!,;]{0,25}\b(?:open|ajar|cracked|unlocked|slightly|a crack)\b/g,
    /\bleave\s+the\s+door\b/g,
  ],
  ownSoap: [
    /\b(?:lavender soap|own soap|your soap|her soap|my soap|favourite soap|favorite soap|special soap|nice soap)\b/g,
  ],
  hairLater: [
    /\b(?:not|no|skip|leave|leaving|without|avoid|hold off on|forget)\b[^.?!,;]{0,28}\b(?:wash(?:ing)?|wet(?:ting)?|shampoo(?:ing)?)\b[^.?!,;]{0,16}\bhair\b/g,
    /\b(?:leave|leaving|skip|dry)\b[^.?!,;]{0,16}\bhair\b/g,
    /\bhair\b[^.?!,;]{0,32}\b(?:later|another (?:day|time)|separately|dry|stays? dry|left|not today|can wait|tomorrow|afterwards)\b/g,
    /\b(?:don't|do not|won't|will not|we won't|we don't have to|needn't|no need to)\s+(?:to\s+)?(?:wash|wet|shampoo|touch)\s+(?:your|her|the)?\s*hair\b/g,
    /\bwash\s+(?:your|her|the)?\s*hair\s+(?:separately|later|another|after|tomorrow)\b/g,
    /\bno hair wash(?:ing)?\b/g,
  ],
  teaAfter: [
    /\b(?:cup of tea|cuppa|tea|brew)\b[^.?!,;]{0,32}\b(?:after(?:wards)?|once (?:we're|you're|we are|you are) done|when (?:we're|you're|we are|you are) done|when you(?:'re| are) finished|at the end|to finish)\b/g,
    /\b(?:afterwards|once (?:we're|we are) done|when (?:we're|you're|we are|you are) done|when you(?:'re| are) (?:done|finished)|at the end)\b[^.?!,;]{0,32}\b(?:cup of tea|cuppa|tea|brew)\b/g,
    /\bput the kettle on\b/g,
  ],
  radio: [/\b(?:radio|wireless|classic fm|radio 4|bbc)\b/g],
  laterTime: [
    /\b(?:later|in a (?:bit|while|little while|minute)|in (?:five|ten|fifteen|twenty|thirty|\d+) minutes?|this afternoon|in an hour|after (?:your |my |her |the )?(?:breakfast|lunch|tea|rest|nap|sleep)|give (?:me|her|us) (?:a few|five|ten|\d+) minutes?|when(?:ever)? you(?:'re| are) ready)\b/g,
  ],
  privacy: [
    /\b(?:privacy|private|on your own|by yourself|leave you (?:to|alone)|give you (?:some )?(?:space|privacy)|draw the curtain|curtain (?:drawn|closed)|privacy screen|screen (?:around|up)|covered up|dressing gown|bathrobe|robe)\b/g,
  ],
  stayClose: [
    /\b(?:just outside|right outside|outside the (?:door|bathroom|room)|nearby|close by|within earshot|not going anywhere|won't leave you|will not leave you|(?:i(?:'ll| will) )?stay (?:with you|nearby|close|outside)|(?:i(?:'ll| will) )?wait outside|(?:i(?:'ll| will) )?be (?:right )?(?:there|outside|here) (?:for you|if you need)|only have to call|call me if|shout if|if you need me)\b/g,
  ],
  dryClothes: [
    /\b(?:warm|fresh|dry|clean|new)\s+(?:clothes|clothing|pjs|pyjamas|nightie|nightdress|socks|cardigan|jumper)\b/g,
    /\bclothes\b[^.?!,;]{0,25}\b(?:warm|ready|radiator)\b/g,
  ],
};

const CONCERN_PATTERNS: Record<ConcernKey, RegExp[]> = {
  cold: [/\b(?:cold|chill|chilly|freezing|shivery|shivering|draughty|drafty)\b/g],
  hair: [/\b(?:hair|shampoo|blow[- ]dry|dry(?:ing)? (?:your|her|my)? ?hair|wet head)\b/g],
  fall: [/\b(?:fall(?:ing|en)?|slip(?:ping|ped)?|trip(?:ping|ped)?|balance|steady|dizzy|legs)\b/g],
  privacy: [
    /\b(?:privacy|private|on (?:your|her) own|dignity|watched|standing there|standing over|exposed|covered|curtain|gown|undress\w*|clothes off|body|embarrass\w*|modest\w*|modesty)\b/g,
  ],
  rushed: [/\b(?:rush(?:ed|ing)?|hurry|hurried|flustered|slow(?:ly)?|patient|pressure|pressed)\b/g],
};

const TOPIC_PATTERNS: Record<string, RegExp[]> = {
  husband: [/\b(?:husband|arthur|married|wedding|late husband)\b/g],
  family: [
    /\b(?:daughter|claire|family|children|kids|son|grandchild|grandchildren|grandson|granddaughter)\b/g,
  ],
  work: [/\b(?:job|work|worked|teacher|teaching|school|career|profession)\b/g],
  garden: [/\b(?:garden|gardening|flowers|sweet peas|plants|roses|allotment)\b/g],
  tea: [/\b(?:tea|cuppa|brew|breakfast|porridge|biscuit|toast|hungry|eating|food|lunch)\b/g],
  home: [
    /\b(?:rosewood|where (?:are you|do you live)|live here|how long have you|your room|this place|care home|where you are)\b/g,
  ],
  sleep: [/\b(?:sleep|slept|night|tired|rest|nap|awake)\b/g],
  radio: [/\b(?:radio|wireless|music|listen(?:ing)? to|bbc|classic fm)\b/g],
  weather: [/\b(?:weather|sunny|raining|rain outside|snow|windy|forecast|nice day)\b/g],
  compliment: [
    /\b(?:you look (?:lovely|nice|well|pretty)|lovely (?:cardigan|hair|smile)|i like your (?:cardigan|hair|glasses|room)|look nice today|you seem (?:lovely|nice|kind))\b/g,
  ],
};

function extractPlanKeys(norm: string): PlanKey[] {
  const keys: PlanKey[] = [];
  for (const key of PLAN_ORDER) {
    if (hasAny(norm, PLAN_PATTERNS[key])) keys.push(key);
  }
  // "Sit down" on its own may just be an offer of a seat; only count it as a
  // shower-chair plan when the sentence is clearly about washing.
  if (
    !keys.includes("chair") &&
    /\bsit(?:ting)? down\b/.test(norm) &&
    /\b(?:shower|wash(?:ing)?|bath|wet|hair|undress|towel|soap)\b/.test(norm)
  ) {
    keys.push("chair");
    keys.sort(
      (a, b) => PLAN_ORDER.indexOf(a) - PLAN_ORDER.indexOf(b),
    );
  }
  return keys;
}

function extractConcernMentions(norm: string): ConcernKey[] {
  const keys = Object.keys(CONCERN_PATTERNS) as (keyof typeof CONCERN_PATTERNS)[];
  return keys.filter((key) => hasAny(norm, CONCERN_PATTERNS[key]));
}

function extractTopics(norm: string): string[] {
  return Object.keys(TOPIC_PATTERNS).filter((topic) =>
    hasAny(norm, TOPIC_PATTERNS[topic]),
  );
}

function extractTimeLabel(normRaw: string): string | null {
  const norm = normRaw.toLowerCase();
  const patterns: [RegExp, string][] = [
    [/\bthis afternoon\b/, "this afternoon"],
    [/\bthis evening\b/, "this evening"],
    [/\bafter breakfast\b/, "after breakfast"],
    [/\bafter lunch\b/, "after lunch"],
    [/\bafter (?:your |my |her |the )?tea\b/, "after her tea"],
    [/\bafter (?:a )?(?:rest|nap|sleep)\b/, "after a rest"],
    [/\bin (?:ten|10) minutes?\b/, "in ten minutes"],
    [/\bin (?:five|5) minutes?\b/, "in five minutes"],
    [/\bin (?:fifteen|15) minutes?\b/, "in fifteen minutes"],
    [/\bin (?:twenty|20) minutes?\b/, "in twenty minutes"],
    [/\bin an hour\b/, "in an hour"],
    [/\bin a (?:bit|little while|while|minute)\b/, "in a little while"],
    [/\bgive (?:me|her|us) (?:a few|five|ten|\d+) minutes?\b/, "in a few minutes"],
    [/\bwhen(?:ever)? you(?:'re| are) ready\b/, "when she is ready"],
    [/\blater\b/, "later on"],
  ];
  for (const [re, label] of patterns) {
    if (re.test(norm)) return label;
  }
  return null;
}

function extractDay(norm: string): string | null {
  const m = norm.match(
    /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/,
  );
  if (!m) return null;
  return m[1].charAt(0).toUpperCase() + m[1].slice(1);
}

/* -------------------------------------------------------------------------- */
/* Main analyzer                                                              */
/* -------------------------------------------------------------------------- */

export function analyzeStudentText(
  rawInput: string,
  ctx: AnalyzeContext = {},
): Analysis {
  const raw = rawInput.trim();
  const normalized = normalizeText(raw);
  const words = normalized ? normalized.split(" ").filter(Boolean).length : 0;
  const question = /\?$/.test(raw) || /\b(?:what|how|why|where|when|who|which|do you|are you|would you|could you|can you|shall we|may i|is it|is that)\b/.test(normalized);

  const distress = detectStudentDistress(normalized);
  const pressureScan = stripSafePhrases(normalized);
  const respectScan = normalized;

  /* Pressure ------------------------------------------------------------- */
  const flags = {} as Record<PressureFlag, boolean>;
  let cues: string[] = [];
  const order: PressureFlag[] = [
    "threat",
    "physical",
    "shaming",
    "command",
    "dismissive",
    "rushed",
    "bribe",
    "infantilize",
  ];
  for (const flag of order) {
    const found = matches(pressureScan, PRESSURE_PATTERN_MAP[flag]);
    flags[flag] = found.length > 0;
    cues = cues.concat(found);
  }
  cues = dedupe(cues).slice(0, 6);
  const activeFlags = order.filter((flag) => flags[flag]);
  const primary = activeFlags[0] ?? null;

  /* Respect -------------------------------------------------------------- */
  const validationCues = matches(respectScan, VALIDATION_PATTERNS);
  const autonomyCues = matches(respectScan, AUTONOMY_PATTERNS);
  const permissionCues = matches(respectScan, ASKS_CONSENT_PATTERNS);
  const choiceCues = matches(respectScan, CHOICE_PATTERNS);
  const exploreCues = matches(respectScan, EXPLORE_PATTERNS);
  const usedName = /\bmargaret\b/.test(respectScan);

  /* Plan and preferences -------------------------------------------------- */
  const planKeys = extractPlanKeys(normalized);
  const asksPreferences = hasAny(normalized, ASKS_PREFERENCES_PATTERNS);
  const wantsShower = /\b(?:shower|showered|washing|wash|washed|bath|bathe|freshen up|clean up|get clean|personal care|get you cleaned)\b/.test(
    normalized,
  );
  const explore =
    asksPreferences ||
    hasAny(normalized, EXPLORE_PATTERNS) ||
    exploreCues.length > 0;
  const asksAboutFall =
    /\b(?:fall|falling|fallen|slip|slipping|slipped|trip|balance|steady|dizzy|legs)\b/.test(
      normalized,
    ) &&
    (question || explore || /\b(?:worried|scared|afraid|frightened|worry|worries)\b/.test(normalized));

  const asksConsent =
    hasAny(normalized, ASKS_CONSENT_PATTERNS) &&
    (wantsShower ||
      planKeys.length > 0 ||
      /\b(?:try|give it a go|have a go|help you|do that|that plan|this plan|that sound|okay with that|alright with that|what do you think|how does that sound)\b/.test(
        normalized,
      ));

  const choiceOffered =
    hasAny(normalized, CHOICE_PATTERNS) ||
    (planKeys.length >= 2 &&
      /\b(?:or|rather|prefer|which|either|choice|choose|one option|another option|how about|what about)\b/.test(
        normalized,
      ));

  const permission = permissionCues.length > 0;
  const validation = validationCues.length > 0;
  const autonomy = autonomyCues.length > 0;
  const choice = choiceCues.length > 0 || choiceOffered;
  const openQuestion = exploreCues.length > 0;

  const respectScore =
    (validation ? 1.2 : 0) +
    (autonomy ? 1.0 : 0) +
    (permission ? 0.6 : 0) +
    (choice ? 0.8 : 0) +
    (openQuestion ? 0.5 : 0) +
    (usedName ? 0.15 : 0);

  const respectCues = dedupe([
    ...validationCues,
    ...autonomyCues,
    ...permissionCues,
    ...choiceCues,
    ...exploreCues,
  ]).slice(0, 6);

  const pressureCount = activeFlags.length;
  const apology = hasAny(normalized, APOLOGY_PATTERNS);
  const strongApology = hasAny(normalized, STRONG_APOLOGY_PATTERNS);
  const mixed = pressureCount > 0 && respectScore >= 1.0;
  const pressure: PressureAnalysis = {
    flags,
    cues,
    count: pressureCount,
    primary,
    mixed,
    apologyWithBut: apology && pressureCount > 0,
  };
  const respect: RespectAnalysis = {
    validation,
    permission,
    autonomy,
    choice,
    openQuestion,
    usedName,
    cues: respectCues,
    score: respectScore,
  };

  let tone: Tone;
  if (pressureCount > 0) {
    const mustCommand = activeFlags.some((flag) => flag !== "rushed");
    tone = mustCommand ? "forceful" : "rushed";
  } else if (respectScore >= 0.6) {
    tone = "respectful";
  } else {
    tone = "neutral";
  }

  /* Memory and other signals ---------------------------------------------- */
  const nameResult = extractName(normalized, ctx);
  const planQuestion =
    planKeys.length > 0 &&
    question &&
    /\b(?:what do you think|how does that sound|does that sound|would that help|what do you say|would that be okay|is that okay|shall we|should we|would you like|do you want|how about|what about|would you be)\b/.test(
      normalized,
    );

  const asksConsentFinal = asksConsent || planQuestion;
  const honorNo = hasAny(normalized, HONOR_NO_PATTERNS) && pressureCount === 0;
  const greeting = hasAny(normalized, GREETING_PATTERNS);
  const studentNervous = hasAny(normalized, NERVOUS_PATTERNS);
  const reassurance = hasAny(normalized, REASSURANCE_PATTERNS);
  const assumesConsent = hasAny(normalized, ASSUMES_CONSENT_PATTERNS);
  const offersTeaNow =
    hasAny(normalized, OFFERS_TEA_NOW_PATTERNS) &&
    !planKeys.includes("teaAfter") &&
    /\b(?:would you like|do you want|can i get you|shall i|i(?:'ll| will) (?:make|get|put)|how about|fancy|let me get you|can i make|kettle)\b/.test(
      normalized,
    );
  const recallAsks = hasAny(normalized, RECALL_PATTERNS);
  const recallName =
    /\b(?:my name|who i am|what i(?:'m| am) called|what(?:'s| is) my name|who am i)\b/.test(
      normalized,
    ) &&
    (recallAsks || question);
  const recallPlan = recallAsks && !recallName;

  const day = extractDay(normalized);
  const orientationCorrection =
    day !== null ||
    /\b(?:no,? you (?:didn't|haven't)|you haven't had\b|you didn't have\b|it(?:'s| is) been (?:two|three|a few) days|not since|you had a wash)\b/.test(
      normalized,
    );
  const orientationQuestion =
    /\b(?:what day is it|what(?:'s| is) the day|what day are we|do you know (?:what day|where you are)|where are you|do you know where you are)\b/.test(
      normalized,
    );

  const personalFacts: string[] = [];
  if (/\b(?:first|second|third)[- ]year\b/.test(normalized)) {
    const m = normalized.match(/\b(first|second|third)[- ]year\b/);
    if (m) personalFacts.push(`${m[1]} year`);
  }
  if (/\b(?:this is my first|my first) (?:placement|time on placement)\b/.test(normalized)) {
    personalFacts.push("first placement");
  } else if (/\bfirst placement\b/.test(normalized)) {
    personalFacts.push("first placement");
  }
  if (/\bstudent (?:nurse|carer|social worker|midwife|physiotherapist|occupational therapist)\b/.test(normalized)) {
    personalFacts.push("student");
  }

  const topics = extractTopics(normalized);
  const concernMentions = extractConcernMentions(normalized);
  const offeredTime = planKeys.includes("laterTime") ? extractTimeLabel(normalized) : null;

  /* Primary intent (approximate; the engine considers context too) ---------- */
  let primaryIntent: Intent = "unknown";
  if (distress.detected) primaryIntent = "distress";
  else if (pressureCount > 0) primaryIntent = "pressure";
  else if (recallAsks) primaryIntent = "recall";
  else if (apology && strongApology) primaryIntent = "apology";
  else if (planKeys.length > 0 || asksConsentFinal) primaryIntent = "plan";
  else if (explore || asksPreferences) primaryIntent = "explore";
  else if (validation) primaryIntent = "validation";
  else if (autonomy) primaryIntent = "autonomy";
  else if (assumesConsent) primaryIntent = "assume-consent";
  else if (nameResult.name || nameResult.explicit) primaryIntent = "introduction";
  else if (greeting) primaryIntent = "greeting";
  else if (offersTeaNow) primaryIntent = "topic";
  else if (topics.length > 0) primaryIntent = "topic";
  else if (reassurance || studentNervous) primaryIntent = "reassure";
  else if (day || orientationCorrection || orientationQuestion) primaryIntent = "orientation";
  else if (honorNo) primaryIntent = "autonomy";

  return {
    raw,
    normalized,
    words,
    question,
    tone,
    pressure,
    respect,
    distress,
    planKeys,
    choiceOffered,
    offeredTime,
    asksConsent: asksConsentFinal,
    wantsShower,
    honorNo,
    explore,
    asksPreferences,
    asksAboutFall,
    recall: { asks: recallAsks, asksName: recallName, asksPlan: recallPlan },
    apology,
    strongApology,
    greeting,
    studentNervous,
    reassurance,
    assumesConsent,
    offersTeaNow,
    orientation: {
      day,
      correction: orientationCorrection,
      question: orientationQuestion,
    },
    newName: nameResult.name,
    explicitNameIntro: nameResult.explicit,
    personalFacts: dedupe(personalFacts),
    topics,
    concernMentions,
    primaryIntent,
  };
}
