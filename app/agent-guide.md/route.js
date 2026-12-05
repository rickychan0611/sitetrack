import { agentGuideMarkdown } from "../../lib/agent-guide.mjs";
// Plain-text copy of the guide, for AI agents that read files.
export function GET() {
  return new Response(agentGuideMarkdown(), {
    headers: { "content-type": "text/markdown; charset=utf-8" },
  });
}
