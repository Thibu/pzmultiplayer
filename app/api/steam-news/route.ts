import { NextRequest, NextResponse } from "next/server";
import { MANUAL_NEWS_GID } from "@/app/modules/home/config";
import { SteamAppNewsResponse } from "@/app/modules/home/interfaces/steamData.interface";

export async function GET(req: NextRequest) {
  try {
    const upstream = process.env.STEAM_UPSTREAM_NEWS_URL || "";
    if (!upstream) {
      return NextResponse.json({ error: "STEAM_UPSTREAM_NEWS_URL is not configured" }, { status: 500 });
    }

    // Forward incoming query params (e.g., count=1) to the upstream URL
    const outbound = new URL(upstream);
    // Preserve existing upstream params, then overlay request params
    req.nextUrl.searchParams.forEach((value, key) => {
      outbound.searchParams.set(key, value);
    });

    const res = await fetch(outbound.toString(), { cache: "no-store" });
    if (!res.ok) {
      return NextResponse.json({ error: `Upstream error ${res.status}` }, { status: 502 });
    }
    const data: SteamAppNewsResponse = await res.json();

    // The UI only uses news since the reference item (Beta 42 MP); older ones were ~93 % of the payload.
    // Cut by date rather than a fixed `count`, so the reference never falls off the list.
    const items = data?.appnews?.newsitems;
    const ref = items?.find((n) => String(n.gid) === MANUAL_NEWS_GID.trim());
    if (items && ref) {
      data.appnews.newsitems = items.filter((n) => n.date >= ref.date);
      data.appnews.count = data.appnews.newsitems.length;
    }

    return NextResponse.json(data, {
      headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" },
    });
  } catch {
    return NextResponse.json({ error: "Failed to fetch Steam news" }, { status: 500 });
  }
}

// Removed POST-based cache clearing; automatic update endpoints were removed


