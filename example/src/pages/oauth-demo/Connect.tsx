import { useMutation } from "convex/react";
import { useState } from "react";

import { Button } from "@/components/ui/button";

import { api } from "../../../convex/_generated/api";

type Mode = "basic" | "hint" | "shareable";

export default function Connect() {
  const getAuthorizationUrl = useMutation(api.oauth.mutations.getAuthorizationUrl);
  const generateShareableUrl = useMutation(api.oauth.mutations.generateShareableUrl);

  const [mode, setMode] = useState<Mode>("basic");
  const [loginHint, setLoginHint] = useState("");
  const [shareableUrl, setShareableUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleConnect() {
    setError(null);
    setLoading(true);
    try {
      const url = await getAuthorizationUrl({
        provider: "google",
        loginHint: mode === "hint" && loginHint ? loginHint : undefined,
      });
      window.location.href = url;
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setLoading(false);
    }
  }

  async function handleGenerateShareable() {
    setError(null);
    setShareableUrl(null);
    setCopied(false);
    setLoading(true);
    try {
      const url = await generateShareableUrl({
        provider: "google",
        loginHint: loginHint || undefined,
      });
      setShareableUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
    setLoading(false);
  }

  async function handleCopy() {
    if (!shareableUrl) return;
    await navigator.clipboard.writeText(shareableUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="p-8 max-w-3xl">
      <div className="mb-6">
        <h2 className="text-xl font-semibold text-foreground">Connect Account</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Start an OAuth authorization flow. You can connect multiple accounts for the same provider
          by using <code className="text-xs bg-muted px-1 py-0.5 rounded">loginHint</code> to target
          a specific email, or generate a URL with an extended TTL to complete the flow in a
          different browser.
        </p>
      </div>

      {/* Mode selector */}
      <div className="flex gap-2 mb-6">
        {(["basic", "hint", "shareable"] as Mode[]).map((m) => (
          <button
            key={m}
            onClick={() => {
              setMode(m);
              setShareableUrl(null);
              setError(null);
            }}
            className={`px-3 py-1.5 rounded-md text-sm transition-colors ${
              mode === m
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-foreground hover:bg-muted/80"
            }`}
          >
            {m === "basic" && "Basic"}
            {m === "hint" && "With Login Hint"}
            {m === "shareable" && "Shareable URL"}
          </button>
        ))}
      </div>

      {/* Mode: Basic */}
      {mode === "basic" && (
        <div className="border border-border rounded-lg p-5 bg-card space-y-4">
          <div>
            <h3 className="text-sm font-medium text-foreground">Standard OAuth Flow</h3>
            <p className="text-xs text-muted-foreground mt-1">
              Generates a 10-minute authorization URL and redirects the browser. The user picks
              their account at Google's consent screen. On success, the token is stored and the
              browser is redirected back to this app.
            </p>
          </div>
          <div className="bg-muted rounded p-3 text-xs font-mono text-muted-foreground">
            oauthClient.getAuthorizationUrl(ctx, {'{ userId, provider: "google" }'})
          </div>
          <Button onClick={handleConnect} disabled={loading} className="w-full">
            {loading ? "Redirecting..." : "Connect Google Account"}
          </Button>
        </div>
      )}

      {/* Mode: Login Hint */}
      {mode === "hint" && (
        <div className="border border-border rounded-lg p-5 bg-card space-y-4">
          <div>
            <h3 className="text-sm font-medium text-foreground">Connect with Login Hint</h3>
            <p className="text-xs text-muted-foreground mt-1">
              Pass a <code className="bg-muted px-1 rounded">loginHint</code> (email address) to
              pre-select or lock the Google account chooser to a specific account. This is how you
              add a second Gmail address — each connected account is stored as a separate token
              record keyed by its <code className="bg-muted px-1 rounded">accountEmail</code>.
            </p>
          </div>
          <div className="bg-muted rounded p-3 text-xs font-mono text-muted-foreground">
            oauthClient.getAuthorizationUrl(ctx, {"{"}
            <br />
            &nbsp;&nbsp;userId, provider: "google",
            <br />
            &nbsp;&nbsp;
            <span className="text-yellow-600 dark:text-yellow-400">
              loginHint: "{loginHint || "user@gmail.com"}"
            </span>
            <br />
            {"}"})
          </div>
          <div>
            <label className="text-xs font-medium text-foreground block mb-1">
              Email hint (optional)
            </label>
            <input
              type="email"
              placeholder="user@gmail.com"
              value={loginHint}
              onChange={(e) => setLoginHint(e.target.value)}
              className="w-full border border-border rounded-md px-3 py-2 text-sm bg-background focus:outline-none focus:ring-1 focus:ring-ring"
            />
            <p className="text-xs text-muted-foreground mt-1">
              Leave empty to let the user pick any account.
            </p>
          </div>
          <Button onClick={handleConnect} disabled={loading} className="w-full">
            {loading ? "Redirecting..." : "Connect Google Account"}
          </Button>
        </div>
      )}

      {/* Mode: Shareable URL */}
      {mode === "shareable" && (
        <div className="border border-border rounded-lg p-5 bg-card space-y-4">
          <div>
            <h3 className="text-sm font-medium text-foreground">Generate Shareable URL</h3>
            <p className="text-xs text-muted-foreground mt-1">
              Generates an authorization URL with a <strong>1-hour TTL</strong> (instead of the
              standard 10 minutes). The URL can be pasted into a different browser window — for
              example, a browser that is already logged in to a work Google account. The OAuth
              callback is unauthenticated, so any browser can complete the flow, and the resulting
              token is still attributed to your user.
            </p>
          </div>
          <div className="bg-muted rounded p-3 text-xs font-mono text-muted-foreground">
            oauthClient.getAuthorizationUrl(ctx, {"{"}
            <br />
            &nbsp;&nbsp;userId, provider: "google",
            <br />
            &nbsp;&nbsp;
            <span className="text-yellow-600 dark:text-yellow-400">
              loginHint: "{loginHint || "work@company.com"}",
            </span>
            <br />
            &nbsp;&nbsp;
            <span className="text-yellow-600 dark:text-yellow-400">
              stateTtlMs: SHAREABLE_STATE_TTL_MS, {"// 1 hour"}
            </span>
            <br />
            {"}"})
          </div>

          <div className="p-3 bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 rounded text-xs text-amber-700 dark:text-amber-300">
            <strong>Security note:</strong> The state token is a 256-bit random value so brute-force
            is not a concern. The risk is URL interception — use extended TTLs only when required.
            The hard cap is 24 hours.
          </div>

          <div>
            <label className="text-xs font-medium text-foreground block mb-1">
              Email hint (optional)
            </label>
            <input
              type="email"
              placeholder="work@company.com"
              value={loginHint}
              onChange={(e) => setLoginHint(e.target.value)}
              className="w-full border border-border rounded-md px-3 py-2 text-sm bg-background focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </div>

          <Button onClick={handleGenerateShareable} disabled={loading} className="w-full">
            {loading ? "Generating..." : "Generate Shareable URL"}
          </Button>

          {shareableUrl && (
            <div className="space-y-2">
              <label className="text-xs font-medium text-foreground">
                Generated URL (valid 1 hour)
              </label>
              <div className="bg-muted rounded p-3 text-xs font-mono break-all text-muted-foreground">
                {shareableUrl}
              </div>
              <Button variant="outline" size="sm" onClick={handleCopy} className="w-full">
                {copied ? "Copied!" : "Copy to Clipboard"}
              </Button>
              <p className="text-xs text-muted-foreground">
                Open this URL in any browser — even one that is not logged in to this app. The
                resulting token will be linked to your user account.
              </p>
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="mt-4 bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded-lg p-4">
          <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
        </div>
      )}
    </div>
  );
}
