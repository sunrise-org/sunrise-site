import robots from "@/routes/files/robots";
import { robotsTxt } from "@/lib/files";

export function GET() {
  return new Response(robotsTxt(robots()), { headers: { "Content-Type": "text/plain" } });
}
