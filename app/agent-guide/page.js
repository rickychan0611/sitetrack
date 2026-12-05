import { agentGuide, agentGuideTitle, agentGuideIntro } from "../../lib/agent-guide.mjs";
export const metadata = { title: "Guide for AI agents · SiteTrack" };
// Readable guide to every SiteTrack feature, for AI agents (and new staff).
export default function AgentGuide() {
  return (
    <main className="rules-page">
      <a className="rules-back" href="/">← Back to SiteTrack</a>
      <h1>{agentGuideTitle}</h1>
      <p className="rules-intro">{agentGuideIntro}</p>
      <nav className="guide-toc" aria-label="Contents">
        {agentGuide.map((g, i) => <a key={g.title} href={"#g" + (i + 1)}>{g.title}</a>)}
      </nav>
      <ol className="rules-list">
        {agentGuide.map((g, i) => (
          <li key={g.title} id={"g" + (i + 1)}>
            <h2>{g.title}</h2>
            <ul>{g.points.map((p) => <li key={p}>{p}</li>)}</ul>
          </li>
        ))}
      </ol>
      <p className="rules-foot">
        Plain-text copy for AI agents: <a href="/agent-guide.md">/agent-guide.md</a> · Assigning rules: <a href="/agent-rules">/agent-rules</a>
      </p>
    </main>
  );
}
