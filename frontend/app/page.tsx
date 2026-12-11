"use client";

import { useCallback, useEffect, useState } from "react";
import { AuthScreen } from "./components/auth-screen";
import { Workspace } from "./components/workspace";
import { getSessions } from "./lib/api";
import type { PdfSession, User } from "./lib/api";

type AuthState = "loading" | "signed-out" | "signed-in";

export default function Home() {
  const [authState, setAuthState] = useState<AuthState>("loading");
  const [user, setUser] = useState<User | null>(null);
  const [sessions, setSessions] = useState<PdfSession[]>([]);
  const [startupError, setStartupError] = useState("");

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      try {
        const sessionResponse = await fetch("/api/auth/session", { cache: "no-store" });
        const session = await sessionResponse.json();
        if (!session.authenticated) {
          if (active) setAuthState("signed-out");
          return;
        }
        const cachedUser = window.localStorage.getItem("doclens_user");
        if (cachedUser && active) setUser(JSON.parse(cachedUser) as User);
        try {
          const result = await getSessions();
          if (active) {
            setSessions(result.sessions);
            setAuthState("signed-in");
          }
        } catch (error) {
          const requestError = error as Error & { status?: number };
          if (requestError.status === 401) {
            await fetch("/api/auth/logout", { method: "POST" });
            window.localStorage.removeItem("doclens_user");
            if (active) setAuthState("signed-out");
          } else if (active) {
            setStartupError(requestError.message);
            setAuthState("signed-in");
          }
        }
      } catch {
        if (active) {
          setStartupError("The workspace could not connect to its APIs. Check that the services are running.");
          setAuthState("signed-out");
        }
      }
    }
    void restoreSession();
    return () => { active = false; };
  }, []);

  const handleUnauthorized = useCallback(() => {
    void fetch("/api/auth/logout", { method: "POST" });
    window.localStorage.removeItem("doclens_user");
    setUser(null);
    setSessions([]);
    setAuthState("signed-out");
  }, []);

  async function handleAuthSuccess(nextUser: User) {
    setUser(nextUser);
    window.localStorage.setItem("doclens_user", JSON.stringify(nextUser));
    setStartupError("");
    try {
      const result = await getSessions();
      setSessions(result.sessions);
    } catch (error) {
      const requestError = error as Error & { status?: number };
      setStartupError(requestError.message);
      setSessions([]);
    }
    setAuthState("signed-in");
  }

  function handleLogout() {
    window.localStorage.removeItem("doclens_user");
    setUser(null);
    setSessions([]);
    setStartupError("");
    setAuthState("signed-out");
  }

  if (authState === "loading") {
    return <main className="boot-screen"><div className="boot-mark">d<span>.</span></div><span className="spinner spinner-dark" /><p>Opening your workspace…</p></main>;
  }

  if (authState === "signed-out") return <AuthScreen onSuccess={handleAuthSuccess} />;

  return <Workspace user={user} initialSessions={sessions} initialError={startupError} onLogout={handleLogout} onUnauthorized={handleUnauthorized} />;
}
