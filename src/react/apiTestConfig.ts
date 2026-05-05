export interface ApiTestField {
  key: string;
  label: string;
  type: "input" | "textarea";
  placeholder?: string;
  defaultValue?: string;
  required?: boolean;
}

export interface ApiTestConfig {
  id: string;
  name: string;
  description: string;
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  url: string;
  fields?: ApiTestField[];
  bodyTemplate?: string;
  bodyTransform?: string;
  extraHeaders?: Record<string, string>;
  requiredScopes?: string[];
}

export type ApiTestConfigInput =
  | string
  | (Omit<ApiTestConfig, "id" | "method" | "name" | "description"> & {
      id?: string;
      method?: ApiTestConfig["method"];
      name?: string;
      description?: string;
    });

export type ProviderApiTestConfigMap = Record<string, ApiTestConfigInput>;

export type ProviderApiTestConfigs = Record<string, ApiTestConfig[] | ProviderApiTestConfigMap>;

export function normalizeApiTests(
  tests: ApiTestConfig[] | ProviderApiTestConfigMap | undefined,
): ApiTestConfig[] {
  if (!tests) {
    return [];
  }

  if (Array.isArray(tests)) {
    return tests;
  }

  return Object.entries(tests).map(([key, value]) => {
    if (typeof value === "string") {
      return {
        id: key,
        name: key,
        description: `GET ${value}`,
        method: "GET",
        url: value,
      };
    }

    return {
      id: value.id ?? key,
      name: value.name ?? key,
      description: value.description ?? `${value.method ?? "GET"} ${value.url}`,
      method: value.method ?? "GET",
      url: value.url,
      fields: value.fields,
      bodyTemplate: value.bodyTemplate,
      bodyTransform: value.bodyTransform,
      extraHeaders: value.extraHeaders,
      requiredScopes: value.requiredScopes,
    };
  });
}

export const GOOGLE_API_TESTS: ApiTestConfig[] = [
  {
    id: "google_calendar_events",
    name: "Google Calendar",
    method: "GET",
    url: "https://www.googleapis.com/calendar/v3/calendars/primary/events?maxResults=10&timeMin={now_iso}&orderBy=startTime&singleEvents=true",
    description: "Fetch upcoming events. Requires calendar.events or calendar.readonly scope.",
  },
  {
    id: "google_inbox",
    name: "Gmail Inbox",
    method: "GET",
    url: "https://www.googleapis.com/gmail/v1/users/me/messages?maxResults=10&labelIds=INBOX",
    description: "Fetch 10 most recent inbox messages. Requires gmail.readonly scope.",
  },
  {
    id: "google_send_email",
    name: "Send Email",
    method: "POST",
    url: "https://www.googleapis.com/gmail/v1/users/me/messages/send",
    bodyTransform: "gmail_raw_email",
    description: "Send a test email via Gmail. Requires gmail.send scope.",
    fields: [
      {
        key: "sendTo",
        label: "To",
        type: "input",
        placeholder: "recipient@example.com",
        required: true,
      },
      {
        key: "sendSubject",
        label: "Subject",
        type: "input",
        defaultValue: "Test from OAuth Admin",
      },
      {
        key: "sendBody",
        label: "Body",
        type: "textarea",
        defaultValue: "This is a test email.",
      },
    ],
  },
];

export const GITHUB_API_TESTS: ApiTestConfig[] = [
  {
    id: "github_user",
    name: "GitHub User",
    method: "GET",
    url: "https://api.github.com/user",
    description: "Fetch the authenticated user's profile. Requires user scope.",
    extraHeaders: { Accept: "application/vnd.github+json" },
  },
];

export const FATHOM_API_TESTS: ApiTestConfig[] = [
  {
    id: "fathom_list_meetings",
    name: "List Meetings",
    method: "GET",
    url: "https://api.fathom.ai/external/v1/meetings",
    description: "Fetch recent meetings from Fathom AI.",
  },
];

const DEFAULT_PROVIDER_TESTS: ProviderApiTestConfigs = {
  google: GOOGLE_API_TESTS,
  github: GITHUB_API_TESTS,
  fathom: FATHOM_API_TESTS,
};

export function getProviderApiTests(
  configs: ProviderApiTestConfigs | undefined,
  provider: string,
): ApiTestConfig[] {
  const defaults = normalizeApiTests(DEFAULT_PROVIDER_TESTS[provider]);
  const custom = normalizeApiTests(configs?.[provider]);

  if (custom.length === 0) return defaults;
  if (defaults.length === 0) return custom;

  const customIds = new Set(custom.map((t) => t.id));
  const kept = defaults.filter((t) => !customIds.has(t.id));
  return [...kept, ...custom];
}
