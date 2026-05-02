"use client";
import { useState, useEffect, useRef } from "react";

type ScoreBreakdown = {
  title: number;
  description: number;
  pricing: number;
  photos: number;
  overall: number;
};

type AnalysisResult = {
  productName?: string;
  roast?: string;
  score?: number;
  scoreBreakdown?: ScoreBreakdown;
  verdict?: string;
  improved?: string;
  hooks?: string[];
  redFlags?: string[];
  quickFixes?: string[];
  audio?: string | null;
  listing?: {
    title?: string;
    price?: string;
    rating?: string;
    reviewCount?: string;
    brand?: string;
    asin?: string;
  };
  error?: string;
};

type VideoResult = {
  talkId?: string;
  videoUrl?: string;
  thumbnailUrl?: string;
  duration?: number;
  status?: string;
  error?: string;
};

const STEPS = [
  { label: "Fetching Amazon listing…", emoji: "🛒" },
  { label: "Reading the product details…", emoji: "🔍" },
  { label: "ZARA is warming up her mic…", emoji: "🎤" },
  { label: "Crafting the perfect roast…", emoji: "🔥" },
  { label: "Recording the voice-over…", emoji: "🎙️" },
  { label: "Almost ready to go live!", emoji: "✨" },
];

function ScoreCircle({ score }: { score: number }) {
  const r = 44;
  const circ = 2 * Math.PI * r;
  const [offset, setOffset] = useState(circ);

  useEffect(() => {
    const t = setTimeout(() => {
      setOffset(circ - (score / 100) * circ);
    }, 200);
    return () => clearTimeout(t);
  }, [score, circ]);

  const color =
    score >= 70 ? "#4ade80" : score >= 45 ? "#f97316" : "#ef4444";

  return (
    <div className="score-circle">
      <svg viewBox="0 0 100 100">
        <circle className="score-circle-bg" cx="50" cy="50" r={r} />
        <circle
          className="score-circle-fill"
          cx="50"
          cy="50"
          r={r}
          stroke={color}
          strokeDasharray={circ}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="score-value">
        <span className="score-number" style={{ color }}>
          {score}
        </span>
        <span className="score-label">/ 100</span>
      </div>
    </div>
  );
}

