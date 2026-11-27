
import { useState } from "react";
import { Play, ShieldCheck, ShieldAlert, RefreshCw } from "lucide-react";
import { apiRequest } from "./services/api";
import "./ScenariosPage.css";

const scenarios = [
  {
    id: "normal_access",
    title: "Normal Access",
    description: "A user with a healthy device and trusted context requests a protected report.",
    expected: "ALLOW",
  },
  {
    id: "insider_threat",
    title: "Insider Threat",
    description: "A normal user attempts to access a resource restricted to administrators.",
    expected: "DENY",
  },
  {
    id: "compromised_device",
    title: "Compromised Device",
    description: "A device with a low health score attempts to access the protected report.",
    expected: "DENY",
  },
  {
    id: "privilege_escalation",
    title: "Privilege Escalation",
    description: "A normal user attempts to satisfy an admin-only access policy.",
    expected: "DENY",
  },
  {
    id: "session_risk_change",
    title: "Session Risk Change",
    description: "The IP trust signal changes during an active session.",
    expected: "MFA",
  },
];

export default function ScenariosPage({ token }) {
  const [results, setResults] = useState({});
  const [running, setRunning] = useState("");
  const [error, setError] = useState("");

  async function runScenario(scenario) {
    setRunning(scenario.id);
    setError("");

    try {
      const data = await apiRequest("/scenarios/run", {
        method: "POST",
        token,
        body: { scenario_name: scenario.id },
      });

      setResults((previous) => ({
        ...previous,
        [scenario.id]: data,
      }));
    } catch (err) {
      setError(err.message || `Could not run ${scenario.title}.`);
    } finally {
      setRunning("");
    }
  }

  async function runAll() {
    for (const scenario of scenarios) {
      await runScenario(scenario);
    }
  }

  function getActualDecision(result) {
    return result?.result?.decision
      ?? result?.result?.action
      ?? "See response";
  }

  function matchesExpected(scenario, result) {
    const actual = String(getActualDecision(result)).toUpperCase();
    return actual === scenario.expected;
  }

  return (
    <section className="scenarios-page">
      <div className="scenarios-heading">
        <div>
          <h1>Security Scenarios</h1>
          <p>
            Run controlled simulations to see how ZTACS evaluates access requests.
          </p>
        </div>

        <button
          className="scenario-button"
          onClick={runAll}
          disabled={Boolean(running)}
        >
          <Play size={16} />
          Run All Scenarios
        </button>
      </div>

      <div className="scenario-note">
        <ShieldAlert size={19} />
        <p>
          These are simulated test cases. They do not represent real attacks
          or prove that a real device has been compromised.
        </p>
      </div>

      {error && <p className="scenario-error">{error}</p>}

      <div className="scenario-grid">
        {scenarios.map((scenario) => {
          const result = results[scenario.id];
          const actual = result ? getActualDecision(result) : null;
          const passed = result
            ? matchesExpected(scenario, result)
            : null;

          return (
            <article className="scenario-card" key={scenario.id}>
              <div className="scenario-card-top">
                <span className="scenario-label">
                  Expected: {scenario.expected}
                </span>

                {result && (
                  <span
                    className={
                      passed ? "scenario-status pass" : "scenario-status fail"
                    }
                  >
                    {passed ? "Matches expected" : "Check result"}
                  </span>
                )}
              </div>

              <h2>{scenario.title}</h2>
              <p>{scenario.description}</p>

              <button
                className="scenario-button"
                onClick={() => runScenario(scenario)}
                disabled={Boolean(running)}
              >
                {running === scenario.id ? (
                  <>
                    <RefreshCw size={16} className="scenario-spin" />
                    Running...
                  </>
                ) : (
                  <>
                    <Play size={16} />
                    Run Scenario
                  </>
                )}
              </button>

              {result && (
                <div className="scenario-result">
                  <div className="scenario-actual">
                    <ShieldCheck size={16} />
                    <span>Actual decision: <strong>{actual}</strong></span>
                  </div>

                  <pre>{JSON.stringify(result, null, 2)}</pre>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
