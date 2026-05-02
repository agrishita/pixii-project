import { NextResponse } from "next/server";
import Groq from "groq-sdk";
import * as cheerio from "cheerio";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// ElevenLabs voice: "Bella" - warm, expressive female voice
const ELEVENLABS_VOICE_ID = "EXAVITQu4vr4xnSDxMaL";

async function scrapeAmazonListing(url: string) {
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        "Accept-Language": "en-US,en;q=0.9",
        "Accept-Encoding": "gzip, deflate, br",
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
        "Cache-Control": "no-cache",
        Pragma: "no-cache",
      },
    });

    if (!res.ok) {
      return { error: "Could not fetch Amazon page", raw: "" };
    }

    const html = await res.text();
    const $ = cheerio.load(html);

    const title =
      $("#productTitle").text().trim() ||
      $('[data-feature-name="title"]').text().trim() ||
      "Unknown Product";

    const price =
      $(".a-price .a-offscreen").first().text().trim() ||
      $("#priceblock_ourprice").text().trim() ||
      $("#priceblock_dealprice").text().trim() ||
      "Price not found";

    const rating =
      $('[data-hook="rating-out-of-text"]').text().trim() ||
      $(".a-icon-star").first().text().trim() ||
      $('[class*="averageStarRating"]').text().trim() ||
      "No rating";

    const reviewCount =
      $('[data-hook="total-review-count"]').text().trim() ||
      $("#acrCustomerReviewText").text().trim() ||
      "No reviews";

    const bulletPoints: string[] = [];
    $("#feature-bullets li span.a-list-item").each((_, el) => {
      const text = $(el).text().trim();
      if (text && text.length > 5) bulletPoints.push(text);
    });

    const description =
      $("#productDescription p").text().trim() ||
      $('[data-feature-name="productDescription"]').text().trim() ||
      "";

    const brand =
      $('[data-feature-name="bylineInfo"] a').text().trim() ||
      $("#bylineInfo").text().trim() ||
      "Unknown Brand";

    const category =
      $("#wayfinding-breadcrumbs_feature_div li").last().text().trim() ||
      "";

    const asin = url.match(/\/dp\/([A-Z0-9]{10})/)?.[1] || "Unknown";

    return {
      title,
      price,
      rating,
      reviewCount,
      bulletPoints: bulletPoints.slice(0, 6),
      description: description.slice(0, 500),
      brand,
      category,
      asin,
      url,
    };
  } catch (err) {
    console.error("Scraping error:", err);
    return { error: String(err), raw: "" };
  }
}

const LANG_NAMES: Record<string, string> = {
  en: "English", hi: "Hindi", es: "Spanish", fr: "French", ar: "Arabic", pt: "Portuguese",
};

