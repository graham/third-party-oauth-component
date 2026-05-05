import { useQuery, useMutation, useAction } from "convex/react";
import { useState } from "react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";

import { api } from "../../convex/_generated/api";

export default function OAuthDemo() {
  const connections = useQuery(api.oauth.queries.listMyConnections);
  const getAuthUrl = useMutation(api.oauth.mutations.getAuthorizationUrl);
  const disconnectProvider = useMutation(api.oauth.mutations.disconnect);
  const fetchProfile = useAction(api.oauth.publicActions.fetchGoogleProfile);
  const revokeAndDisconnect = useAction(api.oauth.publicActions.revokeAndDisconnect);

  const [profileData, setProfileData] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<string | null>(null);

  const isGoogleConnected = connections?.some((c) => c.provider === "google");

  async function handleConnect() {
    setError(null);
    setLoading("connect");
    try {
      const url = await getAuthUrl({ provider: "google" });
      window.location.href = url;
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setLoading(null);
    }
  }

  async function handleDisconnect() {
    setError(null);
    setLoading("disconnect");
    try {
      await disconnectProvider({ provider: "google" });
      setProfileData(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
    setLoading(null);
  }

  async function handleRevokeAndDisconnect() {
    setError(null);
    setLoading("revoke");
    try {
      const result = await revokeAndDisconnect({ provider: "google" });
      if (!result.deleted) {
        setError("Failed to delete connection record");
      }
      setProfileData(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
    setLoading(null);
  }

  async function handleFetchProfile() {
    setError(null);
    setProfileData(null);
    setLoading("profile");
    try {
      const result = await fetchProfile();
      if (result.success) {
        setProfileData(result.profile as Record<string, unknown>);
      } else {
        setError(result.error ?? "Unknown error");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
    setLoading(null);
  }

  if (connections === undefined) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-muted p-4">
      <div className="w-full max-w-lg">
        <div className="bg-card border border-border rounded-lg shadow-lg p-8">
          <div className="text-center mb-6">
            <h1 className="text-2xl font-bold text-foreground mb-2">OAuth Component Demo</h1>
            <p className="text-sm text-muted-foreground">
              Connect your Google account via the third-party OAuth component
            </p>
          </div>

          <div className="space-y-4">
            {/* Connection status */}
            <div className="bg-muted rounded-lg p-4">
              <h2 className="text-sm font-medium text-muted-foreground mb-2">Google Connection</h2>
              {isGoogleConnected ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-block w-2 h-2 rounded-full bg-green-500" />
                    <span className="text-sm text-foreground">Connected</span>
                  </div>
                  {connections
                    .filter((c) => c.provider === "google")
                    .map((c) => (
                      <div key={c.provider} className="text-xs text-muted-foreground">
                        {c.accountEmail && <span>Account: {c.accountEmail}</span>}
                        {c.scope && <div className="mt-1">Scopes: {c.scope}</div>}
                      </div>
                    ))}
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="inline-block w-2 h-2 rounded-full bg-gray-400" />
                  <span className="text-sm text-muted-foreground">Not connected</span>
                </div>
              )}
            </div>

            {/* Actions */}
            {!isGoogleConnected ? (
              <Button
                onClick={handleConnect}
                size="lg"
                className="w-full"
                disabled={loading === "connect"}
              >
                {loading === "connect" ? "Redirecting..." : "Connect Google"}
              </Button>
            ) : (
              <div className="space-y-2">
                <Button
                  onClick={handleFetchProfile}
                  size="lg"
                  className="w-full"
                  disabled={loading === "profile"}
                >
                  {loading === "profile" ? "Fetching..." : "Fetch Google Profile"}
                </Button>

                <Button
                  onClick={handleDisconnect}
                  variant="outline"
                  size="lg"
                  className="w-full"
                  disabled={loading === "disconnect"}
                >
                  {loading === "disconnect" ? "Disconnecting..." : "Disconnect"}
                </Button>

                <Button
                  onClick={handleRevokeAndDisconnect}
                  variant="destructive"
                  size="lg"
                  className="w-full"
                  disabled={loading === "revoke"}
                >
                  {loading === "revoke" ? "Revoking..." : "Revoke & Disconnect"}
                </Button>
              </div>
            )}

            {/* Profile data */}
            {profileData && (
              <div className="bg-muted rounded-lg p-4">
                <h2 className="text-sm font-medium text-muted-foreground mb-2">Google Profile</h2>
                <pre className="text-xs text-foreground whitespace-pre-wrap overflow-auto max-h-64">
                  {JSON.stringify(profileData, null, 2)}
                </pre>
              </div>
            )}

            {/* Error display */}
            {error && (
              <div className="bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded-lg p-4">
                <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
              </div>
            )}

            <Link to="/">
              <Button variant="outline" size="lg" className="w-full mt-2">
                Back to Home
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
