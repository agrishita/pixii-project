import { NextResponse } from "next/server";

function getAuthHeader() {
  return `Basic ${Buffer.from(process.env.DID_API_KEY!).toString("base64")}`;
}

// Hardcoded fallback presenters (guaranteed to work with D-ID)
const FALLBACK_PRESENTERS = [
  { id: "alice", name: "Alice", style: "Corporate Savage", imageUrl: "https://d-id-public-bucket.s3.us-west-2.amazonaws.com/alice.jpg" },
  { id: "emma",  name: "Emma",  style: "Gen-Z Roaster",    imageUrl: "https://d-id-public-bucket.s3.us-west-2.amazonaws.com/emma.jpg" },
  { id: "natalie", name: "Natalie", style: "Trendy Critic", imageUrl: "https://d-id-public-bucket.s3.us-west-2.amazonaws.com/natalie.jpg" },
  { id: "amy",   name: "Amy",   style: "Savage Queen",      imageUrl: "https://d-id-public-bucket.s3.us-west-2.amazonaws.com/amy.jpg" },
];

export async function GET() {
  try {
    const res = await fetch("https://api.d-id.com/presenters?limit=6", {
      headers: { Authorization: getAuthHeader(), Accept: "application/json" },
      next: { revalidate: 3600 }, // cache 1h
    });

    if (!res.ok) return NextResponse.json({ presenters: FALLBACK_PRESENTERS });

    const data = await res.json();
    const presenters = (data?.presenters || [])
      .slice(0, 6)
      .map((p: any) => ({
        id: p.presenter_id || p.id,
        name: p.name || "Presenter",
        style: p.metadata?.style || "AI Influencer",
        imageUrl: p.thumbnail_url || p.image_url,
        previewVideoUrl: p.talking_preview_url || null,
      }))
      .filter((p: any) => p.imageUrl);

    return NextResponse.json({
      presenters: presenters.length > 0 ? presenters : FALLBACK_PRESENTERS,
    });
  } catch {
    return NextResponse.json({ presenters: FALLBACK_PRESENTERS });
  }
}
