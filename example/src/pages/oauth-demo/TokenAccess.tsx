import { useQuery, useAction } from "convex/react";
import { useState } from "react";

import { Button } from "@/components/ui/button";

import { api } from "../../../convex/_generated/api";

function formatExpiry(expiresAt: number) {
  const diff = expiresAt - Date.now();
  if (diff <= 0) return "Expired";
  const mins = Math.floor(diff / 60_000);
  const hours = Math.floor(mins / 60);
  if (hours > 0) return `${hours}h ${mins % 60}m`;
  return `${mins}m`;
}

export default function TokenAccess() {
  const connections = useQuery(api.oauth.queries.listMyConnections);
  const getValidToken = useAction(api.oauth.publicActions.getValidToken);
  const fetchProfile = useAction(api.oauth.publicActions.fetchGoogleProfile);

  const [selectedEmail, setSelectedEmail] = useState<string | undefined>(undefined);
  const [tokenResult, setTokenResult] = useState<{
    success: boolean;
    expiresAt?: number;
    error?: string;
    errorCode?: string;
  } | null>(null);
  const [profileData, setProfileData] = useState<Record<string, unknown> | null>(null);
  const [loadingToken, setLoadingToken] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const googleConns = (connections ?? []).filter((c: any) => c.provider === "google");
  const isMultiAccount = googleConns.length > 1;

  // Token info is a reactive query that updates automatically
  const tokenInfo = useQuery(api.oauth.queries.getMyTokenInfo, {
    provider: "google",
    accountEmail: selectedEmail,
  });

  async function handleGetToken() {
    setError(null);
    setTokenResult(null);
    setLoadingToken(true);
    try {
      const result = await getValidToken({
        provider: "google",
        accountEmail: selectedEmail,
      });
      setTokenResult(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
    setLoadingToken(false);
  }

  async function handleFetchProfile() {
    setError(null);
    setProfileData(null);
    setLoadingProfile(true);
    try {
      const result = await fetchProfile({ accountEmail: selectedEmail });
      if (result.success) {
        setProfileData(result.profile as Record<string, unknown>);
      } else {
        setError(result.error ?? "Unknown error");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
    setLoadingProfile(false);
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
        <h2 className="text-xl font-semibold text-foreground">Token Access</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Retrieve a valid access token for a connected account. The library automatically refreshes
          expired tokens using the stored refresh token. When multiple accounts are connected,
          specify which one via{" "}
          <code className="text-xs bg-muted px-1 py-0.5 rounded">accountEmail</code>.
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
          {/* Account selector (only shown when multiple accounts) */}
          {isMultiAccount && (
            <div className="border border-border rounded-lg p-4 bg-card">
              <label className="text-xs font-medium text-foreground block mb-2">
                Select account
                <span className="ml-2 text-amber-600 dark:text-amber-400 font-normal">
                  (required — multiple accounts connected)
                </span>
              </label>
              <select
                value={selectedEmail ?? ""}
                onChange={(e) => {
                  setSelectedEmail(e.target.value || undefined);
                  setTokenResult(null);
                  setProfileData(null);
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
              <div className="bg-muted rounded p-2 mt-2 text-xs font-mono text-muted-foreground">
                oauthClient.getValidToken(ctx, {"{"} userId, provider: "google",{" "}
                <span className="text-yellow-600 dark:text-yellow-400">
                  accountEmail: "{selectedEmail ?? "..."}"
                </span>{" "}
                {"}"})
              </div>
            </div>
          )}

          {/* Token Info (reactive query) */}
          <div className="border border-border rounded-lg p-4 bg-card">
            <h3 className="text-sm font-medium text-foreground mb-3">
              Token Info
              <span className="ml-2 text-xs text-muted-foreground font-normal">(live query)</span>
            </h3>
            <div className="bg-muted rounded p-2 text-xs font-mono text-muted-foreground mb-3">
              oauthClient.getTokenInfo(ctx, {"{"} userId, provider: "google"
              {selectedEmail ? `, accountEmail: "${selectedEmail}"` : ""} {"}"})
            </div>
            {tokenInfo === undefined ? (
              <div className="text-xs text-muted-foreground animate-pulse">Loading...</div>
            ) : tokenInfo === null ? (
              <div className="text-xs text-muted-foreground">No token found for this account.</div>
            ) : (
              <div className="space-y-1 text-xs">
                <div>
                  <span className="text-muted-foreground">connected:</span>{" "}
                  <span className="text-green-600 dark:text-green-400">true</span>
                </div>
                {tokenInfo.accountEmail && (
                  <div>
                    <span className="text-muted-foreground">accountEmail:</span>{" "}
                    <span className="text-foreground">{tokenInfo.accountEmail}</span>
                  </div>
                )}
                <div>
                  <span className="text-muted-foreground">scope:</span>{" "}
                  <span className="text-foreground">{tokenInfo.scope}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">expiresAt:</span>{" "}
                  <span
                    className={
                      tokenInfo.expiresAt < Date.now()
                        ? "text-red-500"
                        : "text-green-600 dark:text-green-400"
                    }
                  >
                    {formatExpiry(tokenInfo.expiresAt)} (
                    {new Date(tokenInfo.expiresAt).toLocaleTimeString()})
                  </span>
                </div>
                {tokenInfo.webhookChannelId && (
                  <div>
                    <span className="text-muted-foreground">webhookChannelId:</span>{" "}
                    <span className="text-foreground">{tokenInfo.webhookChannelId}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Get Valid Token */}
          <div className="border border-border rounded-lg p-4 bg-card space-y-3">
            <div>
              <h3 className="text-sm font-medium text-foreground">Get Valid Token</h3>
              <p className="text-xs text-muted-foreground mt-1">
                Calls <code className="bg-muted px-1 rounded">getValidToken</code> which returns the
                access token, auto-refreshing it if expired. The raw token is not shown here (treat
                it as a secret), but the expiry and success status are.
              </p>
            </div>
            <div className="bg-muted rounded p-2 text-xs font-mono text-muted-foreground">
              oauthClient.getValidToken(ctx, {"{"} userId, provider: "google"
              {selectedEmail ? `, accountEmail: "${selectedEmail}"` : ""} {"}"})
            </div>
            <Button
              onClick={handleGetToken}
              disabled={loadingToken || (isMultiAccount && !selectedEmail)}
              className="w-full"
            >
              {loadingToken ? "Fetching..." : "Get Valid Token"}
            </Button>

            {tokenResult && (
              <div
                className={`rounded p-3 text-xs ${
                  tokenResult.success
                    ? "bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800"
                    : "bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800"
                }`}
              >
                {tokenResult.success ? (
                  <div className="space-y-1">
                    <div className="text-green-700 dark:text-green-300 font-medium">
                      Token retrieved successfully
                    </div>
                    <div className="text-green-600 dark:text-green-400">
                      Access token: [hidden — treat as secret]
                    </div>
                    {tokenResult.expiresAt && (
                      <div className="text-green-600 dark:text-green-400">
                        Expires: {formatExpiry(tokenResult.expiresAt)}
                      </div>
                    )}
                  </div>
                ) : (
                  <div>
                    <div className="text-red-700 dark:text-red-300 font-medium">
                      {tokenResult.errorCode}
                    </div>
                    <div className="text-red-600 dark:text-red-400 mt-1">{tokenResult.error}</div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Fetch Profile */}
          <div className="border border-border rounded-lg p-4 bg-card space-y-3">
            <div>
              <h3 className="text-sm font-medium text-foreground">Fetch Google Profile</h3>
              <p className="text-xs text-muted-foreground mt-1">
                Uses the valid token to call Google's{" "}
                <code className="bg-muted px-1 rounded">userinfo</code> endpoint and return the
                profile. Demonstrates a real API call with the managed token.
              </p>
            </div>
            <Button
              onClick={handleFetchProfile}
              disabled={loadingProfile || (isMultiAccount && !selectedEmail)}
              variant="outline"
              className="w-full"
            >
              {loadingProfile ? "Fetching..." : "Fetch Google Profile"}
            </Button>

            {profileData && (
              <div className="bg-muted rounded p-3">
                <div className="text-xs font-medium text-muted-foreground mb-2">Profile data</div>
                <pre className="text-xs text-foreground whitespace-pre-wrap overflow-auto max-h-48">
                  {JSON.stringify(profileData, null, 2)}
                </pre>
              </div>
            )}
          </div>

          {error && (
            <div className="bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded-lg p-4">
              <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
