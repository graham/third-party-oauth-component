import { describe, expect, it } from "vitest";

import {
  getProviderApiTests,
  GOOGLE_API_TESTS,
  FATHOM_API_TESTS,
  GITHUB_API_TESTS,
  type ProviderApiTestConfigs,
} from "../src/react/apiTestConfig.js";

describe("getProviderApiTests", () => {
  it("returns built-in google tests when no configs provided", () => {
    expect(getProviderApiTests(undefined, "google")).toEqual(GOOGLE_API_TESTS);
  });

  it("returns built-in fathom tests when no configs provided", () => {
    expect(getProviderApiTests(undefined, "fathom")).toEqual(FATHOM_API_TESTS);
  });

  it("returns built-in github tests when no configs provided", () => {
    expect(getProviderApiTests(undefined, "github")).toEqual(GITHUB_API_TESTS);
  });

  it("returns empty for unknown provider with no configs", () => {
    expect(getProviderApiTests(undefined, "slack")).toEqual([]);
  });

  it("merges custom keyed url config with built-in defaults", () => {
    const configs: ProviderApiTestConfigs = {
      fathom: {
        meetings: "https://api.fathom.ai/external/v1/meetings",
      },
    };

    const result = getProviderApiTests(configs, "fathom");
    // Custom "meetings" id doesn't collide with default "fathom_list_meetings",
    // so both appear
    expect(result).toEqual([
      ...FATHOM_API_TESTS,
      {
        id: "meetings",
        name: "meetings",
        description: "GET https://api.fathom.ai/external/v1/meetings",
        method: "GET",
        url: "https://api.fathom.ai/external/v1/meetings",
      },
    ]);
  });

  it("merges custom keyed object config with built-in defaults", () => {
    const configs: ProviderApiTestConfigs = {
      google: {
        calendar: {
          name: "Calendar",
          description: "Fetch calendar events",
          url: "https://www.googleapis.com/calendar/v3/calendars/primary/events",
          requiredScopes: ["calendar.readonly"],
        },
      },
    };

    const result = getProviderApiTests(configs, "google");
    // Custom "calendar" id doesn't collide with any default google test ids,
    // so all defaults are kept and the custom test is appended
    expect(result).toEqual([
      ...GOOGLE_API_TESTS,
      {
        id: "calendar",
        name: "Calendar",
        description: "Fetch calendar events",
        method: "GET",
        url: "https://www.googleapis.com/calendar/v3/calendars/primary/events",
        requiredScopes: ["calendar.readonly"],
      },
    ]);
  });

  it("merges custom array config with built-in defaults", () => {
    const configs: ProviderApiTestConfigs = {
      google: [
        {
          id: "gmail",
          name: "Gmail Inbox",
          description: "Fetch inbox",
          method: "GET",
          url: "https://www.googleapis.com/gmail/v1/users/me/messages",
        },
      ],
    };

    const result = getProviderApiTests(configs, "google");
    // Custom "gmail" id doesn't collide with defaults, so both appear
    expect(result).toEqual([
      ...GOOGLE_API_TESTS,
      {
        id: "gmail",
        name: "Gmail Inbox",
        description: "Fetch inbox",
        method: "GET",
        url: "https://www.googleapis.com/gmail/v1/users/me/messages",
      },
    ]);
  });

  it("consumer test with same id overrides default", () => {
    const customCalendar = {
      id: "google_calendar_events",
      name: "My Custom Calendar",
      description: "Custom calendar fetch",
      method: "GET" as const,
      url: "https://example.com/custom-calendar",
    };

    const configs: ProviderApiTestConfigs = {
      google: [customCalendar],
    };

    const result = getProviderApiTests(configs, "google");

    // The default google_calendar_events should be replaced by the custom one,
    // but the other defaults (google_inbox, google_send_email) should remain
    const defaultsWithoutCalendar = GOOGLE_API_TESTS.filter(
      (t) => t.id !== "google_calendar_events",
    );
    expect(result).toEqual([...defaultsWithoutCalendar, customCalendar]);
  });
});
