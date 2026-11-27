
import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Fingerprint,
  LockKeyhole,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
} from "lucide-react";
import { apiRequest } from "./services/api";
import "./AccessControlPage.css";

function extractDevices(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.devices)) return payload.devices;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.items)) return payload.items;
  return [];
}

function decisionText(value) {
  const text = String(value || "").toUpperCase();

  if (
    ["ALLOW", "MFA", "DENY", "MFA_SETUP_REQUIRED"].includes(text)
  ) {
    return text;
  }

  return "ERROR";
}

const RESOURCE_OPTIONS = [
  { value: "protected-report", label: "Protected Report" },
  { value: "admin-dashboard", label: "Admin Dashboard" },
  { value: "user-dashboard", label: "User Dashboard" },
  { value: "audit-logs", label: "Audit Logs" },
  { value: "security-settings", label: "Security Settings" },
];

export default function AccessControlPage({
  token,
  onMfaRequired,
  onMfaSetupRequired,
}) {
  const [devices, setDevices] = useState([]);
  const [resource, setResource] = useState("protected-report");
  const [deviceId, setDeviceId] = useState("");
  const [latitude, setLatitude] = useState("28.6139");
  const [longitude, setLongitude] = useState("77.209");
  const [useCurrentLocation, setUseCurrentLocation] = useState(false);
  const [locationMessage, setLocationMessage] = useState("");

  const [loadingDevices, setLoadingDevices] = useState(true);
  const [busyAction, setBusyAction] = useState("");
  const [deviceError, setDeviceError] = useState("");
  const [result, setResult] = useState(null);
  const [requestError, setRequestError] = useState("");

  const loadDevices = useCallback(async () => {
    setLoadingDevices(true);
    setDeviceError("");

    try {
      const payload = await apiRequest("/devices", { token });
      const list = extractDevices(payload);

      setDevices(list);

      setDeviceId((current) => {
        if (
          current &&
          list.some(
            (item) =>
              String(item.device_id ?? item.id) === current
          )
        ) {
          return current;
        }

        const first = list[0];
        const id = first?.device_id ?? first?.id;

        return id === undefined || id === null
          ? current
          : String(id);
      });
    } catch (error) {
      setDeviceError(
        error.message ||
          "Could not load devices. You can enter a device ID manually."
      );
    } finally {
      setLoadingDevices(false);
    }
  }, [token]);

  useEffect(() => {
    loadDevices();
  }, [loadDevices]);

  function handleMfaChallenge(body) {
    const decision = String(
      body?.decision || ""
    ).toUpperCase();

    const errorCode = String(
      body?.error || body?.code || ""
    ).toUpperCase();

    if (
      decision === "MFA_SETUP_REQUIRED" ||
      errorCode === "MFA_SETUP_REQUIRED"
    ) {
      onMfaSetupRequired?.();
      return true;
    }

    if (
      decision === "MFA" ||
      errorCode === "MFA_REQUIRED"
    ) {
      onMfaRequired?.();
      return true;
    }

    return false;
  }

  function getCurrentLocation() {
    setLocationMessage("");

    if (!navigator.geolocation) {
      setLocationMessage(
        "This browser does not support location detection."
      );
      return;
    }

    setLocationMessage(
      "Requesting browser location permission..."
    );

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLatitude(String(position.coords.latitude));
        setLongitude(String(position.coords.longitude));
        setUseCurrentLocation(true);
        setLocationMessage(
          "Location detected. Coordinates are ready to use."
        );
      },
      (error) => {
        setLocationMessage(
          error.code === 1
            ? "Location permission was denied. Enter coordinates manually."
            : "Could not detect location. Enter coordinates manually."
        );
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  }

  async function submitAccessRequest(endpoint, action) {
    const numericDeviceId = Number(deviceId);
    const numericLatitude = Number(latitude);
    const numericLongitude = Number(longitude);

    if (
      !deviceId ||
      !Number.isInteger(numericDeviceId) ||
      numericDeviceId < 1
    ) {
      setRequestError(
        "Choose a registered device or enter a valid positive device ID."
      );
      setResult(null);
      return;
    }

    if (
      latitude.trim() === "" ||
      longitude.trim() === "" ||
      !Number.isFinite(numericLatitude) ||
      !Number.isFinite(numericLongitude) ||
      numericLatitude < -90 ||
      numericLatitude > 90 ||
      numericLongitude < -180 ||
      numericLongitude > 180
    ) {
      setRequestError(
        "Enter valid latitude (-90 to 90) and longitude (-180 to 180)."
      );
      setResult(null);
      return;
    }

    setBusyAction(action);
    setRequestError("");
    setResult(null);

    try {
      const payload = await apiRequest(endpoint, {
        method: "POST",
        token,
        body: {
          device_id: numericDeviceId,
          latitude: numericLatitude,
          longitude: numericLongitude,
          resource,
        },
      });

      const normalizedDecision = decisionText(payload?.decision);

      setResult({
        ...payload,
        decision: normalizedDecision,
        message:
          payload?.message ||
          payload?.msg ||
          "Backend returned a decision.",
        httpStatus: 200,
        action,
      });

      if (
        normalizedDecision === "MFA" ||
        normalizedDecision === "MFA_SETUP_REQUIRED"
      ) {
        handleMfaChallenge(payload);
      }
    } catch (error) {
      const body = error.data || {};

      const normalizedDecision = decisionText(body.decision);

      setResult({
        ...body,
        decision: normalizedDecision,
        message:
          body.message ||
          body.msg ||
          error.message ||
          "The request could not be completed.",
        reason: body.reason || "",
        httpStatus: error.status || null,
        action,
      });

      const handledMfa = handleMfaChallenge(body);

      if (!handledMfa) {
        setRequestError(
          body.message ||
            body.msg ||
            error.message ||
            "The request could not be completed."
        );
      }
    } finally {
      setBusyAction("");
    }
  }

  const selectedDevice = devices.find(
    (item) =>
      String(item.device_id ?? item.id) === String(deviceId)
  );

  const decision = result?.decision || "";

  const DecisionIcon =
    decision === "ALLOW"
      ? ShieldCheck
      : decision === "MFA"
        ? Fingerprint
        : decision === "DENY"
          ? ShieldX
          : ShieldAlert;

  const resourceData = result?.resource_data || result?.report;

  return (
    <section className="access-page">
      <header className="access-heading">
        <div>
          <p className="access-eyebrow">
            POLICY DECISION POINT
          </p>
          <h1>Access Control</h1>
          <p className="access-subtitle">
            Send a real access request to Flask and inspect
            the Zero Trust decision.
          </p>
        </div>

        <button
          className="access-button access-button-light"
          type="button"
          onClick={loadDevices}
          disabled={loadingDevices}
        >
          <RefreshCw
            size={16}
            className={loadingDevices ? "access-spin" : ""}
          />
          Refresh devices
        </button>
      </header>

      <div className="access-explainer">
        <div className="access-explainer-icon">
          <Activity size={21} />
        </div>
        <div>
          <strong>What is being checked?</strong>
          <p>
            The backend evaluates the logged-in user's
            permissions, registered device, context and
            MFA status according to your configured policies.
          </p>
        </div>
      </div>

      {deviceError && (
        <div className="access-alert access-alert-warning">
          Could not load the device list: {deviceError}
        </div>
      )}

      {requestError && (
        <div className="access-alert access-alert-error" role="alert">
          {requestError}
        </div>
      )}

      <div className="access-workspace">
        <form
          className="access-form-card"
          onSubmit={(event) => {
            event.preventDefault();
            submitAccessRequest("/resource/access", "resource");
          }}
        >
          <div className="access-card-heading">
            <span className="access-icon-box">
              <LockKeyhole size={20} />
            </span>
            <div>
              <h2>Request protected resource</h2>
              <p>
                Select a resource and test whether the current
                context meets its access policy.
              </p>
            </div>
          </div>

          <label className="access-field">
            Select protected resource
            <select
              value={resource}
              onChange={(event) => {
                setResource(event.target.value);
                setResult(null);
                setRequestError("");
              }}
            >
              {RESOURCE_OPTIONS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>

          <label className="access-field">
            Registered device
            <select
              value={deviceId}
              onChange={(event) => setDeviceId(event.target.value)}
              disabled={loadingDevices && devices.length === 0}
            >
              <option value="">
                {loadingDevices
                  ? "Loading devices..."
                  : "Select a device"}
              </option>

              {devices.map((device, index) => {
                const id = device.device_id ?? device.id;

                if (id === undefined || id === null) {
                  return null;
                }

                return (
                  <option key={id} value={String(id)}>
                    {device.device_name || `Device ${index + 1}`}{" "}
                    (ID: {id})
                  </option>
                );
              })}
            </select>
          </label>

          <label className="access-field">
            Device ID (manual entry)
            <input
              inputMode="numeric"
              value={deviceId}
              onChange={(event) =>
                setDeviceId(event.target.value.replace(/\D/g, ""))
              }
              placeholder="e.g. 1"
            />
          </label>

          {selectedDevice && (
            <div className="access-device-summary">
              <span>Selected device health</span>
              <strong>
                {selectedDevice.health_score ?? "Not provided"}
              </strong>
              <span>
                Compliance:{" "}
                {String(
                  selectedDevice.compliance_status || "unknown"
                ).replaceAll("_", " ")}
              </span>
            </div>
          )}

          <div className="access-field-grid">
            <label className="access-field">
              Latitude
              <input
                type="number"
                step="any"
                min="-90"
                max="90"
                value={latitude}
                onChange={(event) => {
                  setLatitude(event.target.value);
                  setUseCurrentLocation(false);
                }}
                placeholder="e.g. 28.6139"
                required
              />
            </label>

            <label className="access-field">
              Longitude
              <input
                type="number"
                step="any"
                min="-180"
                max="180"
                value={longitude}
                onChange={(event) => {
                  setLongitude(event.target.value);
                  setUseCurrentLocation(false);
                }}
                placeholder="e.g. 77.209"
                required
              />
            </label>
          </div>

          <button
            className="access-button access-button-light"
            type="button"
            onClick={getCurrentLocation}
            disabled={Boolean(busyAction)}
          >
            Use my current location
          </button>

          {locationMessage && (
            <p className="access-help" role="status">
              {locationMessage}
            </p>
          )}

          <p className="access-help">
            The backend compares the submitted coordinates
            with its configured office location and radius.
            {useCurrentLocation
              ? " Browser location coordinates are selected."
              : " You can use the default office coordinates for testing."}
          </p>

          <button
            className="access-button access-button-primary"
            type="submit"
            disabled={Boolean(busyAction)}
          >
            {busyAction === "resource"
              ? "Checking policy..."
              : "Request resource access"}
          </button>
        </form>

        <aside className="access-result-card">
          <div className="access-card-heading">
            <span className="access-icon-box access-icon-purple">
              <ShieldCheck size={20} />
            </span>
            <div>
              <h2>Decision result</h2>
              <p>The response returned by the backend.</p>
            </div>
          </div>

          {!result ? (
            <div className="access-result-empty">
              <ShieldAlert size={34} />
              <strong>Waiting for a request</strong>
              <p>
                Submit the form to see ALLOW, MFA or DENY.
              </p>
            </div>
          ) : (
            <div
              className={`access-decision access-decision-${decision.toLowerCase()}`}
            >
              <DecisionIcon size={34} />

              <span className="access-decision-label">
                {decision}
              </span>

              <strong>
                {result.message || "Backend returned a decision."}
              </strong>

              {result.reason && <p>{result.reason}</p>}

              {resourceData && (
                <div className="access-report-content">
                  <h3>
                    {resourceData.title || "Protected resource"}
                  </h3>
                  <p>
                    {resourceData.content || "Access granted."}
                  </p>
                </div>
              )}

              <div className="access-result-meta">
                {result.resource && (
                  <span>
                    Resource:{" "}
                    {RESOURCE_OPTIONS.find(
                      (item) => item.value === result.resource
                    )?.label || result.resource}
                  </span>
                )}

                {result.httpStatus && (
                  <span>HTTP status: {result.httpStatus}</span>
                )}

                {result.action && (
                  <span>
                    Action:{" "}
                    {result.action === "resource"
                      ? "Resource access"
                      : "Session recheck"}
                  </span>
                )}

                {result.policy && (
                  <span>
                    Policy:{" "}
                    {typeof result.policy === "string"
                      ? result.policy
                      : result.policy.name || "Applied"}
                  </span>
                )}
              </div>
            </div>
          )}

          <div className="access-result-legend">
            <div>
              <span className="legend-dot legend-allow" />
              <span>
                <strong>ALLOW</strong> — request meets policy
              </span>
            </div>
            <div>
              <span className="legend-dot legend-mfa" />
              <span>
                <strong>MFA</strong> — extra verification is needed
              </span>
            </div>
            <div>
              <span className="legend-dot legend-deny" />
              <span>
                <strong>DENY</strong> — request does not meet policy
              </span>
            </div>
          </div>
        </aside>
      </div>

      <section className="access-recheck-card">
        <div>
          <h2>Recheck the current session</h2>
          <p>
            Re-evaluate this device, selected resource and context.
            This endpoint can require an MFA-verified token.
          </p>
        </div>

        <button
          className="access-button access-button-secondary"
          type="button"
          disabled={Boolean(busyAction)}
          onClick={() =>
            submitAccessRequest("/session/recheck", "recheck")
          }
        >
          {busyAction === "recheck"
            ? "Rechecking..."
            : "Recheck session"}
        </button>
      </section>

      <p className="access-footnote">
        Educational simulator: coordinates are supplied by
        the user or browser and are not proof of physical
        presence. A production Zero Trust system should
        validate context signals through trusted infrastructure.
      </p>
    </section>
  );
}
