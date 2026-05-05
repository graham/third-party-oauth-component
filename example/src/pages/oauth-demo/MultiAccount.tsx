import { useMutation, useQuery } from "convex/react";
import { useState } from "react";

import { Button } from "@/components/ui/button";

import { api } from "../../../convex/_generated/api";

function AccountList({
  accounts,
}: {
  accounts: { provider: string; accountEmail?: string; accountId?: string; expiresAt: number }[];
}) {
  if (accounts.length === 0) {
    return (
      <div className="text-xs text-muted-foreground italic">
        No accounts linked yet. Use the sections below to add one.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {accounts.map((a, i) => (
        <div
          key={i}
          className="flex items-center gap-3 text-xs bg-background border border-border rounded px-3 py-2"
        >
          <span className="w-2 h-2 rounded-full bg-green-500 flex-shrink-0" />
          <span className="font-medium text-foreground">{a.accountEmail ?? "(no email)"}</span>
          {a.accountId && (
            <span className="text-muted-foreground ml-auto font-mono">
              {a.accountId.slice(0, 10)}…
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

export default function MultiAccount() {
  const connections = useQuery(api.oauth.queries.listMyConnections);
  const getAuthorizationUrl = useMutation(api.oauth.mutations.getAuthorizationUrl);
  const generateShareableUrl = useMutation(api.oauth.mutations.generateShareableUrl);

  // "Link in this browser" state
  const [thisHint, setThisHint] = useState("");
  const [thisLoading, setThisLoading] = useState(false);
  const [thisError, setThisError] = useState<string | null>(null);

  // "Link from another browser" state
  const [otherHint, setOtherHint] = useState("");
  const [shareableUrl, setShareableUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [otherLoading, setOtherLoading] = useState(false);
  const [otherError, setOtherError] = useState<string | null>(null);

  const googleConns = (connections ?? []).filter((c: any) => c.provider === "google");

  async function handleLinkThisBrowser() {
    setThisError(null);
    setThisLoading(true);
    try {
      const url = await getAuthorizationUrl({
        provider: "google",
        loginHint: thisHint || undefined,
      });
      window.location.href = url;
    } catch (err) {
      setThisError(err instanceof Error ? err.message : String(err));
      setThisLoading(false);
    }
  }

  async function handleGenerateShareable() {
    setOtherError(null);
    setShareableUrl(null);
    setCopied(false);
    setOtherLoading(true);
    try {
      const url = await generateShareableUrl({
        provider: "google",
        loginHint: otherHint || undefined,
      });
      setShareableUrl(url);
    } catch (err) {
      setOtherError(err instanceof Error ? err.message : String(err));
    }
    setOtherLoading(false);
  }

  async function handleCopy() {
    if (!shareableUrl) return;
    await navigator.clipboard.writeText(shareableUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="p-8 max-w-3xl space-y-8">
      <div>
        <h2 className="text-xl font-semibold text-foreground">Multi-Account</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Link multiple Google accounts to the same user. Each account is stored as a separate token
          record keyed by <code className="text-xs bg-muted px-1 py-0.5 rounded">accountEmail</code>
          . All other operations (
          <code className="text-xs bg-muted px-1 py-0.5 rounded">getValidToken</code>,{" "}
          <code className="text-xs bg-muted px-1 py-0.5 rounded">disconnect</code>, etc.) accept an
          optional <code className="text-xs bg-muted px-1 py-0.5 rounded">accountEmail</code> to
          target a specific account.
        </p>
      </div>

      {/* Live account list */}
      <div className="border border-border rounded-lg p-5 bg-card space-y-3">
        <div className="flex items-baseline justify-between">
          <h3 className="text-sm font-medium text-foreground">Linked Google Accounts</h3>
          <span className="text-xs text-muted-foreground">
            {connections === undefined
              ? "loading…"
              : `${googleConns.length} account${googleConns.length !== 1 ? "s" : ""}`}
          </span>
        </div>
        <p className="text-xs text-muted-foreground">
          This list is a live Convex query — it updates in real time as accounts are added or
          removed, including when a second browser completes the OAuth flow via the shareable URL
          below.
        </p>
        {connections === undefined ? (
          <div className="text-xs text-muted-foreground animate-pulse">Loading…</div>
        ) : (
          <AccountList accounts={googleConns} />
        )}
      </div>

      {/* Link in this browser */}
      <div className="border border-border rounded-lg p-5 bg-card space-y-4">
        <div>
          <h3 className="text-sm font-medium text-foreground">Link in This Browser</h3>
          <p className="text-xs text-muted-foreground mt-1">
            Redirects this browser to Google's consent screen. Use when this browser is already
            signed in to the Google account you want to add. Provide a login hint to skip the
            account chooser.
          </p>
        </div>

        <div className="bg-muted rounded p-3 text-xs font-mono text-muted-foreground">
          oauthClient.getAuthorizationUrl(ctx, {"{"}
          <br />
          &nbsp;&nbsp;userId, provider: "google",
          <br />
          &nbsp;&nbsp;
          <span className="text-yellow-600 dark:text-yellow-400">
            loginHint: "{thisHint || "second@gmail.com"}"
          </span>
          <br />
          {"}"})
        </div>

        <div>
          <label className="text-xs font-medium text-foreground block mb-1">
            Login hint <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <input
            type="email"
            placeholder="second@gmail.com"
            value={thisHint}
            onChange={(e) => setThisHint(e.target.value)}
            className="w-full border border-border rounded-md px-3 py-2 text-sm bg-background focus:outline-none focus:ring-1 focus:ring-ring"
          />
        </div>

        <Button onClick={handleLinkThisBrowser} disabled={thisLoading} className="w-full">
          {thisLoading ? "Redirecting…" : "Link Account in This Browser"}
        </Button>

        {thisError && (
          <div className="bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded p-3 text-xs text-red-700 dark:text-red-300">
            {thisError}
          </div>
        )}
      </div>

      {/* Link from another browser */}
      <div className="border border-border rounded-lg p-5 bg-card space-y-4">
        <div>
          <h3 className="text-sm font-medium text-foreground">Link from Another Browser</h3>
          <p className="text-xs text-muted-foreground mt-1">
            Generates a 1-hour authorization URL to be opened in a different browser — for example,
            a browser signed in to a work Google account, or a private/incognito window.
          </p>
        </div>

        {/* Callback auth explainer — the core of what the user wants to test */}
        <div className="bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded-lg p-4 space-y-2 text-xs">
          <div className="font-medium text-blue-800 dark:text-blue-200">
            How the unauthenticated callback works
          </div>
          <p className="text-blue-700 dark:text-blue-300">
            The <code className="bg-blue-100 dark:bg-blue-900 px-1 rounded">/oauth/callback</code>{" "}
            HTTP route registered by{" "}
            <code className="bg-blue-100 dark:bg-blue-900 px-1 rounded">
              oauthClient.registerRoutes(http)
            </code>{" "}
            is a <strong>public Convex HTTP action</strong> — it requires no session cookie or JWT.
            Any browser can land on it.
          </p>
          <p className="text-blue-700 dark:text-blue-300">
            When Google redirects to the callback with{" "}
            <code className="bg-blue-100 dark:bg-blue-900 px-1 rounded">?code=…&state=…</code>, the
            handler looks up the{" "}
            <code className="bg-blue-100 dark:bg-blue-900 px-1 rounded">state</code> value in the{" "}
            <code className="bg-blue-100 dark:bg-blue-900 px-1 rounded">oauthStates</code> table.
            That record was written when you clicked "Generate Link" above and contains your{" "}
            <code className="bg-blue-100 dark:bg-blue-900 px-1 rounded">userId</code>. The token is
            therefore stored under your account regardless of which browser completed the flow.
          </p>
          <p className="text-blue-700 dark:text-blue-300">
            To test: generate a link below, open it in a private window or a different browser
            profile (one that has never authenticated with this app), complete the Google sign-in,
            and watch the <strong>Linked Google Accounts</strong> list above update automatically.
          </p>
        </div>

        <div className="bg-muted rounded p-3 text-xs font-mono text-muted-foreground">
          <span className="text-green-600 dark:text-green-400">
            {"// SHAREABLE_STATE_TTL_MS = 1 hour"}
          </span>
          <br />
          oauthClient.getAuthorizationUrl(ctx, {"{"}
          <br />
          &nbsp;&nbsp;userId, provider: "google",
          <br />
          &nbsp;&nbsp;
          <span className="text-yellow-600 dark:text-yellow-400">
            loginHint: "{otherHint || "work@company.com"}",
          </span>
          <br />
          &nbsp;&nbsp;
          <span className="text-yellow-600 dark:text-yellow-400">
            stateTtlMs: SHAREABLE_STATE_TTL_MS,
          </span>
          <br />
          {"}"})
        </div>

        <div>
          <label className="text-xs font-medium text-foreground block mb-1">
            Login hint{" "}
            <span className="font-normal text-muted-foreground">
              (optional — pre-selects the Google account)
            </span>
          </label>
          <input
            type="email"
            placeholder="work@company.com"
            value={otherHint}
            onChange={(e) => {
              setOtherHint(e.target.value);
              setShareableUrl(null);
            }}
            className="w-full border border-border rounded-md px-3 py-2 text-sm bg-background focus:outline-none focus:ring-1 focus:ring-ring"
          />
        </div>

        <Button
          onClick={handleGenerateShareable}
          disabled={otherLoading}
          variant="outline"
          className="w-full"
        >
          {otherLoading ? "Generating…" : "Generate Link"}
        </Button>

        {shareableUrl && (
          <div className="space-y-3">
            <div>
              <label className="text-xs font-medium text-foreground block mb-1">
                Authorization link{" "}
                <span className="font-normal text-muted-foreground">(valid 1 hour)</span>
              </label>
              <div className="bg-muted rounded p-3 text-xs font-mono break-all text-muted-foreground leading-relaxed">
                {shareableUrl}
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={handleCopy} className="w-full">
              {copied ? "Copied!" : "Copy to Clipboard"}
            </Button>
            <div className="p-3 bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 rounded text-xs text-green-700 dark:text-green-300 space-y-1">
              <div className="font-medium">Next steps to test:</div>
              <ol className="list-decimal list-inside space-y-0.5">
                <li>Copy the link above</li>
                <li>Open a private/incognito window, or a different browser profile</li>
                <li>Paste the link and complete Google sign-in</li>
                <li>
                  The browser will be redirected to this app's callback, which requires no session —
                  then redirected to the Connections page
                </li>
                <li>
                  Return here and watch the <strong>Linked Google Accounts</strong> list update with
                  the new account
                </li>
              </ol>
            </div>
          </div>
        )}

        {otherError && (
          <div className="bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded p-3 text-xs text-red-700 dark:text-red-300">
            {otherError}
          </div>
        )}
      </div>
    </div>
  );
}
