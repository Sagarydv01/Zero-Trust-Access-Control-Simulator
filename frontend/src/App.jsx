import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  Bell,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Cpu,
  FileText,
  Fingerprint,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  Monitor,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Users,
  XCircle,
  Check,
} from "lucide-react";

import "./App.css";
import AuthPage from "./AuthPage";
import MfaPage from "./MfaPage";
import DevicesPage from "./DevicesPage";
import AccessControlPage from "./AccessControlPage";
import AuditLogsPage from "./AuditLogsPage";
import ScenariosPage from "./ScenariosPage";
import { apiRequest } from "./services/api";
import UsersRolesPage from "./UsersRolesPage";

const navigation = [
  { name: "Dashboard", icon: LayoutDashboard },
  { name: "Devices", icon: Monitor },
  { name: "Access Control", icon: LockKeyhole },
  { name: "MFA Security", icon: Fingerprint },
  { name: "Audit Logs", icon: FileText },
  { name: "Security Scenarios", icon: ShieldAlert },
];

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString();
}

function getDecisionLabel(decision) {
  const value = String(decision || "").toUpperCase();

  if (value === "ALLOW") return "Access Granted";
  if (value === "DENY") return "Access Denied";
  if (value === "MFA") return "MFA Required";

  return "Security Event";
}

function getDecisionClass(decision) {
  const value = String(decision || "unknown").toLowerCase();

  if (value === "allow") return "allowed";
  if (value === "deny") return "denied";
  if (value === "mfa") return "mfa";

  return "unknown";
}

function StatCard({ title, value, description, icon: Icon, color }) {
  return (
    <article className="stat-card">
      <div className="stat-top">
        <span className={`stat-icon ${color}`}>
          <Icon size={21} />
        </span>

        <span className="stat-trend">
          <Activity size={14} />
          Live data
        </span>
      </div>

      <p className="stat-title">{title}</p>
      <h2>{value}</h2>
      <p className="stat-description">{description}</p>
    </article>
  );
}

