import { useState } from "react";
import {
  ShieldCheck,
  LockKeyhole,
  UserRound,
  Eye,
  EyeOff,
  ArrowLeft,
  CheckCircle2,
} from "lucide-react";
import { apiRequest } from "./services/api";
import "./AuthPage.css";

export default function AuthPage({ onLogin }) {
  const [mode, setMode] = useState("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const isRegistering = mode === "register";

  const [sessionNotice] = useState(() => {
    const notice = sessionStorage.getItem("ztacs_session_notice") || "";
    sessionStorage.removeItem("ztacs_session_notice");
    return notice;
  });

  function changeMode(nextMode) {
    setMode(nextMode);
    setError("");
    setSuccess("");
    setPassword("");
    setConfirmPassword("");
    setShowPassword(false);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const cleanUsername = username.trim();

    if (!cleanUsername || !password) {
      setError("Please enter your username and password.");
      return;
    }

    if (isRegistering && password !== confirmPassword) {
      setError("Passwords do not match. Please try again.");
      return;
    }

    setLoading(true);

    try {
      if (isRegistering) {
        await apiRequest("/register", {
          method: "POST",
          body: {
            username: cleanUsername,
            password,
          },
        });

        setSuccess(
          "Your account has been created successfully. You can now sign in."
        );
        setPassword("");
        setConfirmPassword("");
        setMode("login");
      } else {
        const result = await apiRequest("/login", {
          method: "POST",
          body: {
            username: cleanUsername,
            password,
          },
        });

        if (!result.access_token) {
          throw new Error(
            "Login response did not contain an access token."
          );
        }

        onLogin(
          result.access_token,
          cleanUsername,
          result.mfa_required
        );
      }
    } catch (err) {
      setError(
        err.message ||
          (isRegistering
            ? "Registration failed. Please try again."
            : "Login failed. Please try again.")
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-visual">
        <div className="auth-brand">
          <span className="auth-brand-icon">
            <ShieldCheck size={27} />
          </span>
          <div>
            <strong>ZTACS</strong>
            <span>ZERO TRUST SECURITY</span>
          </div>
        </div>

        <div className="auth-hero">
          <div className="auth-orbit">
            <div className="orbit-ring orbit-ring-one" />
            <div className="orbit-ring orbit-ring-two" />
            <div className="orbit-center">
              <ShieldCheck size={57} />
            </div>
            <span className="orbit-node node-one">
              <LockKeyhole size={20} />
            </span>
            <span className="orbit-node node-two">
              <UserRound size={20} />
            </span>
          </div>

          <p className="auth-eyebrow">IDENTITY · DEVICE · CONTEXT</p>
          <h1>
            Trust nothing.
            <br />
            Verify everything.
          </h1>
          <p className="auth-description">
            A centralized workspace for zero trust access decisions,
            device security, and continuous verification.
          </p>
        </div>

        <div className="auth-visual-footer">
          <span className="auth-live-dot" />
          Zero Trust Access Control Simulator
        </div>
      </section>

      <section className="auth-form-section">
        <div className="auth-form-container">
          <div className="auth-mobile-brand">
            <ShieldCheck size={28} /> ZTACS
          </div>

          <span className="auth-form-label">SECURE WORKSPACE</span>

          <h2>
            {isRegistering ? "Create your account" : "Welcome back"}
          </h2>

          <p className="auth-form-description">
            {isRegistering
              ? "Create an account to access the ZTACS security workspace."
              : "Sign in with your ZTACS account to continue."}
          </p>

          {sessionNotice && !isRegistering && (
            <div className="auth-session-notice" role="status">
              {sessionNotice}
            </div>
          )}

          {success && (
            <div className="auth-success" role="status">
              <CheckCircle2 size={18} />
              <span>{success}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="auth-form">
            <label htmlFor="username">Username</label>

            <div className="auth-input-wrap">
              <UserRound size={18} />
              <input
                id="username"
                name="username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                placeholder="Enter your username"
                maxLength={50}
                required
              />
            </div>

            <label htmlFor="password">Password</label>

            <div className="auth-input-wrap">
              <LockKeyhole size={18} />
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete={
                  isRegistering ? "new-password" : "current-password"
                }
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={
                  isRegistering
                    ? "Create a password"
                    : "Enter your password"
                }
                required
              />

              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword((current) => !current)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            {isRegistering && (
              <>
                <label htmlFor="confirmPassword">Confirm password</label>

                <div className="auth-input-wrap">
                  <LockKeyhole size={18} />
                  <input
                    id="confirmPassword"
                    name="confirmPassword"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(event) =>
                      setConfirmPassword(event.target.value)
                    }
                    placeholder="Enter your password again"
                    required
                  />
                </div>
              </>
            )}

            {error && (
              <div className="auth-error" role="alert">
                {error}
              </div>
            )}

            <button
              className="auth-submit"
              type="submit"
              disabled={loading}
            >
              {loading
                ? isRegistering
                  ? "Creating account..."
                  : "Signing in..."
                : isRegistering
                  ? "Create account"
                  : "Sign in securely"}
            </button>
          </form>

          <div className="auth-mode-switch">
            {isRegistering ? (
              <>
                <span>Already have an account?</span>
                <button
                  type="button"
                  onClick={() => changeMode("login")}
                >
                  Sign in
                </button>
              </>
            ) : (
              <>
                <span>New to ZTACS?</span>
                <button
                  type="button"
                  onClick={() => changeMode("register")}
                >
                  Create account
                </button>
              </>
            )}
          </div>

          <div className="auth-security-note">
            <ShieldCheck size={17} />
            <span>
              Protected by role-based access and MFA verification.
            </span>
          </div>

          {isRegistering && (
            <button
              type="button"
              className="auth-back-button"
              onClick={() => changeMode("login")}
            >
              <ArrowLeft size={15} /> Back to sign in
            </button>
          )}

          <p className="auth-disclaimer">
            ZTACS · Zero Trust Access Control Simulator
          </p>
        </div>
      </section>
    </main>
  );
}
