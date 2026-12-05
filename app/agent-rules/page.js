import { agentRules, agentRulesTitle, agentRulesIntro } from "../../lib/agent-rules.mjs";
export const metadata = { title: "Assigning rules · SiteTrack" };
// Readable page of the rules that AI agents follow when assigning work.
export default function AgentRules() {
  return (
    <main className="rules-page">
      <a className="rules-back" href="/">← Back to SiteTrack</a>
      <h1>{agentRulesTitle}</h1>
      <p className="rules-intro">{agentRulesIntro}</p>
      <ol className="rules-list">
        {agentRules.map((r) => (
          <li key={r.title}>
            <h2>{r.title}</h2>
            <ul>{r.points.map((p) => <li key={p}>{p}</li>)}</ul>
          </li>
        ))}
      </ol>
      <p className="rules-foot">Plain-text copy for AI agents: <a href="/agent-rules.md">/agent-rules.md</a> · How every feature works: <a href="/agent-guide">/agent-guide</a></p>
    </main>
  );
}