function Dashboard({ token, setActivePage }) {
  const [logs, setLogs] = useState([]);
  const [devices, setDevices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [logsResult, devicesResult] = await Promise.all([
        apiRequest("/logs", { token }),
        apiRequest("/devices", { token }),
      ]);

      setLogs(Array.isArray(logsResult.logs) ? logsResult.logs : []);

      setDevices(
        Array.isArray(devicesResult.devices)
          ? devicesResult.devices
          : []
      );
    } catch (err) {
      setError(
        err.message ||
          "Could not load dashboard data. Check your backend connection."
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const allowedCount = logs.filter(
    (log) => String(log.decision).toUpperCase() === "ALLOW"
  ).length;

  const deniedCount = logs.filter(
    (log) => String(log.decision).toUpperCase() === "DENY"
  ).length;

  const mfaCount = logs.filter(
    (log) => String(log.decision).toUpperCase() === "MFA"
  ).length;

  const healthyDevices = devices.filter(
    (device) => Number(device.health_score) >= 70
  ).length;

  const recentLogs = logs.slice(0, 5);

  return (
    <>
      <section className="welcome-row">
        <div>
          <div className="eyebrow">
            <span className="live-dot" /> SECURITY OVERVIEW
          </div>

          <h1>Security Dashboard</h1>

          <p className="page-subtitle">
            Monitor registered devices, access decisions, and security activity.
          </p>
        </div>

        <button
          className="secondary-button"
          onClick={loadDashboard}
          disabled={loading}
        >
          <RefreshCw size={16} />
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </section>

      {error && (
        <div className="demo-notice">
          <ShieldAlert size={18} />
          <span>{error}</span>
        </div>
      )}

      <section className="stats-grid">
        <StatCard
          title="Total Devices"
          value={loading ? "..." : devices.length}
          description="Devices registered to your account"
          icon={Monitor}
          color="blue"
        />

        <StatCard
          title="Healthy Devices"
          value={loading ? "..." : healthyDevices}
          description="Devices with health scores of 70 or higher"
          icon={ShieldCheck}
          color="green"
        />

        <StatCard
          title="Access Granted"
          value={loading ? "..." : allowedCount}
          description="ALLOW decisions in the loaded log records"
          icon={CheckCircle2}
          color="purple"
        />

        <StatCard
          title="Access Denied"
          value={loading ? "..." : deniedCount}
          description="DENY decisions in the loaded log records"
          icon={ShieldAlert}
          color="orange"
        />
      </section>

      <section className="dashboard-grid">
        <article className="panel health-panel">
          <div className="panel-heading">
            <div>
              <h3>Device Security Health</h3>
              <p>Based on registered device health scores</p>
            </div>

            <button
              className="text-button"
              onClick={() => setActivePage("Devices")}
            >
              View devices
            </button>
          </div>

          <div className="health-score">
            <div className="health-ring">
              <div>
                <strong>
                  {devices.length
                    ? `${Math.round(
                        (healthyDevices / devices.length) * 100
                      )}%`
                    : "—"}
                </strong>

                <span>Healthy</span>
              </div>
            </div>

            <div className="health-legend">
              <p>
                <span className="legend-dot green-bg" /> Healthy
                <strong>{healthyDevices}</strong>
              </p>

              <p>
                <span className="legend-dot orange-bg" /> Needs attention
                <strong>{devices.length - healthyDevices}</strong>
              </p>

              <p className="health-note">
                <Activity size={15} />
                {loading ? "Loading devices..." : "Backend device data"}
              </p>
            </div>
          </div>

          <div className="security-tip">
            <ShieldCheck size={19} />

            <div>
              <strong>Zero Trust principle</strong>
              <p>
                Verify identity, device health, and request context before
                granting access.
              </p>
            </div>
          </div>
        </article>

        <article className="panel access-panel">
          <div className="panel-heading">
            <div>
              <h3>Access Decisions</h3>
              <p>From the access logs returned by Flask</p>
            </div>

            <LockKeyhole size={20} className="muted-icon" />
          </div>

          <div className="decision-row">
            <span className="decision-icon allowed">
              <CheckCircle2 size={19} />
            </span>

            <div className="decision-info">
              <strong>Access Allowed</strong>
              <p>Requests permitted by policy</p>
            </div>

            <span className="decision-count">{allowedCount}</span>
          </div>

          <div className="decision-row">
            <span className="decision-icon denied">
              <XCircle size={19} />
            </span>

            <div className="decision-info">
              <strong>Access Denied</strong>
              <p>Requests rejected by policy</p>
            </div>

            <span className="decision-count">{deniedCount}</span>
          </div>

          <div className="decision-row">
            <span className="decision-icon mfa">
              <Fingerprint size={19} />
            </span>

            <div className="decision-info">
              <strong>MFA Required</strong>
              <p>Additional verification requested</p>
            </div>

            <span className="decision-count">{mfaCount}</span>
          </div>

          <button
            className="full-width-button"
            onClick={() => setActivePage("Access Control")}
          >
            Explore access control <ArrowUpRight size={16} />
          </button>
        </article>
      </section>

      <section className="panel logs-panel">
        <div className="panel-heading">
          <div>
            <h3>Recent Security Activity</h3>

            <p>
              {loading
                ? "Loading access records..."
                : `Showing ${recentLogs.length} recent records from the loaded logs`}
            </p>
          </div>

          <button
            className="text-button"
            onClick={() => setActivePage("Audit Logs")}
          >
            View all logs
          </button>
        </div>

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>User</th>
                <th>Resource</th>
                <th>Decision</th>
                <th>Reason</th>
                <th>Time</th>
              </tr>
            </thead>

            <tbody>
              {recentLogs.map((log) => (
                <tr key={log.id}>
                  <td className="user-cell">
                    <span className="user-avatar">
                      {(log.username || "U").charAt(0).toUpperCase()}
                    </span>

                    {log.username || "Unknown"}
                  </td>

                  <td>{log.resource || "—"}</td>

                  <td>
                    <span
                      className={`status-badge ${String(
                        log.decision || "unknown"
                      ).toLowerCase()}`}
                    >
                      {log.decision || "UNKNOWN"}
                    </span>
                  </td>

                  <td className="reason-cell">
                    {log.reason || "—"}
                  </td>

                  <td className="time-cell">
                    <Clock3 size={13} />
                    {formatDate(log.created_at)}
                  </td>
                </tr>
              ))}

              {!loading && recentLogs.length === 0 && (
                <tr>
                  <td colSpan="5">
                    No access records found. Try an access-control test,
                    then refresh the dashboard.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <p className="health-note">
          Dashboard counts use the log records returned by the backend.
          The API currently returns up to 100 records.
        </p>
      </section>
    </>
  );
}

function PlaceholderPage({ activePage }) {
  const details = {
    Users: {
      icon: Users,
      title: "User Management",
      description: "Manage users and their assigned roles.",
    },
  };

  const page = details[activePage];

  if (!page) {
    return (
      <section className="placeholder-page">
        <div className="placeholder-icon">
          <Cpu size={32} />
        </div>

        <h1>Page not found</h1>
        <p>Select a page from the sidebar.</p>
      </section>
    );
  }

  const Icon = page.icon;

  return (
    <section className="placeholder-page">
      <div className="placeholder-icon">
        <Icon size={32} />
      </div>

      <h1>{page.title}</h1>
      <p>{page.description}</p>

      <span className="coming-soon">
        <Cpu size={15} /> Frontend module under development
      </span>

      <p className="placeholder-hint">
        This module is not connected yet.
      </p>
    </section>
  );
}

export default function App() {
  const [activePage, setActivePage] = useState("Dashboard");
  const [searchQuery, setSearchQuery] = useState("");
  const [showProfile, setShowProfile] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  const [token, setToken] = useState(
    () => sessionStorage.getItem("ztacs_token")
  );

  const [needsMfa, setNeedsMfa] = useState(
    () => sessionStorage.getItem("ztacs_mfa_pending") === "true"
  );

  const [loggedInUsername, setLoggedInUsername] = useState(
    () => sessionStorage.getItem("ztacs_username") || ""
  );

  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [backendConnected, setBackendConnected] = useState(false);

  // Notification state
  const [notifications, setNotifications] = useState([]);
  const [notificationLoading, setNotificationLoading] = useState(false);
  const [notificationError, setNotificationError] = useState("");

  // Load saved read notification IDs for the current username.
  const [readNotificationIds, setReadNotificationIds] = useState(() => {
    try {
      const username = sessionStorage.getItem("ztacs_username") || "guest";

      const saved = localStorage.getItem(
        `ztacs_read_notifications_${username}`
      );

      const parsed = saved ? JSON.parse(saved) : [];

      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const isAdmin =
    typeof profile?.role === "string" &&
    profile.role.toLowerCase() === "admin";

  // Search available pages.
  const searchResults = [
    ...navigation.map((item) => ({
      name: item.name,
      page: item.name,
    })),

    ...(isAdmin
      ? [{ name: "Users & Roles", page: "Users" }]
      : []),
  ].filter((item) =>
    item.name.toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

  function selectSearchResult(page) {
    setActivePage(page);
    setSearchQuery("");
    setShowNotifications(false);
  }

  // Fetch notification records from the backend.
  const loadNotifications = useCallback(async () => {
    if (!token || needsMfa) {
      setNotifications([]);
      return;
    }

    setNotificationLoading(true);
    setNotificationError("");

    try {
      const result = await apiRequest("/logs", { token });

      setNotifications(
        Array.isArray(result.logs) ? result.logs : []
      );
    } catch (error) {
      setNotificationError(
        error.message || "Could not load notifications."
      );
    } finally {
      setNotificationLoading(false);
    }
  }, [token, needsMfa]);

  // Load notifications after authentication.
  useEffect(() => {
    if (token && !needsMfa) {
      loadNotifications();
    }
  }, [token, needsMfa, loadNotifications]);

  // Load the read notification list when the username changes.
  useEffect(() => {
    if (!loggedInUsername) {
      setReadNotificationIds([]);
      return;
    }

    try {
      const saved = localStorage.getItem(
        `ztacs_read_notifications_${loggedInUsername}`
      );

      const parsed = saved ? JSON.parse(saved) : [];

      setReadNotificationIds(
        Array.isArray(parsed) ? parsed : []
      );
    } catch {
      setReadNotificationIds([]);
    }
  }, [loggedInUsername]);

  // Save read notification IDs in local storage.
  function saveReadNotificationIds(ids) {
    const username = loggedInUsername || "guest";

    try {
      localStorage.setItem(
        `ztacs_read_notifications_${username}`,
        JSON.stringify(ids)
      );

      setReadNotificationIds(ids);
    } catch (error) {
      console.error("Could not save notification status:", error);
    }
  }

  // Mark one notification as read.
  function markNotificationRead(id) {
    const notificationId = String(id);

    if (readNotificationIds.includes(notificationId)) {
      return;
    }

    saveReadNotificationIds([
      ...readNotificationIds,
      notificationId,
    ]);
  }

  // Mark every loaded notification as read.
  function markAllNotificationsRead() {
    const allIds = notifications.map((item) => String(item.id));

    saveReadNotificationIds([
      ...new Set([
        ...readNotificationIds,
        ...allIds,
      ]),
    ]);
  }

  const unreadNotificationCount = notifications.filter(
    (item) =>
      !readNotificationIds.includes(String(item.id))
  ).length;

  useEffect(() => {
    function handleSessionExpired(event) {
      const message =
        event?.detail?.message ||
        "Your session has expired. Please sign in again.";

      sessionStorage.setItem("ztacs_session_notice", message);
      sessionStorage.removeItem("ztacs_token");
      sessionStorage.removeItem("ztacs_username");
      sessionStorage.removeItem("ztacs_mfa_pending");

      setToken(null);
      setNeedsMfa(false);
      setLoggedInUsername("");
      setProfile(null);
      setBackendConnected(false);
      setShowProfile(false);
      setShowNotifications(false);
      setNotifications([]);
      setActivePage("Dashboard");
    }

    window.addEventListener(
      "ztacs:session-expired",
      handleSessionExpired
    );

    return () => {
      window.removeEventListener(
        "ztacs:session-expired",
        handleSessionExpired
      );
    };
  }, []);

  // Retrieve the authenticated user's profile and role.
  useEffect(() => {
    if (!token || needsMfa) {
      setProfile(null);
      setBackendConnected(false);
      setProfileLoading(false);
      return;
    }

    let cancelled = false;

    async function loadProfile() {
      setProfileLoading(true);

      try {
        const result = await apiRequest("/profile", { token });

        if (cancelled) return;

        setProfile(result);
        setBackendConnected(true);

        if (result.username) {
          setLoggedInUsername(result.username);

          sessionStorage.setItem(
            "ztacs_username",
            result.username
          );
        }
      } catch (error) {
        if (cancelled) return;

        setProfile(null);
        setBackendConnected(false);

        console.error(
          "Profile loading failed:",
          error.message
        );
      } finally {
        if (!cancelled) {
          setProfileLoading(false);
        }
      }
    }

    loadProfile();

    return () => {
      cancelled = true;
    };
  }, [token, needsMfa]);

  // Prevent normal users from accessing the administration page.
  useEffect(() => {
    if (
      !profileLoading &&
      profile &&
      !isAdmin &&
      activePage === "Users"
    ) {
      setActivePage("Dashboard");
    }
  }, [profileLoading, profile, isAdmin, activePage]);

  async function handleLogout() {
    const currentToken = token;

    try {
      if (currentToken) {
        await apiRequest("/logout", {
          method: "POST",
          token: currentToken,
        });
      }
    } catch (error) {
      console.warn(
        "Backend logout request failed:",
        error.message
      );
    } finally {
      sessionStorage.removeItem("ztacs_token");
      sessionStorage.removeItem("ztacs_username");
      sessionStorage.removeItem("ztacs_mfa_pending");

      setToken(null);
      setNeedsMfa(false);
      setLoggedInUsername("");
      setProfile(null);
      setProfileLoading(false);
      setBackendConnected(false);
      setShowProfile(false);
      setShowNotifications(false);
      setNotifications([]);
      setNotificationError("");
      setActivePage("Dashboard");
    }
  }

  if (!token) {
    return (
      <AuthPage
        onLogin={(accessToken, username, mfaRequired) => {
          sessionStorage.setItem("ztacs_token", accessToken);
          sessionStorage.setItem("ztacs_username", username);

          sessionStorage.setItem(
            "ztacs_mfa_pending",
            String(Boolean(mfaRequired))
          );

          setProfile(null);
          setBackendConnected(false);
          setToken(accessToken);
          setLoggedInUsername(username);
          setNeedsMfa(Boolean(mfaRequired));
        }}
      />
    );
  }

  if (needsMfa) {
    return (
      <MfaPage
        mode="verify"
        token={token}
        onVerified={(newToken) => {
          sessionStorage.setItem("ztacs_token", newToken);
          sessionStorage.removeItem("ztacs_mfa_pending");

          setToken(newToken);
          setNeedsMfa(false);
        }}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo">
            <ShieldCheck size={25} />
          </div>

          <div>
            <strong>ZTACS</strong>
            <span>ZERO TRUST SECURITY</span>
          </div>
        </div>

        <div className="sidebar-label">WORKSPACE</div>

        <nav className="sidebar-nav">
          {navigation.map(({ name, icon: Icon }) => (
            <button
              key={name}
              className={`nav-item ${
                activePage === name ? "active" : ""
              }`}
              onClick={() => setActivePage(name)}
            >
              <Icon size={19} />
              <span>{name}</span>
            </button>
          ))}
        </nav>

        {isAdmin && (
          <>
            <div className="sidebar-label tools-label">
              ADMINISTRATION
            </div>

            <button
              className={`nav-item ${
                activePage === "Users" ? "active" : ""
              }`}
              onClick={() => setActivePage("Users")}
            >
              <Users size={19} />
              <span>Users &amp; Roles</span>
            </button>
          </>
        )}

        <div className="sidebar-spacer" />

        <div className="sidebar-security">
          <div className="security-small-icon">
            <ShieldCheck size={20} />
          </div>

          <strong>Zero Trust Access</strong>

          <p>
            Verify every user. Trust no request by default.
          </p>

          <div className="security-status">
            <span
              className="live-dot"
              style={{
                background: backendConnected
                  ? "#16a34a"
                  : "#dc2626",
              }}
            />

            {profileLoading
              ? "Checking backend..."
              : backendConnected
                ? "Backend connected"
                : "Backend unavailable"}
          </div>
        </div>

        <div className="sidebar-footer">
          <div className="footer-avatar">
            {(loggedInUsername || "U")
              .charAt(0)
              .toUpperCase()}
          </div>

          <div className="footer-user">
            <strong>{loggedInUsername || "User"}</strong>

            <span>
              {profileLoading
                ? "Checking role..."
                : profile?.role
                  ? profile.role.toUpperCase()
                  : "Role unavailable"}
            </span>
          </div>

          <button
            className="icon-button"
            title="Profile menu"
            onClick={() => setShowProfile(!showProfile)}
          >
            <ChevronDown size={17} />
          </button>

          {showProfile && (
            <div className="floating-menu profile-menu">
              <strong>{loggedInUsername || "User"}</strong>

              <p>
                Role: {profile?.role || "Unavailable"}
              </p>

              <button onClick={handleLogout}>
                <LogOut size={14} /> Log out
              </button>
            </div>
          )}
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Workspace</span>
            <span className="breadcrumb-separator">/</span>
            <strong>{activePage}</strong>
          </div>

          <div className="topbar-actions">

            {/* Search */}
            <div className="search-container">
              <label className="search-box">
                <Search size={17} />

                <input
                  type="search"
                  placeholder="Search pages..."
                  value={searchQuery}
                  onChange={(event) =>
                    setSearchQuery(event.target.value)
                  }
                  onKeyDown={(event) => {
                    if (
                      event.key === "Enter" &&
                      searchResults.length > 0
                    ) {
                      selectSearchResult(
                        searchResults[0].page
                      );
                    }

                    if (event.key === "Escape") {
                      setSearchQuery("");
                    }
                  }}
                />

                {searchQuery && (
                  <button
                    type="button"
                    className="search-clear"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
                  >
                    <XCircle size={15} />
                  </button>
                )}
              </label>

              {searchQuery.trim() && (
                <div className="search-results">
                  {searchResults.length > 0 ? (
                    <>
                      <span className="search-results-heading">
                        Pages
                      </span>

                      {searchResults.map((result) => (
                        <button
                          type="button"
                          key={result.page}
                          className="search-result-item"
                          onClick={() =>
                            selectSearchResult(result.page)
                          }
                        >
                          <Search size={15} />
                          <span>{result.name}</span>
                          <ArrowUpRight size={14} />
                        </button>
                      ))}
                    </>
                  ) : (
                    <p className="search-no-results">
                      No matching pages found.
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Notifications */}
            <div className="notification-wrap">
              <button
                type="button"
                className="icon-button notification-button"
                aria-label="Notifications"
                aria-expanded={showNotifications}
                onClick={() => {
                  const nextState = !showNotifications;

                  setShowNotifications(nextState);

                  if (nextState) {
                    loadNotifications();
                  }
                }}
              >
                <Bell size={19} />

                {unreadNotificationCount > 0 && (
                  <span className="notification-count">
                    {unreadNotificationCount > 99
                      ? "99+"
                      : unreadNotificationCount}
                  </span>
                )}
              </button>

              {showNotifications && (
                <div className="floating-menu notification-menu">
                  <div className="notification-heading">
                    <div>
                      <strong>Notifications</strong>

                      <p>
                        {unreadNotificationCount} unread
                        {unreadNotificationCount === 1
                          ? " notification"
                          : " notifications"}
                      </p>
                    </div>

                    <button
                      type="button"
                      className="notification-refresh"
                      onClick={loadNotifications}
                      disabled={notificationLoading}
                      title="Refresh notifications"
                    >
                      <RefreshCw
                        size={16}
                        className={
                          notificationLoading
                            ? "refresh-spinning"
                            : ""
                        }
                      />
                    </button>
                  </div>

                  {notificationError && (
                    <div className="notification-error">
                      {notificationError}
                    </div>
                  )}

                  {!notificationError &&
                    notifications.length > 0 &&
                    unreadNotificationCount > 0 && (
                      <button
                        type="button"
                        className="mark-all-button"
                        onClick={markAllNotificationsRead}
                      >
                        <Check size={14} />
                        Mark all as read
                      </button>
                    )}

                  <div className="notification-list">
                    {notificationLoading &&
                    notifications.length === 0 ? (
                      <p className="notification-empty">
                        Loading notifications...
                      </p>
                    ) : notifications.length === 0 ? (
                      <p className="notification-empty">
                        No security activity found.
                      </p>
                    ) : (
                      notifications.map((item) => {
                        const isRead =
                          readNotificationIds.includes(
                            String(item.id)
                          );

                        const decisionClass =
                          getDecisionClass(item.decision);

                        return (
                          <div
                            key={item.id}
                            className={`notification-item ${
                              isRead ? "read" : "unread"
                            }`}
                          >
                            <div
                              className={`notification-status ${decisionClass}`}
                            >
                              {String(item.decision).toUpperCase() ===
                              "ALLOW" ? (
                                <CheckCircle2 size={17} />
                              ) : String(item.decision).toUpperCase() ===
                                "DENY" ? (
                                <ShieldAlert size={17} />
                              ) : (
                                <Fingerprint size={17} />
                              )}
                            </div>

                            <div className="notification-content">
                              <strong>
                                {getDecisionLabel(item.decision)}
                              </strong>

                              <p>
                                Resource:{" "}
                                {item.resource || "Unknown"}
                              </p>

                              <p>
                                User:{" "}
                                {item.username || "Unknown"}
                              </p>

                              <span className="notification-time">
                                <Clock3 size={12} />
                                {formatDate(item.created_at)}
                              </span>

                              {item.reason && (
                                <p className="notification-reason">
                                  {item.reason}
                                </p>
                              )}

                              {!isRead && (
                                <button
                                  type="button"
                                  className="mark-read-button"
                                  onClick={() =>
                                    markNotificationRead(item.id)
                                  }
                                >
                                  <Check size={13} />
                                  Mark as read
                                </button>
                              )}
                            </div>

                            {!isRead && (
                              <span className="notification-unread-dot" />
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div className="notification-footer">
                    <button
                      type="button"
                      className="notification-footer-button"
                      onClick={() => {
                        setActivePage("Audit Logs");
                        setShowNotifications(false);
                      }}
                    >
                      View all audit logs
                      <ArrowUpRight size={15} />
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="topbar-divider" />

            <button
              type="button"
              onClick={handleLogout}
              title="Log out of ZTACS"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                padding: "9px 13px",
                border: "1px solid #d7deea",
                borderRadius: "8px",
                background: "#ffffff",
                color: "#b42318",
                fontWeight: 600,
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              <LogOut size={16} />
              Log out
            </button>

            <div className="topbar-user">
              <div className="topbar-avatar">
                {(loggedInUsername || "U")
                  .charAt(0)
                  .toUpperCase()}
              </div>

              <div>
                <strong>{loggedInUsername || "User"}</strong>

                <span>
                  {profile?.role
                    ? profile.role.toUpperCase()
                    : "Signed in"}
                </span>
              </div>
            </div>
          </div>
        </header>

        <div className="page-content">
          {activePage === "Dashboard" ? (
            <Dashboard
              token={token}
              setActivePage={setActivePage}
            />
          ) : activePage === "Devices" ? (
            <DevicesPage token={token} />
          ) : activePage === "Access Control" ? (
            <AccessControlPage
              token={token}
              onMfaRequired={() => {
                sessionStorage.setItem(
                  "ztacs_mfa_pending",
                  "true"
                );

                setNeedsMfa(true);
              }}
              onMfaSetupRequired={() => {
                setActivePage("MFA Security");
              }}
            />
          ) : activePage === "MFA Security" ? (
            <MfaPage
              mode="enroll"
              token={token}
              onVerified={(newToken) => {
                sessionStorage.setItem(
                  "ztacs_token",
                  newToken
                );

                setToken(newToken);
              }}
              onLogout={handleLogout}
            />
          ) : activePage === "Audit Logs" ? (
            <AuditLogsPage
              token={token}
              isAdmin={isAdmin}
            />
          ) : activePage === "Security Scenarios" ? (
            <ScenariosPage token={token} />
          ) : activePage === "Users" && isAdmin ? (
            <UsersRolesPage
              token={token}
              searchQuery={searchQuery}
            />
          ) : (
            <PlaceholderPage activePage={activePage} />
          )}

          <footer className="page-footer">
            <span>
              ZTACS · Zero Trust Access Control Simulator
            </span>

            <span>
              Educational project · Live backend data where connected
            </span>
          </footer>
        </div>
      </main>
    </div>
  );
}