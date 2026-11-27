import { useCallback, useEffect, useState } from "react";
import { Activity, Laptop, Plus, RefreshCw, ShieldCheck, X } from "lucide-react";
import { apiRequest } from "./services/api";
import "./DevicesPage.css";

const initialForm = {
  device_name: "",
  os_name: "Windows",
  os_version: "",
  patch_level: "",
  compliance_status: "compliant",
};

function getDeviceList(result) {
  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.devices)) return result.devices;
  if (Array.isArray(result?.data)) return result.data;
  if (Array.isArray(result?.items)) return result.items;
  return [];
}

function statusLabel(value) {
  if (!value) return "Unknown";
  return String(value).replaceAll("_", " ").replace(/^\w/, (letter) => letter.toUpperCase());
}

export default function DevicesPage({ token }) {
  const [devices, setDevices] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadDevices = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await apiRequest("/devices", { token });
      setDevices(getDeviceList(result));
    } catch (err) {
      setError(err.message || "Could not load devices.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadDevices();
  }, [loadDevices]);

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function handleRegister(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");

    try {
      const result = await apiRequest("/devices", {
        method: "POST",
        token,
        body: {
          device_name: form.device_name.trim(),
          os_name: form.os_name.trim(),
          os_version: form.os_version.trim(),
          patch_level: form.patch_level.trim(),
          compliance_status: form.compliance_status,
        },
      });
      setNotice(result.message || "Device registered successfully.");
      setForm(initialForm);
      setShowForm(false);
      await loadDevices();
    } catch (err) {
      setError(err.message || "Device registration failed.");
    } finally {
      setSaving(false);
    }
  }

  const healthyCount = devices.filter((device) => {
    const status = String(device.compliance_status || "").toLowerCase();

    const score =
      device.health_score === null ||
      device.health_score === undefined
        ? null
        : Number(device.health_score);

    return (
      status === "compliant" &&
      (score === null || (Number.isFinite(score) && score >= 70))
    );
  }).length;

  return (
    <section className="devices-page">
      <div className="devices-heading">
        <div>
          <p className="devices-eyebrow">ZERO TRUST INVENTORY</p>
          <h1>Devices</h1>
          <p className="devices-subtitle">Register endpoints and review their security health.</p>
        </div>
        <div className="devices-actions">
          <button className="devices-button devices-button-secondary" onClick={loadDevices} disabled={loading}>
            <RefreshCw size={16} className={loading ? "devices-spin" : ""} /> Refresh
          </button>
          <button className="devices-button devices-button-primary" onClick={() => { setShowForm((value) => !value); setError(""); setNotice(""); }}>
            {showForm ? <X size={16} /> : <Plus size={16} />}
            {showForm ? "Close form" : "Register device"}
          </button>
        </div>
      </div>

      {error && <div className="devices-alert devices-alert-error" role="alert">{error}</div>}
      {notice && <div className="devices-alert devices-alert-success" role="status">{notice}</div>}

      {showForm && (
        <form className="device-form-card" onSubmit={handleRegister}>
          <div className="device-form-heading">
            <div className="device-icon-box"><Laptop size={20} /></div>
            <div><h2>Register a device</h2><p>Enter the endpoint details to save it to the backend.</p></div>
          </div>
          <div className="device-form-grid">
            <label>Device name<input name="device_name" value={form.device_name} onChange={updateField} placeholder="e.g. Sagar-Laptop" required maxLength={100} /></label>
            <label>Operating system
              <select name="os_name" value={form.os_name} onChange={updateField} required>
                <option>Windows</option><option>Linux</option><option>macOS</option><option>Android</option><option>iOS</option><option>Other</option>
              </select>
            </label>
            <label>OS version<input name="os_version" value={form.os_version} onChange={updateField} placeholder="e.g. Windows 11 25H2" required maxLength={100} /></label>
            <label>Patch level<input name="patch_level" value={form.patch_level} onChange={updateField} placeholder="e.g. 2026-10" required maxLength={100} /></label>
            <label>Compliance status
              <select name="compliance_status" value={form.compliance_status} onChange={updateField}>
                <option value="compliant">Compliant</option><option value="non_compliant">Non-compliant</option><option value="unknown">Unknown</option>
              </select>
            </label>
          </div>
          <div className="device-form-footer">
            <span>Required fields must be completed before submitting.</span>
            <button className="devices-button devices-button-primary" type="submit" disabled={saving}>
              {saving ? "Registering..." : "Save device"}
            </button>
          </div>
        </form>
      )}

      <div className="device-stats-grid">
        <div className="device-stat-card"><span className="device-stat-icon"><Laptop size={19} /></span><div><p>Registered devices</p><strong>{loading ? "—" : devices.length}</strong></div></div>
        <div className="device-stat-card"><span className="device-stat-icon device-stat-green"><ShieldCheck size={19} /></span><div><p>Healthy / compliant</p><strong>{loading ? "—" : healthyCount}</strong></div></div>
        <div className="device-stat-card"><span className="device-stat-icon device-stat-purple"><Activity size={19} /></span><div><p>Needs review</p><strong>{loading ? "—" : Math.max(0, devices.length - healthyCount)}</strong></div></div>
      </div>

      <div className="device-table-card">
        <div className="device-table-heading"><div><h2>Registered endpoints</h2><p>Device information retrieved from the Flask API.</p></div><span className="device-live-label"><span /> Live API</span></div>
        {loading ? (
          <div className="device-empty-state">Loading devices from backend...</div>
        ) : devices.length === 0 ? (
          <div className="device-empty-state"><Laptop size={28} /><strong>No devices found</strong><p>Register your first device to see it listed here.</p></div>
        ) : (
          <div className="device-table-wrap">
            <table className="device-table">
              <thead><tr><th>Device</th><th>Operating system</th><th>Version</th><th>Patch level</th><th>Compliance</th><th>Health score</th></tr></thead>
              <tbody>
                {devices.map((device, index) => {
                  const status = String(device.compliance_status || "unknown").toLowerCase();
                  const score = device.health_score;
                  return (
                    <tr key={device.device_id ?? device.id ?? `${device.device_name || "device"}-${index}`}>
                      <td><div className="device-name-cell"><span className="device-row-icon"><Laptop size={17} /></span><div><strong>{device.device_name || "Unnamed device"}</strong><small>ID: {device.device_id ?? device.id ?? "—"}</small></div></div></td>
                      <td>{device.os_name || "—"}</td><td>{device.os_version || "—"}</td><td>{device.patch_level || "—"}</td>
                      <td><span className={`device-status-pill ${status === "compliant" ? "is-compliant" : status === "non_compliant" ? "is-noncompliant" : "is-unknown"}`}>{statusLabel(status)}</span></td>
                      <td><div className="device-health-cell"><strong>{score === null || score === undefined ? "—" : score}</strong>{score !== null && score !== undefined && <span className="device-health-track"><span style={{ width: `${Math.max(0, Math.min(100, Number(score) || 0))}%` }} /></span>}</div></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <p className="devices-footnote">Health and compliance values are supplied by your ZTACS backend; they are not generated by this page.</p>
    </section>
  );
}
