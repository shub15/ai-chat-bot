/**
 * Prototype configuration.
 *
 * The trainer details below are deliberately example details (.example.edu and a
 * UK drama-range phone number). Replace them with your programme's real contact
 * before using this with students.
 */
export const TRAINER = {
  name: "Dr Priya Shah",
  role: "Course trainer",
  phone: "+44 20 7946 0958",
  email: "priya.shah@example.edu",
  isExample: true,
} as const;

export const SESSION_LIMIT_SECONDS = 10 * 60;

export const SCENARIO = {
  residentName: "Margaret Ellison",
  age: 82,
  setting: "Rosewood House · Morning shift",
  brief:
    "Margaret has declined a shower twice this morning. She has mild memory loss and is usually independent with personal care.",
  aim:
    "Find out what is stopping her and support her to make an informed, ongoing choice. A 'no' is a valid outcome.",
} as const;
