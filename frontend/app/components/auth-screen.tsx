"use client";

import { FormEvent, useState } from "react";
import { Icon } from "./icons";
import type { User } from "../lib/api";

type Props = { onSuccess: (user: User) => void };

export function AuthScreen({ onSuccess }: Props) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || payload.detail || "Could not sign in");
      onSuccess(payload.user);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const isSignup = mode === "signup";

  return (
    <main className="auth-page">
      <section className="auth-story" aria-label="About DocLens">
        <div className="auth-story-top">
          <a className="brand brand-light" href="/" aria-label="DocLens home">
            <span className="brand-mark"><Icon name="spark" /></span>
            <span>doclens<span className="brand-period">.</span></span>
          </a>
          <span className="story-label">YOUR DOCUMENTS, IN FOCUS</span>
        </div>
        <div className="story-copy">
          <div className="story-orbit" aria-hidden="true"><span /><span /><span /></div>
          <p className="eyebrow eyebrow-lime"><span className="eyebrow-dot" /> A clearer way to read</p>
          <h1>Big documents.<br /><em>Small questions.</em></h1>
          <p className="story-lede">Bring your PDFs into one thoughtful workspace. Find the answer, follow the source, keep the conversation going.</p>
          <div className="story-points">
            <div><span className="point-icon"><Icon name="file" /></span><span><strong>One PDF, one space</strong><small>Every conversation stays with its document.</small></span></div>
            <div><span className="point-icon"><Icon name="spark" /></span><span><strong>Answers with context</strong><small>Ask naturally. Get grounded responses.</small></span></div>
          </div>
        </div>
        <div className="auth-story-footer"><span>Made for the things you need to understand.</span><span>01 — 03</span></div>
      </section>

      <section className="auth-panel">
        <div className="auth-panel-mobile-brand">
          <a className="brand" href="/"><span className="brand-mark"><Icon name="spark" /></span><span>doclens<span className="brand-period">.</span></span></a>
        </div>
        <div className="auth-form-wrap">
          <div className="auth-heading">
            <span className="auth-kicker">{isSignup ? "START READING CLEARER" : "WELCOME BACK"}</span>
            <h2>{isSignup ? "Create your space" : "Sign in to DocLens"}</h2>
            <p>{isSignup ? "Your next great question starts with a document." : "Pick up where your documents left off."}</p>
          </div>

          <form className="auth-form" onSubmit={submit}>
            {isSignup && <label className="field-label">Full name<div className="input-wrap"><Icon name="user" /><input autoComplete="name" required value={name} onChange={(event) => setName(event.target.value)} placeholder="Jamie Parker" /></div></label>}
            <label className="field-label">Email address<div className="input-wrap"><Icon name="mail" /><input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></div></label>
            <label className="field-label">Password<div className="input-wrap"><Icon name="lock" /><input type={showPassword ? "text" : "password"} autoComplete={isSignup ? "new-password" : "current-password"} minLength={isSignup ? 8 : undefined} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder={isSignup ? "At least 8 characters" : "Enter your password"} /><button className="input-action" type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "Hide password" : "Show password"}><Icon name="eye" /></button></div></label>

            {error && <div className="form-error" role="alert">{error}</div>}
            <button className="button button-primary auth-submit" type="submit" disabled={busy}>
              {busy ? <span className="spinner" /> : null}{busy ? (isSignup ? "Creating your account…" : "Signing you in…") : (isSignup ? "Create account" : "Sign in")}
              {!busy && <Icon name="arrow" />}
            </button>
          </form>

          <div className="auth-switch">{isSignup ? "Already have an account?" : "New to DocLens?"}<button type="button" onClick={() => { setMode(isSignup ? "login" : "signup"); setError(""); }}>{isSignup ? "Sign in" : "Create an account"}</button></div>
          <div className="auth-assurance"><Icon name="lock" /><span>Your documents are private to your account.</span></div>
        </div>
        <div className="auth-panel-footer"><span>© 2025 DocLens</span><span>Read with a little more clarity.</span></div>
      </section>
    </main>
  );
}
