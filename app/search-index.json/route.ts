import { buildSearchIndex } from "@/content/search-index";

export const dynamic = "force-static";

export async function GET() {
  return Response.json(await buildSearchIndex());
}
