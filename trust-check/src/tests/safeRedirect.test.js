import { it, expect } from "vitest";
import { safeRedirect } from "../lib/safeRedirect";
it.each([
  "//evil.com",
  "/\\evil.com",
  "https://evil.com",
  "/board:evil",
  "/board\n",
  "/%2f%2fevil.com",
  "/not-a-route",
  "/check?redirect=evil",
  "/board/invalid",
  "/my#test",
])("%s 거부", (v) => expect(safeRedirect(v)).toBe("/"));
it.each([
  "/check",
  "/board/new",
  "/quiz/result",
  "/my",
  "/board/00000000-0000-0000-0000-000000000001/edit",
  "/my/attempts/00000000-0000-0000-0000-000000000001",
])("%s 허용", (v) => expect(safeRedirect(v)).toBe(v));
