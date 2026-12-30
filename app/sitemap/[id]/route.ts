import { NextResponse } from "next/server";
import { getSitemapXml, isSitemapId } from "@/lib/sitemap";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!id.endsWith(".xml")) {
    return new NextResponse("Not Found", { status: 404 });
  }

  const name = id.slice(0, -4);
  if (!isSitemapId(name)) {
    return new NextResponse("Not Found", { status: 404 });
  }

  const { xml, cacheControl } = await getSitemapXml(name);
  return new NextResponse(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": cacheControl,
    },
  });
}
