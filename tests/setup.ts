import "@testing-library/jest-dom/vitest";
import { webcrypto } from "node:crypto";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// jsdom's crypto can reject typed arrays from Node's realm; use Node's Web Crypto for randomUUID/getRandomValues.
Object.defineProperty(globalThis, "crypto", { value: webcrypto, configurable: true });

afterEach(() => cleanup());
