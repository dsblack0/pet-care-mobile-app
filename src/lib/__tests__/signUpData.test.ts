import { beforeEach, describe, expect, it } from "@jest/globals";

import {
  clearSignUpDraft,
  getStagedUserProfile,
  parseAge,
  updateSignUpDraft,
} from "@/lib/signUpData";

beforeEach(() => {
  clearSignUpDraft();
});

describe("signup age", () => {
  it("accepts whole-number ages from 13 upward", () => {
    expect(parseAge(" 13 ")).toBe(13);
    expect(parseAge("42")).toBe(42);
  });

  it("rejects underage and non-integer input", () => {
    expect(parseAge("12")).toBeNull();
    expect(parseAge("18.5")).toBeNull();
    expect(parseAge("")).toBeNull();
  });

  it("requires a valid age before staging a user profile", () => {
    updateSignUpDraft({
      name: "Alex",
      email: "ALEX@example.com",
      age: "12",
    });
    expect(getStagedUserProfile()).toBeNull();

    updateSignUpDraft({ age: "26" });
    expect(getStagedUserProfile()).toMatchObject({
      name: "Alex",
      email: "alex@example.com",
      age: 26,
    });
  });
});
