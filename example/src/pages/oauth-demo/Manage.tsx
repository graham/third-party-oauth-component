import { useQuery, useMutation, useAction } from "convex/react";
import { useState } from "react";

import { Button } from "@/components/ui/button";

import { api } from "../../../convex/_generated/api";

export default function Manage() {
  const connections = useQuery(api.oauth.queries.listMyConnections);
  const disconnectMutation = useMutation(api.oauth.mutations.disconnect);
  const revokeAndDisconnectAction = useAction(api.oauth.publicActions.revokeAndDisconnect);

  const [selectedEmail, setSelectedEmail] = useState<string | undefined>(undefined);
  const [ambiguousDemo, setAmbiguousDemo] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [resultType, setResultType] = useState<"success" | "error" | "info">("info");
  const [loading, setLoading] = useState<string | null>(null);

  const googleConns = (connections ?? []).filter((c: any) => c.provider === "google");
  const isMultiAccount = googleConns.length > 1;

  function showResult(msg: string, type: "success" | "error" | "info") {
    setResult(msg);
    setResultType(type);
  }

  async function handleDisconnect() {
    setResult(null);
    setLoading("disconnect");
    try {
      // If ambiguous demo mode and multiple accounts, intentionally omit accountEmail
      const email = ambiguousDemo ? undefined : selectedEmail;
      await disconnectMutation({ provider: "google", accountEmail: email });
      showResult(
        "Disconnected successfully. The token record has been deleted from the database.",
        "success",
      );
      setSelectedEmail(undefined);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes("AMBIGUOUS_ACCOUNT") || msg.includes("Multiple accounts")) {
        showResult(
          `AMBIGUOUS_ACCOUNT: ${msg}\n\nThis error fires when multiple accounts are connected and no accountEmail was specified. Specify accountEmail to target a specific account.`,
          "error",
        );
      } else {
        showResult(msg, "error");
      }
    }
    setLoading(null);
  }

  async function handleRevokeAndDisconnect() {
    setResult(null);
    setLoading("revoke");
    try {
      const email = ambiguousDemo ? undefined : selectedEmail;
      const res = await revokeAndDisconnectAction({ provider: "google", accountEmail: email });
      showResult(
        `Revoked: ${res.revoked}, Deleted: ${res.deleted}\n\n` +
          (res.revoked
            ? "Token was revoked at Google's revoke endpoint and deleted locally."
            : "Deletion succeeded but revocation at the provider failed (best-effort — token was still deleted locally)."),
        res.deleted ? "success" : "error",
      );
      setSelectedEmail(undefined);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes("AMBIGUOUS_ACCOUNT") || msg.includes("Multiple accounts")) {
        showResult(
          `AMBIGUOUS_ACCOUNT: ${msg}\n\nSpecify accountEmail to target a specific account.`,
          "error",
        );
      } else {
        showResult(msg, "error");
      }
    }
    setLoading(null);
  }

  if (connections === undefined) {
    return (
      <div className="p-8">
        <div className="animate-pulse text-muted-foreground text-sm">Loading...</div>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-3xl">
      <div className="mb-6">
        <h2 className="text-xl font-semibold text-foreground">Manage Connections</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Disconnect or revoke connected accounts. When a user has multiple accounts for the same
          provider, operations require{" "}
          <code className="text-xs bg-muted px-1 py-0.5 rounded">accountEmail</code> to identify the
          target. Omitting it throws{" "}
          <code className="text-xs bg-muted px-1 py-0.5 rounded">AMBIGUOUS_ACCOUNT</code>.
        </p>
      </div>

      {googleConns.length === 0 ? (
        <div className="border border-dashed border-border rounded-lg p-8 text-center">
          <p className="text-muted-foreground text-sm">No Google account connected.</p>
          <p className="text-muted-foreground text-xs mt-1">
            Go to <strong>Connect Account</strong> to add one.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Account selector */}
          {isMultiAccount && (
            <div className="border border-border rounded-lg p-4 bg-card space-y-3">
              <h3 className="text-sm font-medium text-foreground">Account Selection</h3>
              <p className="text-xs text-muted-foreground">
                You have <strong>{googleConns.length} Google accounts</strong> connected. Select one
                to target, or use the AMBIGUOUS_ACCOUNT demo below to see what happens when{" "}
                <code className="bg-muted px-1 rounded">accountEmail</code> is omitted.
              </p>
              <select
                value={selectedEmail ?? ""}
                onChange={(e) => {
                  setSelectedEmail(e.target.value || undefined);
                  setResult(null);
                }}
                className="w-full border border-border rounded-md px-3 py-2 text-sm bg-background focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="">-- choose account --</option>
                {googleConns.map((c: any) => (
                  <option key={c.accountEmail ?? "default"} value={c.accountEmail ?? ""}>
                    {c.accountEmail ?? "(no email)"}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* AMBIGUOUS_ACCOUNT demo toggle (only relevant with multiple accounts) */}
          {isMultiAccount && (
            <div className="border border-amber-200 dark:border-amber-800 rounded-lg p-4 bg-amber-50 dark:bg-amber-950 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium text-amber-800 dark:text-amber-200">
                  AMBIGUOUS_ACCOUNT Demo
                </h3>
                <button
                  onClick={() => {
                    setAmbiguousDemo((v) => !v);
                    setResult(null);
                  }}
                  className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                    ambiguousDemo ? "bg-amber-500" : "bg-muted"
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                      ambiguousDemo ? "translate-x-4" : "translate-x-0.5"
                    }`}
                  />
                </button>
              </div>
              <p className="text-xs text-amber-700 dark:text-amber-300">
                When enabled, the disconnect/revoke calls omit{" "}
                <code className="bg-amber-100 dark:bg-amber-900 px-1 rounded">accountEmail</code>,
                triggering the <strong>AMBIGUOUS_ACCOUNT</strong> error. This shows what your
                application should handle when it forgets to specify which account to act on.
              </p>
              {ambiguousDemo && (
                <div className="bg-muted rounded p-2 text-xs font-mono text-muted-foreground">
                  oauthClient.disconnect(ctx, {"{"} userId, provider: "google"{" "}
                  <span className="text-red-500">{"// no accountEmail!"}</span> {"}"})
                  <br />
                  <span className="text-red-500">{"// throws AMBIGUOUS_ACCOUNT"}</span>
                </div>
              )}
            </div>
          )}

          {/* Disconnect */}
          <div className="border border-border rounded-lg p-4 bg-card space-y-3">
            <div>
              <h3 className="text-sm font-medium text-foreground">Disconnect</h3>
              <p className="text-xs text-muted-foreground mt-1">
                Deletes the token record from the database. Does <strong>not</strong> revoke the
                token at the provider — the access token may remain valid until it expires.
              </p>
            </div>
            <div className="bg-muted rounded p-2 text-xs font-mono text-muted-foreground">
              oauthClient.disconnect(ctx, {"{"} userId, provider: "google"
              {!ambiguousDemo && selectedEmail ? `, accountEmail: "${selectedEmail}"` : ""}
              {!ambiguousDemo && !selectedEmail && !isMultiAccount ? "" : ""}
              {" }"})
            </div>
            <Button
              onClick={handleDisconnect}
              variant="outline"
              disabled={
                loading === "disconnect" || (isMultiAccount && !selectedEmail && !ambiguousDemo)
              }
              className="w-full"
            >
              {loading === "disconnect" ? "Disconnecting..." : "Disconnect"}
            </Button>
          </div>

          {/* Revoke & Disconnect */}
          <div className="border border-border rounded-lg p-4 bg-card space-y-3">
            <div>
              <h3 className="text-sm font-medium text-foreground">Revoke & Disconnect</h3>
              <p className="text-xs text-muted-foreground mt-1">
                Calls Google's revoke endpoint (RFC 7009) to invalidate both the access and refresh
                tokens at the provider, then deletes the local token record. Best-effort: if
                revocation fails, the local record is still deleted.
              </p>
            </div>
            <div className="bg-muted rounded p-2 text-xs font-mono text-muted-foreground">
              oauthClient.revokeAndDisconnect(ctx, {"{"} userId, provider: "google"
              {!ambiguousDemo && selectedEmail ? `, accountEmail: "${selectedEmail}"` : ""} {"}"})
              <br />
              <span className="text-green-600 dark:text-green-400">
                {"// returns { revoked: boolean, deleted: boolean }"}
              </span>
            </div>
            <Button
              onClick={handleRevokeAndDisconnect}
              variant="destructive"
              disabled={
                loading === "revoke" || (isMultiAccount && !selectedEmail && !ambiguousDemo)
              }
              className="w-full"
            >
              {loading === "revoke" ? "Revoking..." : "Revoke & Disconnect"}
            </Button>
          </div>

          {/* Result display */}
          {result && (
            <div
              className={`rounded-lg p-4 border ${
                resultType === "success"
                  ? "bg-green-50 dark:bg-green-950 border-green-200 dark:border-green-800"
                  : resultType === "error"
                    ? "bg-red-50 dark:bg-red-950 border-red-200 dark:border-red-800"
                    : "bg-blue-50 dark:bg-blue-950 border-blue-200 dark:border-blue-800"
              }`}
            >
              <pre
                className={`text-xs whitespace-pre-wrap ${
                  resultType === "success"
                    ? "text-green-700 dark:text-green-300"
                    : resultType === "error"
                      ? "text-red-700 dark:text-red-300"
                      : "text-blue-700 dark:text-blue-300"
                }`}
              >
                {result}
              </pre>
            </div>
          )}

          {/* Explanation box */}
          <div className="p-4 bg-muted rounded-lg text-xs text-muted-foreground space-y-2">
            <div className="font-medium text-foreground">Disconnect vs Revoke</div>
            <div>
              <strong>Disconnect</strong> removes the token record from the database. The access
              token may still be usable at the provider until it expires (typically 1 hour for
              Google).
            </div>
            <div>
              <strong>Revoke & Disconnect</strong> also calls the provider's revoke endpoint, which
              immediately invalidates both the access and refresh tokens. Use this when a user
              explicitly wants to cut off access.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
