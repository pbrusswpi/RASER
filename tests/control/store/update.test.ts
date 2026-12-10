import { beforeEach, describe, expect, it, vi } from "vitest";
import { EMPTY, getDB, update } from "@/control/store";
import { makeJournal } from "../../helpers/factories";
import { resetDB } from "../../helpers/db";

beforeEach(() => resetDB());

describe("store.update", () => {
  it("replaces the in-memory state", () => {
    const j = makeJournal();
    
    update((db) => ({ ...db, journals: [j] }));
    
    expect(getDB().journals).toEqual([j]);
  });

  it("passes the current state to the updater", () => {
    const j = makeJournal();
    
    resetDB({ journals: [j] });
    
    update((db) => { expect(db.journals).toEqual([j]); return db; });
  });

  it("saves the new state to localStorage as JSON", () => {
    const j = makeJournal();
    
    update((db) => ({ ...db, journals: [j] }));
    
    const saved = JSON.parse(window.localStorage.getItem("raser-db-v1") ?? "null");
    
    expect(saved.journals).toEqual([j]);
  });

  it("keeps the old state and storage when the updater throws", () => {
    const j = makeJournal();
    
    resetDB({ journals: [j] });
    
    const before = getDB();
    const stored = window.localStorage.getItem("raser-db-v1");
    
    expect(() => 
      update(() => { 
        throw new Error("rule broken"); 
      })).toThrow("rule broken");
    expect(getDB()).toBe(before);
    expect(window.localStorage.getItem("raser-db-v1")).toBe(stored);
  });

  it("still updates memory when localStorage is full or blocked", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("QuotaExceededError"); });
    
    const j = makeJournal();
    
    expect(() => 
      update((db) => ({ ...db, journals: [j] }))).not.toThrow();
    expect(getDB().journals).toEqual([j]);
  });

  it("never mutates the shared EMPTY constant", () => {
    resetDB({ journals: [makeJournal()] });
    
    expect(EMPTY.journals).toEqual([]);
    expect(EMPTY.rubrics).toEqual([]);
  });
});
