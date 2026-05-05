import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import ConvexClientProvider from "./components/ConvexClientProvider";
import { ProtectedRoute } from "./components/ProtectedRoute";
import Admin from "./pages/Admin";
import Home from "./pages/Home";
import Connect from "./pages/oauth-demo/Connect";
import Connections from "./pages/oauth-demo/Connections";
import Manage from "./pages/oauth-demo/Manage";
import MultiAccount from "./pages/oauth-demo/MultiAccount";
import TokenAccess from "./pages/oauth-demo/TokenAccess";
import OAuthDemoLayout from "./pages/OAuthDemoLayout";
import Product from "./pages/Product";
import SignIn from "./pages/SignIn";
import SignOut from "./pages/SignOut";
import WhoAmI from "./pages/WhoAmI";

export default function App() {
  return (
    <ConvexClientProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/signin" element={<SignIn />} />
          <Route path="/signout" element={<SignOut />} />
          <Route path="/whoami" element={<WhoAmI />} />
          <Route
            path="/product/*"
            element={
              <ProtectedRoute>
                <Product />
              </ProtectedRoute>
            }
          />
          <Route
            path="/oauth-demo"
            element={
              <ProtectedRoute>
                <OAuthDemoLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/oauth-demo/connections" replace />} />
            <Route path="connections" element={<Connections />} />
            <Route path="connect" element={<Connect />} />
            <Route path="token" element={<TokenAccess />} />
            <Route path="manage" element={<Manage />} />
            <Route path="multi-account" element={<MultiAccount />} />
          </Route>
          <Route
            path="/admin"
            element={
              <ProtectedRoute>
                <Admin />
              </ProtectedRoute>
            }
          />
        </Routes>
      </BrowserRouter>
    </ConvexClientProvider>
  );
}
