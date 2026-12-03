import { getDocs, sectionIndex } from "@/components/docs-data";

export async function GET() {
  return Response.json(sectionIndex(await getDocs()));
}
