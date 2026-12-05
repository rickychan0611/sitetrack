import { agentRulesMarkdown } from "../../lib/agent-rules.mjs";
// Plain-text copy of the assigning rules, for AI agents that read files.
export function GET() {
  return new Response(agentRulesMarkdown(), {
    headers: { "content-type": "text/markdown; charset=utf-8" },
  });
}
