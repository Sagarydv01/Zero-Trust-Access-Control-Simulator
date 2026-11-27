
import { useCallback, useEffect, useState } from "react";
import { RefreshCw, ShieldCheck, ShieldX, FileSearch } from "lucide-react";
import { apiRequest } from "./services/api";
import "./AuditLogsPage.css";

export default function AuditLogsPage({ token }) {
  const [logs, setLogs] = useState([]);
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [analysisError, setAnalysisError] = useState("");

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await apiRequest("/logs", { token });
      setLogs(Array.isArray(data.logs) ? data.logs : []);
    } catch (err) {
      setError(err.message || "Could not load audit logs.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  async function loadAnalysis() {
    setAnalysisError("");
    setAnalysis(null);

    try {
      const data = await apiRequest("/logs/analysis", { token });
      setAnalysis(data.report ?? data);
    } catch (err) {
      setAnalysisError(
        err.message || "Could not load log analysis. Admin access may be required."
      );
    }
  }

  function formatDate(value) {
    if (!value) return "—";

    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? value
      : date.toLocaleString();
  }

  function decisionClass(decision) {
    const value = String(decision || "").toUpperCase();

    if (value === "ALLOW") return "audit-allow";
    if (value === "DENY") return "audit-deny";
    if (value === "MFA") return "audit-mfa";
    return "audit-other";
  }

  return (
    <section className="audit-page">
      <div className="audit-heading">
        <div>
          <h1>Audit Logs</h1>
          <p>
            Review recorded access attempts, decisions, and denial reasons.
          </p>
        </div>

        <button
          className="audit-button"
          onClick={loadLogs}
          disabled={loading}
        >
          <RefreshCw size={16} />
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      <div className="audit-summary">
        <div className="audit-summary-card">
          <span>Total records loaded</span>
          <strong>{logs.length}</strong>
        </div>

        <div className="audit-summary-card">
          <span>Allowed</span>
          <strong>
            {logs.filter(
              (log) => String(log.decision).toUpperCase() === "ALLOW"
            ).length}
          </strong>
        </div>

        <div className="audit-summary-card">
          <span>Denied</span>
          <strong>
            {logs.filter(
              (log) => String(log.decision).toUpperCase() === "DENY"
            ).length}
          </strong>
        </div>

        <div className="audit-summary-card">
          <span>MFA decisions</span>
          <strong>
            {logs.filter(
              (log) => String(log.decision).toUpperCase() === "MFA"
            ).length}
          </strong>
        </div>
      </div>

      {error && <p className="audit-error">{error}</p>}

      <div className="audit-table-wrapper">
        <table className="audit-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Time</th>
              <th>User</th>
              <th>Resource</th>
              <th>Decision</th>
              <th>Reason</th>
              <th>IP Trusted</th>
              <th>Device Health</th>
            </tr>
          </thead>

          <tbody>
            {logs.map((log) => (
              <tr key={log.id}>
                <td>{log.id}</td>
                <td>{formatDate(log.created_at)}</td>
                <td>{log.username || "—"}</td>
                <td>{log.resource || "—"}</td>
                <td>
                  <span className={`audit-decision ${decisionClass(log.decision)}`}>
                    {log.decision || "UNKNOWN"}
                  </span>
                </td>
                <td className="audit-reason">{log.reason || "—"}</td>
                <td>
                  {log.ip_trusted === null || log.ip_trusted === undefined
                    ? "—"
                    : log.ip_trusted
                      ? "Yes"
                      : "No"}
                </td>
                <td>{log.device_health ?? "—"}</td>
              </tr>
            ))}

            {!loading && logs.length === 0 && !error && (
              <tr>
                <td colSpan="8" className="audit-empty">
                  No access logs found yet. Try accessing the protected report
                  and refresh this page.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="audit-analysis">
        <div>
          <h2>
            <FileSearch size={19} /> Log Analysis
          </h2>
          <p>
            Request the backend's analysis of recent access records.
            This endpoint is restricted to admins.
          </p>
        </div>

        <button className="audit-button" onClick={loadAnalysis}>
          <ShieldCheck size={16} />
          Analyze Logs
        </button>
      </div>

      {analysisError && (
        <p className="audit-error">
          <ShieldX size={16} /> {analysisError}
        </p>
      )}

      {analysis !== null && (
        <pre className="audit-analysis-result">
          {JSON.stringify(analysis, null, 2)}
        </pre>
      )}
    </section>
  );
}