export default function Home() {
  const [url, setUrl] = useState("");
  const [data, setData] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(0);
  const [copyToast, setCopyToast] = useState(false);

  // Video generation state
  const [videoStatus, setVideoStatus] = useState<
    "idle" | "generating" | "done" | "error"
  >("idle");
  const [video, setVideo] = useState<VideoResult | null>(null);
  const [videoEta, setVideoEta] = useState(0); // seconds elapsed

  const stepTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const videoEtaTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startStepAnimation = () => {
    setStep(0);
    let s = 0;
    stepTimerRef.current = setInterval(() => {
      s++;
      if (s < STEPS.length) setStep(s);
      else if (stepTimerRef.current) clearInterval(stepTimerRef.current);
    }, 1400);
  };

  // Kick off HeyGen video generation in background after roast data arrives
  const generateVideo = async (roastScript: string) => {
    setVideoStatus("generating");
    setVideoEta(0);

    // ETA timer
    videoEtaTimerRef.current = setInterval(() => {
      setVideoEta((p) => p + 1);
    }, 1000);

    try {
      const res = await fetch("/api/video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ script: roastScript }),
      });
      const result: VideoResult = await res.json();

      if (result.videoUrl) {
        setVideo(result);
        setVideoStatus("done");
      } else {
        // Normalize error — HeyGen may return an object; coerce to string
        const errMsg =
          typeof result.error === "string"
            ? result.error
            : result.error
            ? JSON.stringify(result.error)
            : "Video generation failed";
        setVideo({ ...result, error: errMsg });
        setVideoStatus("error");
      }
    } catch {
      setVideoStatus("error");
    } finally {
      if (videoEtaTimerRef.current) clearInterval(videoEtaTimerRef.current);
    }
  };

  const generate = async () => {
    if (!url.trim()) return;
    setLoading(true);
    setData(null);
    setVideo(null);
    setVideoStatus("idle");
    startStepAnimation();

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim() }),
      });
      const result: AnalysisResult = await res.json();
      setData(result);

      // Start video generation in parallel (non-blocking)
      if (result.roast && !result.error) {
        const script = `${result.verdict ? result.verdict + " " : ""}${result.roast}`;
        generateVideo(script); // fire & forget
      }
    } catch {
      setData({ error: "Something went wrong. Please try again." });
    } finally {
      if (stepTimerRef.current) clearInterval(stepTimerRef.current);
      setLoading(false);
    }
  };

  const copyText = (text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopyToast(true);
      setTimeout(() => setCopyToast(false), 2000);
    });
  };

  const getScoreColor = (score: number) =>
    score >= 70 ? "#4ade80" : score >= 45 ? "#f97316" : "#ef4444";

  const getScoreGradient = (score: number) =>
    score >= 70
      ? "linear-gradient(135deg, #4ade80, #22d3ee)"
      : score >= 45
      ? "linear-gradient(135deg, #f97316, #ef4444)"
      : "linear-gradient(135deg, #ef4444, #7f1d1d)";

  const formatEta = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
  };

  return (
    <>
      <div className="bg-animated" />

      <div className="app-container">
        {/* === HERO === */}
        <header className="hero-header">
          <div className="zara-avatar">🎤</div>

          <div className="hero-badge">
            <span className="dot" />
            AI Influencer · Powered by ZARA
          </div>

          <h1 className="hero-title">
            She&apos;ll roast your
            <br />
            <span className="gradient-text">Amazon listing</span>
          </h1>

          <p className="hero-subtitle">
            Paste any Amazon product URL. ZARA — our savage AI influencer —
            brutally critiques your listing, scores it, gives you viral hooks,
            and delivers it in a lip-synced video. 🔥
          </p>
        </header>

        {/* === INPUT === */}
        <section className="input-section">
          <div className="input-card">
            <span className="input-icon">🛒</span>
            <input
              id="amazon-url-input"
              className="url-input"
              placeholder="https://www.amazon.com/dp/..."
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) =>
                e.key === "Enter" && !loading && generate()
              }
              type="url"
              autoComplete="off"
              spellCheck="false"
            />
            <button
              id="generate-btn"
              className="generate-btn"
              onClick={generate}
              disabled={loading || !url.trim()}
            >
              {loading ? "Roasting…" : "Roast It 🔥"}
            </button>
          </div>
        </section>

        {/* === LOADING === */}
        {loading && (
          <div className="loading-section">
            <div className="loading-card">
              <div className="loading-avatar-wrap">
                <div className="loading-ring" />
                <div style={{ fontSize: 56 }}>🎤</div>
              </div>
              <div className="loading-title">ZARA is getting ready…</div>
              <div className="loading-sub">
                This usually takes 10–20 seconds
              </div>
              <div className="progress-steps">
                {STEPS.map((s, i) => (
                  <div
                    key={i}
                    className={`progress-step ${
                      i < step ? "done" : i === step ? "active" : ""
                    }`}
                  >
                    <div className="step-icon">
                      {i < step ? "✓" : s.emoji}
                    </div>
                    <span>{s.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* === ERROR === */}
        {data?.error && (
          <div className="results-section">
            <div className="glass-card error-card">
              <div className="error-icon">😬</div>
              <div className="error-text">{data.error}</div>
            </div>
          </div>
        )}

        {/* === RESULTS === */}
        {data && !data.error && (
          <section className="results-section">
            {/* Product pill */}
            {(data.listing?.title || data.productName) && (
              <div style={{ display: "flex", justifyContent: "center" }}>
                <div className="product-pill">
                  <span>📦</span>
                  <span className="product-pill-name">
                    {data.listing?.title || data.productName}
                  </span>
                  {data.listing?.price && (
                    <>
                      <span style={{ color: "var(--text-muted)" }}>·</span>
                      <span
                        style={{
                          color: "var(--neon-green)",
                          fontWeight: 600,
                        }}
                      >
                        {data.listing.price}
                      </span>
                    </>
                  )}
                  {data.listing?.rating && (
                    <>
                      <span style={{ color: "var(--text-muted)" }}>·</span>
                      <span>⭐ {data.listing.rating}</span>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* === ROAST CARD === */}
            {data.roast && (
              <div
                className="glass-card roast-card"
                style={{ animation: "fadeInUp 0.4s ease 0.05s both" }}
              >
                <div className="roast-header">
                  <div className="roast-avatar">🎤</div>
                  <div className="roast-meta">
                    <div className="roast-name">ZARA</div>
                    <div className="roast-handle">
                      @zara.ai · AI Influencer
                    </div>
                  </div>
                  {data.verdict && (
                    <div className="verdict-badge">{data.verdict}</div>
                  )}
                </div>
                <p className="roast-text">{data.roast}</p>

                <div style={{ marginTop: 16 }}>
                  <button
                    onClick={() => copyText(data.roast || "")}
                    style={{
                      background: "rgba(168,85,247,0.1)",
                      border: "1px solid rgba(168,85,247,0.2)",
                      borderRadius: 8,
                      padding: "6px 14px",
                      color: "var(--neon-purple)",
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: "pointer",
                      fontFamily: "inherit",
                    }}
                  >
                    📋 Copy Roast
                  </button>
                </div>
              </div>
            )}

            {/* === AUDIO PLAYER === */}
            {data.audio && (
              <div
                className="glass-card audio-card"
                style={{ animation: "fadeInUp 0.4s ease 0.15s both" }}
              >
                <div className="audio-header">
                  <div className="audio-title">
                    🎙️ ZARA&apos;s Voice Roast
                    <span className="audio-live">LIVE</span>
                  </div>
                </div>
                <div className="audio-player-wrapper">
                  <audio controls src={data.audio} style={{ width: "100%" }} />
                </div>
              </div>
            )}

            {/* === HEYGEN VIDEO SECTION === */}
            <div
              className="glass-card video-card"
              style={{ animation: "fadeInUp 0.4s ease 0.2s both" }}
            >
              <div className="card-label">
                <span
                  className="label-dot"
                  style={{ background: "var(--neon-cyan)" }}
                />
                🎬 ZARA&apos;s Video Roast
              </div>

              {videoStatus === "generating" && (
                <div className="video-generating">
                  <div className="video-gen-icon">
                    <div className="video-gen-ring" />
                    🎬
                  </div>
                  <div className="video-gen-title">
                    Rendering ZARA&apos;s video…
                  </div>
                  <div className="video-gen-sub">
                    HeyGen is lip-syncing the avatar — this takes ~1–2 minutes
                  </div>
                  <div className="video-gen-eta">
                    ⏱ {formatEta(videoEta)} elapsed
                  </div>
                  <div className="video-gen-bar-wrap">
                    <div className="video-gen-bar-fill" />
                  </div>
                </div>
              )}

              {videoStatus === "done" && video?.videoUrl && (
                <div className="video-ready">
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      marginBottom: 14,
                    }}
                  >
                    <span
                      style={{
                        background: "rgba(74,222,128,0.12)",
                        border: "1px solid rgba(74,222,128,0.25)",
                        color: "var(--neon-green)",
                        fontSize: 11,
                        fontWeight: 700,
                        padding: "3px 10px",
                        borderRadius: 100,
                        letterSpacing: "0.08em",
                        textTransform: "uppercase",
                      }}
                    >
                      ✓ Video Ready
                    </span>
                    {video.duration && (
                      <span
                        style={{ fontSize: 12, color: "var(--text-muted)" }}
                      >
                        {video.duration.toFixed(1)}s
                      </span>
                    )}
                  </div>

                  <div className="video-player-wrap">
                    <video
                      controls
                      src={video.videoUrl}
                      poster={video.thumbnailUrl}
                      style={{
                        width: "100%",
                        maxHeight: 500,
                        borderRadius: "var(--radius-md)",
                        background: "#000",
                      }}
                    />
                  </div>

                  <div style={{ marginTop: 14, display: "flex", gap: 8 }}>
                    <a
                      href={video.videoUrl}
                      download="zara-roast.mp4"
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        background: "rgba(34,211,238,0.08)",
                        border: "1px solid rgba(34,211,238,0.2)",
                        borderRadius: 8,
                        padding: "6px 14px",
                        color: "var(--neon-cyan)",
                        fontSize: 12,
                        fontWeight: 600,
                        textDecoration: "none",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                      }}
                    >
                      ⬇️ Download MP4
                    </a>
                  </div>
                </div>
              )}

              {videoStatus === "error" && (
                <div
                  style={{
                    padding: "20px 0",
                    color: "var(--text-muted)",
                    fontSize: 14,
                    textAlign: "center",
                  }}
                >
                  <div style={{ fontSize: 36, marginBottom: 10 }}>😓</div>
                  <div>
                    {String(
                      video?.error ||
                        "Video generation failed — check console for details."
                    )}
                  </div>
                  {video?.talkId && (
                    <div
                      style={{ marginTop: 8, fontSize: 12, opacity: 0.6 }}
                    >
                      Talk ID: {video.talkId}
                    </div>
                  )}
                </div>
              )}

              {videoStatus === "idle" && (
                <div
                  style={{
                    padding: "20px 0",
                    color: "var(--text-muted)",
                    fontSize: 14,
                    textAlign: "center",
                    opacity: 0.6,
                  }}
                >
                  Video will generate after roast is ready
                </div>
              )}
            </div>

            {/* === SCORE + BREAKDOWN === */}
            {data.score !== undefined && (
              <div
                className="glass-card"
                style={{
                  animation: "fadeInUp 0.4s ease 0.25s both",
                  background: `linear-gradient(135deg, ${
                    data.score >= 70
                      ? "rgba(74, 222, 128, 0.05)"
                      : data.score >= 45
                      ? "rgba(249, 115, 22, 0.05)"
                      : "rgba(239, 68, 68, 0.05)"
                  }, rgba(0,0,0,0))`,
                  borderColor: `${getScoreColor(data.score)}30`,
                }}
              >
                <div className="card-label">
                  <span
                    className="label-dot"
                    style={{
                      background: getScoreColor(data.score),
                    }}
                  />
                  Listing Score
                </div>
                <div className="score-card">
                  <ScoreCircle score={data.score} />
                  <div className="score-breakdown">
                    {data.scoreBreakdown &&
                      Object.entries(data.scoreBreakdown)
                        .filter(([k]) => k !== "overall")
                        .map(([key, val]) => (
                          <div className="breakdown-row" key={key}>
                            <span className="breakdown-label">{key}</span>
                            <div className="breakdown-bar-bg">
                              <div
                                className="breakdown-bar-fill"
                                style={{
                                  width: `${val}%`,
                                  background: getScoreGradient(val),
                                }}
                              />
                            </div>
                            <span className="breakdown-value">{val}</span>
                          </div>
                        ))}
                  </div>
                </div>
              </div>
            )}

            {/* === RED FLAGS + QUICK FIXES === */}
            <div className="two-col">
              {data.redFlags && data.redFlags.length > 0 && (
                <div
                  className="glass-card"
                  style={{ animation: "fadeInUp 0.4s ease 0.3s both" }}
                >
                  <div className="card-label">
                    <span
                      className="label-dot"
                      style={{ background: "#ef4444" }}
                    />
                    Red Flags
                  </div>
                  <div className="flags-list">
                    {data.redFlags.map((flag, i) => (
                      <div className="flag-item" key={i}>
                        <span className="flag-icon">🚩</span>
                        <span>{flag}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {data.quickFixes && data.quickFixes.length > 0 && (
                <div
                  className="glass-card"
                  style={{ animation: "fadeInUp 0.4s ease 0.35s both" }}
                >
                  <div className="card-label">
                    <span
                      className="label-dot"
                      style={{ background: "#4ade80" }}
                    />
                    Quick Fixes
                  </div>
                  <div className="fixes-list">
                    {data.quickFixes.map((fix, i) => (
                      <div className="fix-item" key={i}>
                        <span className="fix-index">{i + 1}</span>
                        <span>{fix}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* === HOOKS === */}
            {data.hooks && data.hooks.length > 0 && (
              <div
                className="glass-card"
                style={{ animation: "fadeInUp 0.4s ease 0.4s both" }}
              >
                <div className="card-label">
                  <span
                    className="label-dot"
                    style={{ background: "#f97316" }}
                  />
                  Viral TikTok / Reels Hooks
                </div>
                <div className="hooks-grid">
                  {data.hooks.map((hook, i) => (
                    <div className="hook-item" key={i}>
                      <div className="hook-number">{i + 1}</div>
                      <div className="hook-text">{hook}</div>
                      <button
                        className="hook-copy"
                        onClick={() => copyText(hook)}
                        title="Copy hook"
                      >
                        Copy
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* === IMPROVED LISTING === */}
            {data.improved && (
              <div
                className="glass-card"
                style={{ animation: "fadeInUp 0.4s ease 0.45s both" }}
              >
                <div className="card-label">
                  <span
                    className="label-dot"
                    style={{ background: "#4ade80" }}
                  />
                  ✍️ Rewritten Title / Hook
                </div>
                <div className="improved-text">{data.improved}</div>
                <div style={{ marginTop: 12 }}>
                  <button
                    onClick={() => copyText(data.improved || "")}
                    style={{
                      background: "rgba(74,222,128,0.08)",
                      border: "1px solid rgba(74,222,128,0.2)",
                      borderRadius: 8,
                      padding: "6px 14px",
                      color: "var(--neon-green)",
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: "pointer",
                      fontFamily: "inherit",
                    }}
                  >
                    📋 Copy Improved
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {/* === FOOTER === */}
        <footer className="footer">
          Built for <span>Pixii.ai Hackathon</span> · ZARA, the AI Influencer
          🔥
        </footer>
      </div>

      {/* Copy toast */}
      <div className={`copy-toast ${copyToast ? "visible" : ""}`}>
        ✓ Copied to clipboard!
      </div>
    </>
  );
}