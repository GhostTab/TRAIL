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
export const invitations = [
  "Think of a café or a meal you still talk about. Where was it?",
  "Where did you hear a song you’ll never forget?",
  "Which place would you go back to in a heartbeat?",
  "What place made you stop and look up?",
  "Where did you last feel at home outdoors?",
  "What everyday place means something to you?",
  "Think of a place you’ve been that you’d love to remember.",
];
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
    return parsed.success ? parsed.data : fresh;
  } catch {
    return fresh;
  }
}
export function advance(a: Answers, skip = false): Answers {
  const here = a.step;
  if (here === 3 && skip) return { ...a, step: 5, include: false, previous: 3 };
  if (here === 4) return { ...a, step: 5, include: !skip, previous: 4 };
  return { ...a, step: Math.min(5, here + 1) };
}
export function previous(a: Answers): Answers {
  return { ...a, step: a.step === 5 ? a.previous : Math.max(0, a.step - 1) };
}
