import { useCallback, useEffect, useState } from "react";
import {
  Users,
  RefreshCw,
  Search,
  ShieldCheck,
  ShieldAlert,
  UserRound,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { apiRequest } from "./services/api";
import "./UsersRolesPage.css";

export default function UsersRolesPage({ token, searchQuery = "" }) {
  const [users, setUsers] = useState([]);
  const [selectedRoles, setSelectedRoles] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [localSearch, setLocalSearch] = useState("");

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const result = await apiRequest("/admin/users", { token });
      const loadedUsers = Array.isArray(result.users) ? result.users : [];

      setUsers(loadedUsers);
      setSelectedRoles(
        Object.fromEntries(
          loadedUsers.map((user) => [user.id, user.role])
        )
      );
    } catch (err) {
      setError(
        err.message ||
          "Could not load users. Check that you are signed in as an admin."
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers, refreshKey]);

  const search = `${searchQuery} ${localSearch}`.trim().toLowerCase();

  const filteredUsers = users.filter((user) => {
    return (
      String(user.username || "").toLowerCase().includes(search) ||
      String(user.role || "").toLowerCase().includes(search) ||
      String(user.id).includes(search)
    );
  });

  async function saveRole(user) {
    const newRole = selectedRoles[user.id];

    if (!newRole || newRole === user.role) {
      setMessage("No role change to save.");
      return;
    }

    if (
      !window.confirm(
        `Change ${user.username}'s role from "${user.role}" to "${newRole}"?`
      )
    ) {
      setSelectedRoles((current) => ({
        ...current,
        [user.id]: user.role,
      }));
      return;
    }

    setSavingId(user.id);
    setError("");
    setMessage("");

    try {
      const result = await apiRequest(`/admin/users/${user.id}/role`, {
        method: "PUT",
        token,
        body: { role: newRole },
      });

      const updatedUser = result.user;

      setUsers((current) =>
        current.map((item) =>
          item.id === user.id ? updatedUser : item
        )
      );

      setSelectedRoles((current) => ({
        ...current,
        [user.id]: updatedUser.role,
      }));

      setMessage(result.message || "User role updated successfully.");
    } catch (err) {
      setError(err.message || "Could not update the user's role.");
      setSelectedRoles((current) => ({
        ...current,
        [user.id]: user.role,
      }));
    } finally {
      setSavingId(null);
    }
  }

  const adminCount = users.filter(
    (user) => user.role === "admin"
  ).length;

  const mfaCount = users.filter(
    (user) => user.mfa_enabled
  ).length;

  return (
    <section className="users-page">
      <div className="users-page-heading">
        <div>
          <div className="users-eyebrow">
            <ShieldCheck size={15} />
            ADMINISTRATION
          </div>
          <h1>Users &amp; Roles</h1>
          <p>
            View registered accounts and manage user permissions.
          </p>
        </div>

        <button
          className="users-refresh-button"
          type="button"
          onClick={() => setRefreshKey((value) => value + 1)}
          disabled={loading}
        >
          <RefreshCw size={16} className={loading ? "users-spinning" : ""} />
          {loading ? "Loading..." : "Refresh"}
        </button>
      </div>

      <div className="users-stat-grid">
        <article className="users-stat-card">
          <span className="users-stat-icon users-icon-blue">
            <Users size={21} />
          </span>
          <div>
            <p>Total users</p>
            <strong>{loading ? "..." : users.length}</strong>
          </div>
        </article>

        <article className="users-stat-card">
          <span className="users-stat-icon users-icon-purple">
            <ShieldCheck size={21} />
          </span>
          <div>
            <p>Administrators</p>
            <strong>{loading ? "..." : adminCount}</strong>
          </div>
        </article>

        <article className="users-stat-card">
          <span className="users-stat-icon users-icon-green">
            <CheckCircle2 size={21} />
          </span>
          <div>
            <p>MFA configured</p>
            <strong>{loading ? "..." : mfaCount}</strong>
          </div>
        </article>
      </div>

      <article className="users-panel">
        <div className="users-panel-heading">
          <div>
            <h2>Registered accounts</h2>
            <p>
              {loading
                ? "Retrieving accounts..."
                : `${filteredUsers.length} of ${users.length} accounts shown`}
            </p>
          </div>

          <label className="users-search">
            <Search size={17} />
            <input
              type="search"
              placeholder="Search username, role or ID..."
              value={localSearch}
              onChange={(event) => setLocalSearch(event.target.value)}
            />
          </label>
        </div>

        {error && (
          <div className="users-feedback users-feedback-error" role="alert">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        {message && !error && (
          <div className="users-feedback users-feedback-success" role="status">
            <CheckCircle2 size={18} />
            <span>{message}</span>
          </div>
        )}

        <div className="users-table-wrapper">
          <table className="users-table">
            <thead>
              <tr>
                <th>Account</th>
                <th>User ID</th>
                <th>Role</th>
                <th>MFA status</th>
                <th>Manage role</th>
              </tr>
            </thead>

            <tbody>
              {filteredUsers.map((user) => (
                <tr key={user.id}>
                  <td>
                    <div className="users-account-cell">
                      <span className="users-avatar">
                        {(user.username || "U").charAt(0).toUpperCase()}
                      </span>
                      <strong>{user.username}</strong>
                    </div>
                  </td>

                  <td>#{user.id}</td>

                  <td>
                    <span
                      className={`users-role-badge ${
                        user.role === "admin" ? "role-admin" : "role-user"
                      }`}
                    >
                      {user.role === "admin" ? (
                        <ShieldCheck size={14} />
                      ) : (
                        <UserRound size={14} />
                      )}
                      {user.role}
                    </span>
                  </td>

                  <td>
                    <span
                      className={`users-mfa-badge ${
                        user.mfa_enabled ? "mfa-on" : "mfa-off"
                      }`}
                    >
                      {user.mfa_enabled ? (
                        <CheckCircle2 size={14} />
                      ) : (
                        <ShieldAlert size={14} />
                      )}
                      {user.mfa_enabled ? "Configured" : "Not configured"}
                    </span>
                  </td>

                  <td>
                    <div className="users-role-actions">
                      <select
                        aria-label={`New role for ${user.username}`}
                        value={selectedRoles[user.id] || user.role}
                        onChange={(event) =>
                          setSelectedRoles((current) => ({
                            ...current,
                            [user.id]: event.target.value,
                          }))
                        }
                        disabled={savingId === user.id}
                      >
                        <option value="user">User</option>
                        <option value="admin">Admin</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => saveRole(user)}
                        disabled={
                          savingId === user.id ||
                          selectedRoles[user.id] === user.role
                        }
                      >
                        {savingId === user.id ? "Saving..." : "Save"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {!loading && filteredUsers.length === 0 && (
                <tr>
                  <td colSpan={5} className="users-empty">
                    {error
                      ? "Users could not be loaded."
                      : "No matching users found."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="users-security-note">
          <ShieldCheck size={17} />
          <p>
            Role changes are submitted to the protected Flask admin API.
            Only authorized administrators can manage roles.
          </p>
        </div>
      </article>
    </section>
  );
}
