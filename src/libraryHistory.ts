import type { Extra } from "./libraryModel";
import type { Filters } from "./Library";

export type Session = {
  offset: number;
  beforeSearch?: number;
  mode?: number;
  month?: string;
  q?: string;
  extra?: Extra;
  archived?: boolean;
  media?: boolean;
  cols?: number;
  searching?: boolean;
  collectionOffset?: number;
};
type Entry = { session: Session; filters: Filters; old: boolean };
export function createLibrarySession() {
  const state: Session = { offset: 0 };
  const stack: Entry[] = [];
  return {
    state,
    save: (patch: Partial<Session>) => {
      Object.assign(state, patch);
    },
    pushCollection(filters: Filters, old: boolean) {
      if (stack.length) return false;
      stack.push({ session: { ...state, mode: 2 }, filters, old });
      return true;
    },
    get nested() {
      return stack.length > 0;
    },
    popCollection() {
      const entry = stack.pop();
      if (entry) Object.assign(state, entry.session);
      return entry;
    },
  };
}
export function detailHistory(ids: string[], id: string) {
  if (!id) return ids.slice(0, -1);
  const index = ids.indexOf(id);
  return index < 0 ? [...ids, id] : ids.slice(0, index + 1);
}
