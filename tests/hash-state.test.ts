import { describe, expect, it } from "vitest";

import {
  buildHashState,
  parseHashState,
  type OAuthAdminHashState,
} from "../src/react/hashState.js";

describe("hashState", () => {
  it("parses provider detail state from the hash", () => {
    expect(parseHashState("#tab=providers&provider=google&view=detail")).toEqual({
      tab: "providers",
      provider: "google",
      view: "detail",
    });
  });

  it("parses connections detail state and provider filter", () => {
    expect(
      parseHashState(
        "#tab=connections&filterProvider=fathom&connectionUserId=user-1&connectionProvider=google",
      ),
    ).toEqual({
      tab: "connections",
      filterProvider: "fathom",
      connectionUserId: "user-1",
      connectionProvider: "google",
    });
  });

  it("ignores unsupported tabs and empty values", () => {
    expect(parseHashState("#tab=other&provider=&view=form")).toEqual({
      tab: "providers",
      view: "form",
    });
  });

  it("builds a stable hash from panel state", () => {
    const state: OAuthAdminHashState = {
      tab: "connections",
      filterProvider: "google",
      connectionUserId: "user-1",
      connectionProvider: "google",
    };

    expect(buildHashState(state)).toBe(
      "#tab=connections&filterProvider=google&connectionUserId=user-1&connectionProvider=google",
    );
  });

  it("round-trips supported state", () => {
    const state: OAuthAdminHashState = {
      tab: "providers",
      provider: "google",
      view: "detail",
    };

    expect(parseHashState(buildHashState(state))).toEqual(state);
  });
});
