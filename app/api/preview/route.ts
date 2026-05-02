import { NextResponse } from "next/server";

// Short sample text per language for voice preview
const SAMPLES: Record<string, string> = {
  en: "Oh honey, your Amazon listing called — it wants its dignity back. I'm ZARA, and I'm about to drag it.",
  hi: "अरे वाह! ये Amazon listing देखकर मेरी आँखें फट गईं। मैं ZARA हूँ, और आज इसकी धुलाई होगी।",
  es: "Dios mío, este listing de Amazon es un desastre total. Soy ZARA y voy a destrozarlo.",
  fr: "Mon Dieu, cette fiche Amazon est une catastrophe absolue. Je suis ZARA et je vais tout démolir.",
  ar: "يا إلهي، هذا الإعلان على أمازون كارثة حقيقية. أنا زارا، وسأدمره تماماً.",
  pt: "Meu Deus, esse anúncio da Amazon é uma vergonha total. Eu sou ZARA e vou destruí-lo.",
};

// ElevenLabs Bella voice (multilingual with eleven_turbo_v2_5)
const BELLA_VOICE = "EXAVITQu4vr4xnSDxMaL";

export async function POST(req: Request) {
  try {
    const { language = "en" } = await req.json();
    const text = SAMPLES[language] || SAMPLES["en"];

    const res = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${BELLA_VOICE}`,
      {
        method: "POST",
        headers: {
          "xi-api-key": process.env.ELEVENLABS_API_KEY!,
          "Content-Type": "application/json",
          Accept: "audio/mpeg",
        },
        body: JSON.stringify({
          text,
          model_id: "eleven_turbo_v2_5", // multilingual model
          voice_settings: { stability: 0.35, similarity_boost: 0.85, style: 0.6, use_speaker_boost: true },
        }),
      }
    );

    if (!res.ok) {
      const err = await res.text();
      return NextResponse.json({ error: err }, { status: 500 });
    }

    const buffer = await res.arrayBuffer();
    const base64 = Buffer.from(buffer).toString("base64");
    return NextResponse.json({ audio: `data:audio/mpeg;base64,${base64}` });
  } catch (err: any) {
    return NextResponse.json({ error: String(err.message) }, { status: 500 });
  }
}
