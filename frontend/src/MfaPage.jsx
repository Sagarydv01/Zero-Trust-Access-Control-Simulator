
import { useState } from "react";
import {
  Fingerprint,
  ShieldCheck,
  Copy,
  CheckCircle2,
  LogOut,
  KeyRound,
  LoaderCircle,
  ArrowRight,
} from "lucide-react";
import { apiRequest } from "./services/api";
import "./MfaPage.css";

export default function MfaPage({
  mode = "enroll",
  token,
  onVerified,
  onLogout,
}) {
  const [secret, setSecret] = useState("");
  const [setupStarted, setSetupStarted] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState(false);
  const [verified, setVerified] = useState(false);

  const isEnrollment = mode === "enroll";
  const canEnterCode = !isEnrollment || setupStarted;

  async function startSetup() {
    if (busy) return;

    setBusy(true);
    setError("");
    setMessage("");
    setCopied(false);

    try {
      const result = await apiRequest("/mfa/setup", {
        method: "POST",
        token,
      });

      if (!result.secret) {
        throw new Error(
          "The backend did not return an MFA secret. Please check the backend response."
        );
      }

      setSecret(result.secret);
      setSetupStarted(true);
      setMessage(
        result.message ||
          "Setup started. Add the secret to your authenticator app."
      );
    } catch (err) {
      setError(err.message || "Could not start MFA setup.");
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(event) {
    event.preventDefault();

    if (busy || verified || code.length !== 6) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const result = await apiRequest("/mfa/verify", {
        method: "POST",
        token,
        body: { code: code.trim() },
      });

      if (!result.access_token) {
        throw new Error(
          "Verification response did not contain a new access token."
        );
      }

      setVerified(true);
      setMessage(result.message || "MFA verification successful.");

      // Keep the existing App.jsx authentication flow.
      if (onVerified) {
        onVerified(result.access_token);
      }
    } catch (err) {
      setError(err.message || "Invalid code. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function copySecret() {
    if (!secret) return;

    setError("");

    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard access is unavailable.");
      }

      await navigator.clipboard.writeText(secret);
      setCopied(true);
    } catch {
      setCopied(false);
      setError(
        "Could not copy automatically. Select the secret and copy it manually."
      );
    }
  }

  function handleCodeChange(event) {
    setCode(event.target.value.replace(/\D/g, "").slice(0, 6));
    setError("");
  }

  return (
    <main className="mfa-screen">
      <section className="mfa-card" aria-labelledby="mfa-heading">
        <div className="mfa-topline">
          <div className="mfa-brand-icon">
            <ShieldCheck size={27} />
          </div>

          <span className="mfa-status-pill">
            <span className="mfa-status-dot" />
            {verified ? "VERIFIED" : "PROTECTED SETUP"}
          </span>
        </div>

        <div className="mfa-eyebrow">
          <span />
          ZERO TRUST SECURITY
        </div>

        <h1 id="mfa-heading">
          {isEnrollment ? "Set up MFA" : "Verify your identity"}
        </h1>

        <p className="mfa-intro">
          {isEnrollment
            ? "Add another layer of protection to your ZTACS account using an authenticator app."
            : "Enter the current six-digit code from your authenticator app to finish signing in."}
        </p>

        <div className="mfa-progress" aria-label="MFA setup progress">
          <div
            className={`mfa-progress-step ${
              setupStarted || !isEnrollment ? "is-complete" : "is-active"
            }`}
          >
            <span>{setupStarted || !isEnrollment ? "✓" : "1"}</span>
            <div>
              <strong>
                {isEnrollment ? "Authenticator setup" : "Identity check"}
              </strong>
              <small>
                {isEnrollment
                  ? "Prepare your authenticator"
                  : "Confirm your identity"}
              </small>
            </div>
          </div>

          <div className="mfa-progress-line" />

          <div
            className={`mfa-progress-step ${
              verified ? "is-complete" : setupStarted || !isEnrollment
                ? "is-active"
                : ""
            }`}
          >
            <span>{verified ? "✓" : "2"}</span>
            <div>
              <strong>Code verification</strong>
              <small>
                {verified ? "Verification complete" : "Enter your 6-digit code"}
              </small>
            </div>
          </div>
        </div>

        {isEnrollment && !setupStarted && !verified && (
          <div className="mfa-step-box">
            <Fingerprint size={24} />
            <div>
              <strong>Step 1: Start secure setup</strong>
              <p>
                ZTACS will request an MFA secret from the backend. You will
                enter it into your authenticator app.
              </p>
            </div>
          </div>
        )}

        {isEnrollment && setupStarted && !verified && (
          <div className="mfa-secret-box">
            <div className="mfa-secret-heading">
              <KeyRound size={19} />
              <strong>Step 1: Configure your authenticator</strong>
            </div>

            <p>
              Open your authenticator app, add a new account manually, and
              enter the secret below. Keep this secret private.
            </p>

            <code className="mfa-secret-value">
              {secret}
            </code>

            <button
              className="mfa-copy-button"
              type="button"
              onClick={copySecret}
              disabled={busy}
            >
              {copied ? <CheckCircle2 size={16} /> : <Copy size={16} />}
              {copied ? "Secret copied" : "Copy secret"}
            </button>

            <p className="mfa-small-note">
              Manual setup is used because the current backend response
              provides a secret, not a QR image.
            </p>
          </div>
        )}

        {canEnterCode && !verified && (
          <form onSubmit={verifyCode} className="mfa-form">
            <label htmlFor="mfa-code">
              {isEnrollment
                ? "Step 2: Enter the 6-digit code"
                : "Authenticator code"}
            </label>

            <p className="mfa-field-hint">
              Open your authenticator app and enter its current code.
            </p>

            <input
              id="mfa-code"
              name="mfa-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              minLength={6}
              placeholder="000000"
              value={code}
              onChange={handleCodeChange}
              aria-describedby="mfa-code-help"
              disabled={busy}
              required
            />

            <small id="mfa-code-help" className="mfa-input-help">
              {code.length}/6 digits entered
            </small>

            <button
              className="mfa-primary-button"
              type="submit"
              disabled={busy || code.length !== 6}
            >
              {busy ? (
                <>
                  <LoaderCircle className="mfa-spinner" size={17} />
                  Verifying...
                </>
              ) : (
                <>
                  Verify code
                  <ArrowRight size={17} />
                </>
              )}
            </button>
          </form>
        )}

        {isEnrollment && !setupStarted && !verified && (
          <button
            className="mfa-primary-button"
            type="button"
            onClick={startSetup}
            disabled={busy}
          >
            {busy ? (
              <>
                <LoaderCircle className="mfa-spinner" size={17} />
                Preparing setup...
              </>
            ) : (
              <>
                Start MFA setup
                <ArrowRight size={17} />
              </>
            )}
          </button>
        )}

        {verified && (
          <div className="mfa-complete-box" role="status">
            <CheckCircle2 size={23} />
            <div>
              <strong>
                {isEnrollment
                  ? "MFA verification successful"
                  : "Identity verified successfully"}
              </strong>
              <p>
                {isEnrollment
                  ? "Your code was accepted. You can now test the MFA login flow by signing out and signing in again."
                  : "Your verification request was accepted by the backend."}
              </p>
            </div>
          </div>
        )}

        {message && !verified && (
          <p className="mfa-success" role="status">
            <CheckCircle2 size={16} />
            {message}
          </p>
        )}

        {error && (
          <p className="mfa-error" role="alert">
            {error}
          </p>
        )}

        <div className="mfa-footer">
          <span>
            <ShieldCheck size={16} />
            Verification is handled by your Flask backend.
          </span>

          {onLogout && (
            <button type="button" onClick={onLogout} disabled={busy}>
              <LogOut size={14} />
              Log out
            </button>
          )}
        </div>
      </section>
    </main>
  );
}
