import { llmsTxt } from "@/lib/agents/llms";
import { agentLinkHeader } from "@/lib/agents/http";

export const dynamic = "force-static";

export function GET() {
  return new Response(llmsTxt(), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300",
      Link: agentLinkHeader("/llms.txt"),
    },
  });
}
