import { useEffect, useId, useState } from "react";
import { useFeedback } from "../components/Feedback";
import { Icon } from "../components/Icon";
import { Button, Kicker, Logo } from "../components/ui";
import { authErrorCode, authErrorMessage, sendPasswordReset, signIn, signInWithGoogle, signUp, useAuth } from "../lib/auth";
import { useT } from "../lib/i18n";
import { navigate, pageFromPath } from "../lib/router";
import { type Page } from "../types";

export type AuthMode = "signin" | "signup" | "reset";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MIN_PASSWORD = 8;

/** Where to go after signing in: an internal page from ?next=, never an outside URL. */
export function nextPage(search = window.location.search): Page {
  const next = new URLSearchParams(search).get("next") ?? "";
  if (!next.startsWith("/") || next.startsWith("//")) return "dashboard";
  const page = pageFromPath(next);
  return page === "not-found" || page === "auth" || page === "home" || page === "onboarding" ? "dashboard" : page;
}

function modeFromSearch(): AuthMode {
  if (window.location.pathname.replace(/\/+$/, "").endsWith("/signup")) return "signup";
  const mode = new URLSearchParams(window.location.search).get("mode");
  return mode === "signup" || mode === "reset" ? mode : "signin";
}

export function Auth({ onExit }: { onExit: () => void }) {
  const t = useT();
  const { toast } = useFeedback();
  const auth = useAuth();
  const [mode, setModeState] = useState<AuthMode>(modeFromSearch);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState<"form" | "google" | null>(null);
  const [error, setError] = useState("");
  const [resetSent, setResetSent] = useState(false);
  const ids = { name: useId(), email: useId(), password: useId(), emailError: useId(), passwordError: useId(), passwordHint: useId(), error: useId() };

  // Already signed in (or just finished): continue to where the person was going.
  useEffect(() => {
    if (auth.status === "signed-in") navigate(nextPage(), { replace: true });
  }, [auth.status]);

  const setMode = (next: AuthMode) => {
    setModeState(next);
    setError("");
    setTouched({});
    setResetSent(false);
    const params = new URLSearchParams(window.location.search);
    if (next === "signin") params.delete("mode"); else params.set("mode", next);
    const query = params.toString();
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${query ? `?${query}` : ""}`);
  };

  const emailProblem = !email.trim() ? t("Enter your email address.") : !emailPattern.test(email.trim()) ? t("That doesn’t look like an email address.") : "";
  const passwordProblem = mode === "reset" ? "" : !password ? t("Enter your password.") : mode === "signup" && password.length < MIN_PASSWORD ? t("Use at least {count} characters.", { count: MIN_PASSWORD }) : "";

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setTouched({ email: true, password: true });
    if (emailProblem || passwordProblem) return;
    setBusy("form");
    setError("");
    try {
      if (mode === "reset") {
        await sendPasswordReset(email);
        setResetSent(true);
      } else if (mode === "signup") {
        await signUp(email, password, name);
        toast({ message: t("Welcome to Manasika. We sent a link to {email} to confirm your address.", { email: email.trim() }) });
      } else {
        await signIn(email, password);
      }
    } catch (caught) {
      // Don't reveal whether an email has an account when resetting a password.
      if (mode === "reset" && authErrorCode(caught) === "auth/user-not-found") setResetSent(true);
      else setError(t(authErrorMessage(caught)));
    } finally {
      setBusy(null);
    }
  };

  const google = async () => {
    setBusy("google");
    setError("");
    try {
      await signInWithGoogle();
    } catch (caught) {
      setError(t(authErrorMessage(caught)));
    } finally {
      setBusy(null);
    }
  };

  const heading = mode === "signup" ? t("Create your account") : mode === "reset" ? t("Reset your password") : t("Welcome back");
  const intro = mode === "signup"
    ? t("Keep your check-ins, reflections and creations safe, and pick up on any device.")
    : mode === "reset"
      ? t("Enter the email you signed up with and we’ll send you a link to choose a new password.")
      : t("Log in to pick up where you left off.");

  return (
    <div className="auth-page">
      <aside className="auth-aside">
        <Logo onClick={onExit} />
        <div>
          <span className="quote-mark">“</span>
          <blockquote>{t("A little space for your mind, wherever you are.")}</blockquote>
        </div>
        <ul className="auth-benefits">
          <li><Icon name="lock" size={16} /> {t("Private by default — only you can see your entries")}</li>
          <li><Icon name="spark" size={16} /> {t("Your space follows you across devices")}</li>
          <li><Icon name="heart" size={16} /> {t("Delete your account and data at any time")}</li>
        </ul>
      </aside>
      <main className="auth-main" id="main-content">
        <div className="auth-mobile-brand"><Logo onClick={onExit} /></div>
        <div className="auth-card" key={mode}>
          {auth.status === "disabled" ? (
            <>
              <span className="auth-symbol"><Icon name="lock" size={28} /></span>
              <Kicker>{t("Accounts")}</Kicker>
              <h1>{t("Accounts are coming soon")}</h1>
              <p className="auth-intro">{t("Sign-in isn’t switched on for this site yet. You can keep using Manasika as a guest — everything you save stays private in this browser.")}</p>
              <Button onClick={() => navigate(nextPage())} icon="arrow">{t("Continue as guest")}</Button>
            </>
          ) : (
            <>
              <Kicker>{mode === "signup" ? t("New here") : t("Your account")}</Kicker>
              <h1>{heading}</h1>
              <p className="auth-intro">{intro}</p>

              {resetSent ? (
                <div className="auth-success" role="status">
                  <Icon name="check" />
                  <p>{t("If there’s an account for {email}, a reset link is on its way. Check your inbox and spam folder.", { email: email.trim() })}</p>
                </div>
              ) : (
                <>
                  {mode !== "reset" && (
                    <>
                      <button type="button" className="google-btn" onClick={() => void google()} disabled={busy !== null}>
                        <GoogleMark />
                        <span>{busy === "google" ? t("Opening Google…") : t("Continue with Google")}</span>
                      </button>
                      <div className="auth-divider"><span>{t("or")}</span></div>
                    </>
                  )}
                  <form className="auth-form" onSubmit={(event) => void submit(event)} noValidate aria-describedby={error ? ids.error : undefined}>
                    {mode === "signup" && (
                      <label className="field" htmlFor={ids.name}>
                        <span>{t("What should we call you?")} <small>{t("Optional")}</small></span>
                        <input id={ids.name} value={name} onChange={(event) => setName(event.target.value)} autoComplete="nickname" maxLength={60} placeholder={t("Your preferred name")} />
                      </label>
                    )}
                    <div className="field">
                      <label htmlFor={ids.email}>{t("Email")}</label>
                      <input
                        id={ids.email}
                        type="email"
                        inputMode="email"
                        autoComplete="email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        onBlur={() => setTouched((items) => ({ ...items, email: true }))}
                        aria-invalid={touched.email && !!emailProblem}
                        aria-describedby={touched.email && emailProblem ? ids.emailError : undefined}
                      />
                      {touched.email && emailProblem && <small className="field-error" id={ids.emailError}>{emailProblem}</small>}
                    </div>
                    {mode !== "reset" && (
                      <div className="field">
                        <span className="field-label-row">
                          <label htmlFor={ids.password}>{t("Password")}</label>
                          {mode === "signin" && <button type="button" className="text-link" onClick={() => setMode("reset")}>{t("Forgot password?")}</button>}
                        </span>
                        <span className="password-input">
                          <input
                            id={ids.password}
                            type={showPassword ? "text" : "password"}
                            autoComplete={mode === "signup" ? "new-password" : "current-password"}
                            value={password}
                            onChange={(event) => setPassword(event.target.value)}
                            onBlur={() => setTouched((items) => ({ ...items, password: true }))}
                            aria-invalid={touched.password && !!passwordProblem}
                            aria-describedby={touched.password && passwordProblem ? ids.passwordError : mode === "signup" ? ids.passwordHint : undefined}
                          />
                          <button type="button" className="password-toggle" onClick={() => setShowPassword(!showPassword)} aria-pressed={showPassword} aria-label={showPassword ? t("Hide password") : t("Show password")}>
                            <Icon name={showPassword ? "eye-off" : "eye"} size={18} />
                          </button>
                        </span>
                        {touched.password && passwordProblem
                          ? <small className="field-error" id={ids.passwordError}>{passwordProblem}</small>
                          : mode === "signup" && <small className="field-hint" id={ids.passwordHint}>{t("At least {count} characters.", { count: MIN_PASSWORD })}</small>}
                      </div>
                    )}
                    {error && <p className="auth-error" role="alert" id={ids.error}><Icon name="close" size={16} /> {error}</p>}
                    <Button type="submit" disabled={busy !== null}>
                      {busy === "form"
                        ? mode === "signup" ? t("Creating your account…") : mode === "reset" ? t("Sending…") : t("Logging in…")
                        : mode === "signup" ? t("Create account") : mode === "reset" ? t("Send reset link") : t("Log in")}
                    </Button>
                  </form>
                </>
              )}

              <p className="auth-switch">
                {mode === "signin" && <>{t("New to Manasika?")} <button type="button" className="text-link" onClick={() => setMode("signup")}>{t("Create an account")}</button></>}
                {mode === "signup" && <>{t("Already have an account?")} <button type="button" className="text-link" onClick={() => setMode("signin")}>{t("Log in")}</button></>}
                {mode === "reset" && <button type="button" className="text-link" onClick={() => setMode("signin")}>{t("Back to log in")}</button>}
              </p>
              {mode === "signup" && <p className="auth-fineprint">{t("Manasika offers educational wellbeing support, not medical care. Your entries are private to your account.")}</p>}
              <div className="auth-guest">
                <button type="button" className="text-link" onClick={() => navigate(nextPage())}>{t("Continue as guest")} <Icon name="arrow" size={14} /></button>
                <small>{t("Guest data stays in this browser only.")}</small>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}

/** Google's "G" mark, as Google's sign-in branding guidelines ask. */
function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

