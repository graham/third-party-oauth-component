import { useConvexAuth } from "convex/react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";

const NAV_ITEMS = [
  {
    to: "/oauth-demo/connections",
    label: "Connections",
    description: "View all connected accounts",
  },
  {
    to: "/oauth-demo/connect",
    label: "Connect Account",
    description: "OAuth flow, loginHint, shareable URLs",
  },
  {
    to: "/oauth-demo/token",
    label: "Token Access",
    description: "Get tokens, fetch profile data",
  },
  {
    to: "/oauth-demo/manage",
    label: "Manage",
    description: "Disconnect, revoke, multi-account",
  },
  {
    to: "/oauth-demo/multi-account",
    label: "Multi-Account",
    description: "Link multiple accounts, test unauthenticated callback",
  },
];

export default function OAuthDemoLayout() {
  const { isAuthenticated } = useConvexAuth();
  const navigate = useNavigate();

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-muted-foreground">Please sign in to use this demo.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-background">
      {/* Sidebar */}
      <aside className="w-64 flex-shrink-0 border-r border-border bg-card flex flex-col">
        <div className="p-5 border-b border-border">
          <h1 className="text-base font-semibold text-foreground">Third-Party OAuth</h1>
          <p className="text-xs text-muted-foreground mt-0.5">Feature Explorer</p>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `block rounded-md px-3 py-2.5 transition-colors ${
                  isActive ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted"
                }`
              }
            >
              <div className="text-sm font-medium">{item.label}</div>
              <div className={`text-xs mt-0.5 ${"text-muted-foreground"}`}>{item.description}</div>
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-border space-y-1">
          <button
            onClick={() => navigate("/admin")}
            className="w-full text-left rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-muted transition-colors"
          >
            Admin Panel →
          </button>
          <button
            onClick={() => navigate("/")}
            className="w-full text-left rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-muted transition-colors"
          >
            ← Home
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}
