import { z } from "zod";
import { Place, Visit, type repository } from "./store";
export const interests = [
  "Food and cafés",
  "Concerts and events",
  "Travel and adventures",
  "Landmarks and attractions",
  "Nature and outdoors",
  "Everyday moments",
  "A little bit of everything",
];
// IDs 4 and 5 are retained for existing drafts. Step 3 was the location picker.
export function guideLines(name: string) {
  return [
    name ? "Before we start, " + name + "..." : "Before we start...",
    "Is there a moment you never want to forget?",
    "Maybe your first concert, a dinner with friends, or just an ordinary day that felt special.",
    "Whenever you want to remember something, tap the + button.",
    "You can add photos, write your story, and save where it happened.",
    "Each memory becomes part of your trail.",
    "And whenever you feel like looking back, it'll be right here.",
    "Ready to begin?",
  ];
}
export const journeySchema = z.object({
  step: z.number().int().min(0).max(5),
  name: z.string(),
  likes: z.array(z.string()),
  m: Visit,
  p: z.union([Place, Place.safeExtend({ name: z.string() })]).optional(),
  include: z.boolean(),
  previous: z.number().int().min(1).max(4),
});
export type Answers = z.infer<typeof journeySchema>;
export function resume(repo: ReturnType<typeof repository>, fresh: Answers) {
  try {
    const raw = JSON.parse(repo.get("journey") || "null");
    const parsed = journeySchema.safeParse(raw);
    if (!parsed.success) return fresh;
    const saved = parsed.data;
    if (saved.step === 3) saved.step = 4;
    if (saved.p && !Place.safeParse(saved.p).success) delete saved.p;
    return saved;
  } catch {
    return fresh;
  }
}
export function advance(a: Answers, skip = false): Answers {
  if (a.step === 4) return { ...a, step: 5, include: !skip, previous: 4 };
  if (a.step >= 5) return a;
  return { ...a, step: a.step === 2 ? 4 : a.step + 1 };
}
export function previous(a: Answers): Answers {
  return { ...a, step: a.step === 4 ? 2 : Math.max(0, a.step - 1) };
}
