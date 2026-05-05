import { useQuery } from "convex/react";

import { api } from "../../../convex/_generated/api";

function formatExpiry(expiresAt: number) {
  const diff = expiresAt - Date.now();
  if (diff <= 0) return "Expired";
  const mins = Math.floor(diff / 60_000);
  const hours = Math.floor(mins / 60);
  if (hours > 0) return `${hours}h ${mins % 60}m`;
  return `${mins}m`;
}

export default function Connections() {
  const connections = useQuery(api.oauth.queries.listMyConnections);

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
        <h2 className="text-xl font-semibold text-foreground">Connected Accounts</h2>
        <p className="text-sm text-muted-foreground mt-1">
          All OAuth accounts currently linked to your user. A user can have multiple accounts for
          the same provider — each row is a distinct token record identified by{" "}
          <code className="text-xs bg-muted px-1 py-0.5 rounded">accountEmail</code>.
        </p>
      </div>

      {/* API reference */}
      <div className="bg-muted rounded-lg p-4 mb-6 text-xs font-mono text-muted-foreground">
        <div className="font-semibold text-foreground mb-1 font-sans text-xs uppercase tracking-wide">
          API
        </div>
        oauthClient.listConnections(ctx, {"{ userId }"})<br />
        <span className="text-green-600 dark:text-green-400">
          {
            "// Returns: Array<{ provider, accountEmail?, accountId?, scope, expiresAt, connected }>"
          }
        </span>
        <br />
        <span className="text-green-600 dark:text-green-400">
          {"// Multiple entries per provider are possible (multi-account)"}
        </span>
      </div>

      {connections.length === 0 ? (
        <div className="border border-dashed border-border rounded-lg p-8 text-center">
          <p className="text-muted-foreground text-sm">No accounts connected yet.</p>
          <p className="text-muted-foreground text-xs mt-1">
            Go to <strong>Connect Account</strong> to add one.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {connections.map((conn, i) => (
            <div key={i} className="border border-border rounded-lg p-4 bg-card">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="inline-block w-2 h-2 rounded-full bg-green-500 flex-shrink-0" />
                    <span className="font-medium text-sm text-foreground capitalize">
                      {conn.provider}
                    </span>
                    {conn.accountEmail && (
                      <span className="text-xs bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-full">
                        {conn.accountEmail}
                      </span>
                    )}
                  </div>

                  <div className="mt-2 space-y-1">
                    {conn.accountId && (
                      <div className="text-xs text-muted-foreground">
                        <span className="font-medium">Provider ID:</span> {conn.accountId}
                      </div>
                    )}
                    <div className="text-xs text-muted-foreground">
                      <span className="font-medium">Scopes:</span> {conn.scope}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      <span className="font-medium">Token expires:</span>{" "}
                      <span
                        className={
                          conn.expiresAt < Date.now()
                            ? "text-red-500"
                            : "text-green-600 dark:text-green-400"
                        }
                      >
                        {formatExpiry(conn.expiresAt)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="text-xs text-muted-foreground bg-muted px-2 py-1 rounded">
                  connected
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {connections.length > 0 && (
        <div className="mt-4 p-3 bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded-lg">
          <p className="text-xs text-blue-700 dark:text-blue-300">
            <strong>Multi-account note:</strong> If you connect the same provider twice with
            different accounts (e.g. two Gmail addresses), both appear here. All operations that
            read or modify a token accept an optional{" "}
            <code className="bg-blue-100 dark:bg-blue-900 px-1 rounded">accountEmail</code>{" "}
            parameter to target a specific account.
          </p>
        </div>
      )}
    </div>
  );
}
