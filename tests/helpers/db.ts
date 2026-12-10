import { EMPTY, update, type DB } from "@/control/store";

export function resetDB(patch: Partial<DB> = {}) {
  update(() => ({ ...EMPTY, ...patch }));
}