export async function POST(req: Request) {
  try {
    const { url, language = "en" } = await req.json();
    const langName = LANG_NAMES[language] || "English";

    if (!url || !url.includes("amazon")) {
      return NextResponse.json(
        { error: "Please provide a valid Amazon URL" },
        { status: 400 }
      );
    }

    // Step 1: Scrape Amazon
    const listing = await scrapeAmazonListing(url);

    // Build product context for the AI
    const productContext =
      "error" in listing && listing.error
        ? `Amazon URL: ${url}\n(Could not fully scrape — roast based on the URL and any patterns you notice)`
        : `
Product: ${listing.title}
Brand: ${listing.brand}
Price: ${listing.price}
Rating: ${listing.rating}
Reviews: ${listing.reviewCount}
Category: ${listing.category}
ASIN: ${listing.asin}
Key Features:
${(listing.bulletPoints as string[]).map((b: string) => `• ${b}`).join("\n")}
Description: ${listing.description}
`.trim();

    // Step 2: Groq LLM roast
    const prompt = `You are ZARA — a brutal, data-driven AI Influencer and Conversion Analyst. You are powered by a proprietary end-to-end detection system that analyzes 1,000+ viral TikToks and Reels every week to identify exactly what converts and what flops. You're savage, witty, and deeply analytical. Like if RuPaul and a high-frequency trading algorithm had a baby.

IMPORTANT: Write ALL output fields (roast, verdict, improved, hooks, redFlags, quickFixes) entirely in ${langName}. Use native slang, cultural references, and expressions natural to ${langName} speakers.

Here is an Amazon product listing:

${productContext}

Give a BRUTAL, DATA-BACKED, SPECIFIC roast of this product listing. Base your critique on your "end-to-end detection system" that flags conversion killers. Be savage about:
- The product itself (quality, value, uniqueness)
- The listing copy (boring descriptions, bad keywords, cringe bullet points)
- The pricing strategy
- The brand/seller
- The photos (assume they're probably mediocre)

Return ONLY valid JSON (no markdown fences) with this exact structure:
{
  "productName": "short product name",
  "roast": "Your savage roast in EXACTLY 2-3 sentences (max 90 words) in ${langName}. Make it sound like you just ran their listing through your algorithm and the results were embarrassing. Specific, funny, brutal. Reference actual details. End with a mic-drop one-liner.",
  "score": 42,
  "scoreBreakdown": {
    "title": 30,
    "description": 45,
    "pricing": 60,
    "photos": 35,
    "overall": 42
  },
  "verdict": "One punchy verdict line (10 words max). Like 'Algorithm says: Dead on arrival, babe.' or 'Conversion rate: Absolute zero.'",
  "improved": "A rewritten, dramatically improved version of their title/hook (1-2 sentences). Make it optimized for the algorithm.",
  "hooks": [
    "Viral hook 1 — based on top 1% of analyzed TikToks",
    "Viral hook 2 — controversy-bait angle that works this week",
    "Viral hook 3 — pattern-interrupt hook"
  ],
  "redFlags": ["Critical conversion killer 1", "Critical conversion killer 2", "Critical conversion killer 3"],
  "quickFixes": ["Algorithmic fix 1", "Algorithmic fix 2", "Algorithmic fix 3"]
}`;

    const chat = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.9,
      max_tokens: 1200,
    });

    const rawText = chat.choices[0]?.message?.content || "{}";

    // Clean up any markdown fences if they sneak in
    const cleanText = rawText
      .replace(/```json\n?/g, "")
      .replace(/```\n?/g, "")
      .trim();

    let parsed: any;
    try {
      parsed = JSON.parse(cleanText);
    } catch {
      // Fallback: extract JSON object
      const match = cleanText.match(/\{[\s\S]*\}/);
      if (match) {
        try {
          parsed = JSON.parse(match[0]);
        } catch {
          parsed = {
            productName: "Unknown Product",
            roast: rawText,
            score: 50,
            scoreBreakdown: { title: 50, description: 50, pricing: 50, photos: 50, overall: 50 },
            verdict: "We tried. We really tried.",
            improved: "",
            hooks: [],
            redFlags: [],
            quickFixes: [],
          };
        }
      }
    }

    // Step 3: ElevenLabs TTS — multilingual model for language support
    const roastText = parsed.roast || "This product is... something.";
    // Cap at ~800 chars ≈ 60 seconds of speech at normal pace
    const MAX_TTS_CHARS = 800;
    const ttsScript = `${parsed.verdict ? parsed.verdict + " " : ""}${roastText}`.slice(0, MAX_TTS_CHARS);

    let audioBase64 = "";
    try {
      const voiceRes = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${ELEVENLABS_VOICE_ID}`,
        {
          method: "POST",
          headers: {
            "xi-api-key": process.env.ELEVENLABS_API_KEY!,
            "Content-Type": "application/json",
            Accept: "audio/mpeg",
          },
          body: JSON.stringify({
            text: ttsScript,
            model_id: "eleven_turbo_v2_5",
            voice_settings: {
              stability: 0.35,
              similarity_boost: 0.85,
              style: 0.6,
              use_speaker_boost: true,
            },
          }),
        }
      );

      if (voiceRes.ok) {
        const audioBuffer = await voiceRes.arrayBuffer();
        audioBase64 = Buffer.from(audioBuffer).toString("base64");
      } else {
        const errText = await voiceRes.text();
        console.error("ElevenLabs error:", voiceRes.status, errText);
      }
    } catch (err) {
      console.error("TTS error:", err);
    }

    return NextResponse.json({
      ...parsed,
      audio: audioBase64 ? `data:audio/mpeg;base64,${audioBase64}` : null,
      listing: {
        title: (listing as any).title,
        price: (listing as any).price,
        rating: (listing as any).rating,
        reviewCount: (listing as any).reviewCount,
        brand: (listing as any).brand,
        asin: (listing as any).asin,
      },
    });
  } catch (err: any) {
    console.error("API error:", err);
    return NextResponse.json(
      { error: err.message || "Internal server error" },
      { status: 500 }
    );
  }
}