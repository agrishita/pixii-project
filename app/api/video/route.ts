import { NextResponse } from "next/server";

const DID_API = "https://api.d-id.com";

// D-ID uses Basic auth with base64(apiKey)
// The key format is already "email:secret", so we base64-encode it directly
function getAuthHeader(): string {
  const key = process.env.DID_API_KEY!;
  const encoded = Buffer.from(key).toString("base64");
  return `Basic ${encoded}`;
}

const DEFAULT_PRESENTER = "v2_public_Amber@0zSz8kflCN"; // Amber (High quality video avatar)

// Microsoft Azure voice IDs per language (D-ID free tier supported)
const DID_VOICES: Record<string, string> = {
  en: "en-US-AriaNeural",
  hi: "hi-IN-SwaraNeural",
  es: "es-ES-ElviraNeural",
  fr: "fr-FR-DeniseNeural",
  ar: "ar-AE-FatimaNeural",
  pt: "pt-BR-FranciscaNeural",
};

export async function POST(req: Request) {
  try {
    const { script, avatarImageUrl, language = "en" } = await req.json();

    if (!script || typeof script !== "string") {
      return NextResponse.json({ error: "No script provided" }, { status: 400 });
    }

    const auth = getAuthHeader();

    // Cap at ~800 chars ≈ 60 seconds of speech
    const trimmedScript = script.slice(0, 800);
    const presenterImage = avatarImageUrl || DEFAULT_PRESENTER;
    const voiceId = DID_VOICES[language] || DID_VOICES["en"];

    // Step 1: Create the clip — POST /clips

    const createBody = {
      presenter_id: presenterImage, // Here presenterImage is actually the presenter_id
      script: {
        type: "text",
        input: trimmedScript,
        provider: {
          type: "microsoft",
          voice_id: voiceId,
          voice_config: { style: "Excited" },
        },
      },
      config: {
        fluent: true,
        pad_audio: 0.5,
      },
    };

    console.log("Creating D-ID talk (ElevenLabs voice):", JSON.stringify(createBody, null, 2));

    const createRes = await fetch(`${DID_API}/clips`, {
      method: "POST",
      headers: {
        Authorization: auth,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(createBody),
    });

    const createText = await createRes.text();
    console.log("D-ID create response:", createText);

    let createData: any;
    try {
      createData = JSON.parse(createText);
    } catch {
      return NextResponse.json(
        { error: `D-ID returned non-JSON: ${createText.slice(0, 300)}` },
        { status: 500 }
      );
    }

    // Handle D-ID errors
    if (!createRes.ok) {
      const errMsg =
        createData?.description ||
        createData?.message ||
        createData?.kind ||
        `D-ID error ${createRes.status}`;
      return NextResponse.json({ error: String(errMsg) }, { status: 500 });
    }

    const talkId = createData?.id;
    if (!talkId) {
      return NextResponse.json(
        { error: `No talk ID returned: ${JSON.stringify(createData).slice(0, 200)}` },
        { status: 500 }
      );
    }

    console.log("D-ID talk created, ID:", talkId);

    // Step 2: Poll for completion — GET /talks/{id}
    // D-ID typically takes 10–60s for a short clip
    const MAX_POLLS = 36; // 36 × 5s = 3 min max
    const POLL_INTERVAL_MS = 5000;

    for (let i = 0; i < MAX_POLLS; i++) {
      await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));

      const statusRes = await fetch(`${DID_API}/clips/${talkId}`, {
        headers: {
          Authorization: auth,
          Accept: "application/json",
        },
      });

      const statusData = await statusRes.json();
      const status = statusData?.status;

      console.log(`Poll ${i + 1}/${MAX_POLLS}: status=${status}`);

      if (status === "done") {
        return NextResponse.json({
          talkId,
          videoUrl: statusData.result_url,
          thumbnailUrl: statusData.thumbnail_url || null,
          duration: statusData.duration || null,
          status: "completed",
        });
      }

      if (status === "error") {
        const errMsg =
          statusData?.error?.description ||
          statusData?.error?.kind ||
          statusData?.error ||
          "D-ID rendering failed";
        return NextResponse.json(
          { error: String(errMsg), talkId, status: "failed" },
          { status: 500 }
        );
      }

      // status: "created" | "started" | "processing" — still going
    }

    return NextResponse.json({ talkId, status: "timeout" });
  } catch (err: any) {
    console.error("Video API error:", err);
    return NextResponse.json(
      { error: String(err?.message || "Internal server error") },
      { status: 500 }
    );
  }
}

/** GET ?talkId=xxx — manual status check */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const talkId = searchParams.get("talkId");

  if (!talkId) {
    return NextResponse.json({ error: "talkId required" }, { status: 400 });
  }

  const auth = getAuthHeader();
  try {
    const res = await fetch(`${DID_API}/clips/${talkId}`, {
      headers: { Authorization: auth, Accept: "application/json" },
    });
    const data = await res.json();
    return NextResponse.json(data);
  } catch (err: any) {
    return NextResponse.json({ error: String(err.message) }, { status: 500 });
  }
}
