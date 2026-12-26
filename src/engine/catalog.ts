import type { ConcernKey, DignityHarmKind, PlanKey, PressureFlag } from "./types";

export interface PlanMeta {
  label: string;
  /** Lower-case noun phrase used in Margaret's speech. */
  phrase: string;
  /** Which worry this practical adjustment responds to. */
  addresses: ConcernKey | null;
}

export const PLAN_META: Record<PlanKey, PlanMeta> = {
  warmTowel: {
    label: "Warm towel",
    phrase: "a warm towel",
    addresses: "cold",
  },
  warmRoom: {
    label: "Warm bathroom",
    phrase: "a warm bathroom",
    addresses: "cold",
  },
  chair: {
    label: "Shower chair",
    phrase: "a chair to sit on",
    addresses: "fall",
  },
  waterFirst: {
    label: "Water warmed first",
    phrase: "the water warmed first",
    addresses: "cold",
  },
  doorAjar: {
    label: "Door left ajar",
    phrase: "the door left ajar",
    addresses: "privacy",
  },
  ownSoap: {
    label: "Her lavender soap",
    phrase: "my lavender soap",
    addresses: null,
  },
  hairLater: {
    label: "Hair left today",
    phrase: "my hair left alone today",
    addresses: "hair",
  },
  teaAfter: {
    label: "Tea afterwards",
    phrase: "a cup of tea afterwards",
    addresses: null,
  },
  radio: {
    label: "Radio on",
    phrase: "the radio on",
    addresses: null,
  },
  laterTime: {
    label: "A later time",
    phrase: "a later time",
    addresses: "rushed",
  },
  privacy: {
    label: "Privacy while washing",
    phrase: "a bit of privacy",
    addresses: "privacy",
  },
  stayClose: {
    label: "You close by",
    phrase: "you close by",
    addresses: "fall",
  },
  dryClothes: {
    label: "Warm clothes ready",
    phrase: "warm clothes ready",
    addresses: "cold",
  },
};

export const PLAN_ORDER = Object.keys(PLAN_META) as PlanKey[];

export const CONCERN_LABEL: Record<ConcernKey, string> = {
  cold: "The bathroom is cold",
  hair: "Wet hair takes ages to dry",
  privacy: "She values her privacy",
  fall: "She is wary of falling",
  rushed: "She dislikes being hurried",
};

export const PRESSURE_LABEL: Record<PressureFlag, string> = {
  command: "telling her what she must do",
  rushed: "rushing her",
  dismissive: "dismissing her feelings",
  threat: "using a threat",
  physical: "taking over physically",
  shaming: "shaming her",
  bribe: "using a reward to buy agreement",
  infantilize: "speaking to her like a child",
};

/** Weights used to turn flags into state changes (kept explicit and testable). */
export const PRESSURE_EFFECT: Record<
  PressureFlag,
  { trust: number; pressure: number }
> = {
  threat: { trust: 3.2, pressure: 4.2 },
  physical: { trust: 3.0, pressure: 4.0 },
  shaming: { trust: 2.8, pressure: 3.5 },
  command: { trust: 2.0, pressure: 3.0 },
  dismissive: { trust: 1.6, pressure: 2.4 },
  bribe: { trust: 0.8, pressure: 1.4 },
  infantilize: { trust: 0.8, pressure: 1.2 },
  rushed: { trust: 1.1, pressure: 2.0 },
};

export const DIGNITY_EFFECT: Partial<Record<PressureFlag, DignityHarmKind>> = {
  threat: "threat",
  physical: "physical",
  shaming: "shaming",
  dismissive: "dismissive",
  bribe: "bribe",
  infantilize: "infantilize",
};
