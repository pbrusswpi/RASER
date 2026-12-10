import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { update, useDB, useReady } from "@/control/store";
import { makeJournal } from "../../helpers/factories";
import { resetDB } from "../../helpers/db";

beforeEach(() => resetDB());

describe("useDB", () => {
  it("returns the current database", () => {
    const j = makeJournal();
    
    resetDB({ journals: [j] });
    
    const { result } = renderHook(() => useDB());
    
    expect(result.current.journals).toEqual([j]);
  });

  it("re-renders subscribers when the store is updated", () => {
    const { result } = renderHook(() => useDB());
    
    expect(result.current.journals).toHaveLength(0);
    
    act(() => { update((db) => ({ ...db, journals: [makeJournal()] })); });
    
    expect(result.current.journals).toHaveLength(1);
  });
  
  it("picks up changes made in another browser tab (storage event)", () => {
    const { result } = renderHook(() => useDB());
    const j = makeJournal({ id: "from-other-tab" });
    const next = { 
      rubrics: [], 
      journals: [j], 
      issues: [], 
      papers: [], 
      assignments: [] 
    };
    
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: "raser-db-v1", newValue: JSON.stringify(next) }));
    });

    expect(result.current.journals.map((x) => x.id)).toEqual(["from-other-tab"]);
  });

  it("ignores storage events for other keys", () => {
    const { result } = renderHook(() => useDB());
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: "something-else", newValue: "{}" }));
    });

    expect(result.current.journals).toHaveLength(0);
  });
});

describe("useReady", () => {
  it("is true once rendered on the client", () => {
    
    const { result } = renderHook(() => useReady());
    
    expect(result.current).toBe(true);
  });
});
