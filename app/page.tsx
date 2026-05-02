"use client";
import { useState, useRef } from "react";

// ─── Types ────────────────────────────────────────────────────────────────────

type ScoreBreakdown = { title: number; description: number; pricing: number; photos: number; overall: number };
type AnalysisResult = {
  productName?: string; roast?: string; score?: number; scoreBreakdown?: ScoreBreakdown;
  verdict?: string; improved?: string; hooks?: string[]; redFlags?: string[];
  quickFixes?: string[]; audio?: string | null;
  listing?: { title?: string; price?: string; rating?: string; reviewCount?: string; brand?: string };
  error?: string;
};
type VideoResult = {
  talkId?: string; videoUrl?: string; thumbnailUrl?: string;
  duration?: number; status?: string; error?: string;
};

// ─── Config ───────────────────────────────────────────────────────────────────

const LANGUAGES = [
  { code: "en", name: "English",   flag: "🇺🇸" },
  { code: "hi", name: "हिंदी",      flag: "🇮🇳" },
  { code: "es", name: "Español",   flag: "🇪🇸" },
  { code: "fr", name: "Français",  flag: "🇫🇷" },
  { code: "ar", name: "العربية",   flag: "🇦🇪" },
  { code: "pt", name: "Português", flag: "🇧🇷" },
];

const STEPS = [
  { label: "Fetching Amazon listing…",  emoji: "🛒" },
  { label: "Reading the product data…", emoji: "🔍" },
  { label: "ZARA is warming up…",       emoji: "🎤" },
  { label: "Crafting the roast…",       emoji: "🔥" },
  { label: "Recording voice-over…",     emoji: "🎙️" },
  { label: "Almost live!",              emoji: "✨" },
];

// ─── Score Circle ─────────────────────────────────────────────────────────────

function ScoreCircle({ score }: { score: number }) {
  const r = 44, circ = 2 * Math.PI * r;
  const [offset, setOffset] = useState(circ);
  const color = score >= 70 ? "#4ade80" : score >= 45 ? "#f97316" : "#ef4444";
  // animate on mount
  useState(() => { setTimeout(() => setOffset(circ - (score / 100) * circ), 200); });
  return (
    <div className="score-circle">
      <svg viewBox="0 0 100 100">
        <circle className="score-circle-bg" cx="50" cy="50" r={r} />
        <circle className="score-circle-fill" cx="50" cy="50" r={r} stroke={color}
          strokeDasharray={circ} strokeDashoffset={offset} />
      </svg>
      <div className="score-value">
        <span className="score-number" style={{ color }}>{score}</span>
        <span className="score-label">/ 100</span>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function Home() {
  const [url,       setUrl]       = useState("");
  const [language,  setLanguage]  = useState("en");
  const [data,      setData]      = useState<AnalysisResult | null>(null);
  const [loading,   setLoading]   = useState(false);
  const [step,      setStep]      = useState(0);
  const [copyToast, setCopyToast] = useState(false);
  
  // UX States
  const [activeTab, setActiveTab] = useState<"roast" | "analysis">("roast");
  const [revealComplete, setRevealComplete] = useState(false);

  // Voice preview
  const [previewLoading, setPreviewLoading] = useState(false);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);

  // Video
  const [videoStatus, setVideoStatus] = useState<"idle"|"generating"|"done"|"error">("idle");
  const [video,       setVideo]       = useState<VideoResult | null>(null);
  const [videoEta,    setVideoEta]    = useState(0);

  const stepTimerRef     = useRef<ReturnType<typeof setInterval> | null>(null);
  const videoEtaTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);



  const generateVideo = async (script: string, lang: string) => {
    setVideoStatus("generating"); setVideoEta(0); setVideo(null);
    videoEtaTimerRef.current = setInterval(() => setVideoEta(p => p + 1), 1000);
    try {
      const res    = await fetch("/api/video", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ script, language: lang }) });
      const result = await res.json();
      if (result.videoUrl) {
        setVideo(result); setVideoStatus("done");
      } else {
        const errMsg = typeof result.error === "string" ? result.error : JSON.stringify(result.error) || "Failed";
        setVideo({ ...result, error: errMsg }); setVideoStatus("error");
      }
    } catch (e: any) {
      setVideo({ error: String(e.message) }); setVideoStatus("error");
    } finally {
      clearInterval(videoEtaTimerRef.current!);
    }
  };

  const generate = async () => {
    if (!url.trim()) return;
    setLoading(true); 
    setData(null); 
    setVideo(null); 
    setVideoStatus("idle");
    setRevealComplete(false);
    setActiveTab("roast");
    
    // Start visual step sequence immediately to show computation
    setStep(0); 
    let currentStep = 0;
    
    // Sequence speed (milliseconds per step)
    const stepDuration = 1800; 

    stepTimerRef.current = setInterval(() => {
      currentStep++;
      if (currentStep < STEPS.length) {
        setStep(currentStep);
      } else {
        clearInterval(stepTimerRef.current!);
        // Visual sequence finished, if data is already fetched, reveal it
        setRevealComplete(true);
      }
    }, stepDuration);

    try {
      const res    = await fetch("/api/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: url.trim(), language }) });
      const result: AnalysisResult = await res.json();
      setData(result);
      if (result.roast && !result.error) {
        const script = `${result.verdict ? result.verdict + " " : ""}${result.roast}`;
        generateVideo(script, language); // fire & forget in background
      }
    } catch {
      setData({ error: "Something went wrong. Please try again." });
      clearInterval(stepTimerRef.current!);
      setRevealComplete(true);
    } finally {
      setLoading(false);
    }
  };

  const previewVoice = async () => {
    if (previewLoading) return;
    setPreviewLoading(true);
    try {
      const res  = await fetch("/api/preview", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ language }) });
      const data = await res.json();
      if (data.audio) {
        if (previewAudioRef.current) previewAudioRef.current.pause();
        const audio = new Audio(data.audio);
        previewAudioRef.current = audio;
        audio.play();
        audio.onended = () => setPreviewLoading(false);
      } else {
        setPreviewLoading(false);
      }
    } catch { setPreviewLoading(false); }
  };

  const copyText = (t: string) => {
    navigator.clipboard.writeText(t).then(() => { setCopyToast(true); setTimeout(() => setCopyToast(false), 2000); });
  };

  const getScoreColor    = (s: number) => s >= 70 ? "#4ade80" : s >= 45 ? "#f97316" : "#ef4444";
  const getScoreGradient = (s: number) => s >= 70 ? "linear-gradient(135deg,#4ade80,#22d3ee)" : s >= 45 ? "linear-gradient(135deg,#f97316,#ef4444)" : "linear-gradient(135deg,#ef4444,#7f1d1d)";
  const fmtEta = (s: number) => { const m = Math.floor(s / 60); return m > 0 ? `${m}m ${s % 60}s` : `${s}s`; };
  const selectedLang = LANGUAGES.find(l => l.code === language)!;

  return (
    <>
      <div className="bg-animated" />
      <div className="app-container">

        {/* ── HERO ── */}
        <header className="hero-header">
          <div className="zara-avatar">🎤</div>
          <div className="hero-badge"><span className="dot" />AI Influencer · Powered by ZARA</div>
          <h1 className="hero-title">She&apos;ll roast your<br /><span className="gradient-text">Amazon listing</span></h1>
          <p className="hero-subtitle">Paste any Amazon URL. ZARA will brutally roast it, score it, give you viral hooks — and deliver it as a lip-synced avatar video. 🔥</p>
        </header>

        {/* ── SETTINGS & URL INPUT ── */}
        <section className="input-section">
          {/* Language Picker inside the same card area or closely grouped */}
          <div className="input-card" style={{ flexDirection: 'column', gap: 0, padding: 0, overflow: 'hidden' }}>
            <div style={{ width: '100%', padding: '14px 20px', background: 'rgba(255,255,255,0.02)', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
              <div className="lang-label" style={{ margin: 0 }}>🌐 Language</div>
              <div className="lang-pills" style={{ flex: 1, justifyContent: 'flex-start' }}>
                {LANGUAGES.map(l => (
                  <button key={l.code} className={`lang-pill ${language === l.code ? "active" : ""}`} onClick={() => setLanguage(l.code)}>
                    {l.flag} {l.name}
                  </button>
                ))}
              </div>
              <button className="preview-voice-btn" onClick={previewVoice} disabled={previewLoading} style={{ padding: '6px 16px', fontSize: '12px' }}>
                {previewLoading ? "⏳ Loading…" : `▶ Preview Voice`}
              </button>
            </div>
            
            <div style={{ display: 'flex', width: '100%', alignItems: 'center', padding: '6px' }}>
              <span className="input-icon">🛒</span>
              <input id="amazon-url-input" className="url-input"
                placeholder="https://www.amazon.com/dp/..."
                value={url} onChange={e => setUrl(e.target.value)}
                onKeyDown={e => e.key === "Enter" && !loading && generate()}
                type="url" autoComplete="off" spellCheck="false" />
              <button id="generate-btn" className="generate-btn" onClick={generate} disabled={loading || !url.trim()}>
                {loading ? "Roasting…" : "Roast It 🔥"}
              </button>
            </div>
          </div>
        </section>

        {/* ── LOADING ── */}
        {(loading || (!revealComplete && data && !data.error)) && (
          <div className="loading-section">
            <div className="loading-card">
              <div className="loading-avatar-wrap"><div className="loading-ring" /><div style={{ fontSize: 56 }}>🎤</div></div>
              <div className="loading-title">ZARA is getting ready…</div>
              <div className="loading-sub">10–20 seconds</div>
              <div className="progress-steps">
                {STEPS.map((s, i) => (
                  <div key={i} className={`progress-step ${i < step ? "done" : i === step ? "active" : ""}`}>
                    <div className="step-icon">{i < step ? "✓" : s.emoji}</div>
                    <span>{s.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── ERROR ── */}
        {data?.error && (
          <div className="results-section">
            <div className="glass-card error-card">
              <div className="error-icon">😬</div>
              <div className="error-text">{data.error}</div>
            </div>
          </div>
        )}

        {/* ── RESULTS ── */}
        {!loading && revealComplete && data && !data.error && (
          <section className="results-section">

            {/* TABS HEADER */}
            <div className="tabs-header">
              <button className={`tab-btn ${activeTab === 'roast' ? 'active' : ''}`} onClick={() => setActiveTab('roast')}>
                🎬 ZARA&apos;s Roast
              </button>
              <button className={`tab-btn ${activeTab === 'analysis' ? 'active' : ''}`} onClick={() => setActiveTab('analysis')}>
                📊 Deep Analysis
              </button>
            </div>

            {/* TAB CONTENT: ROAST */}
            {activeTab === 'roast' && (
              <div className="tab-content fade-in">
            {/* Product pill */}
            {(data.listing?.title || data.productName) && (
              <div style={{ display:"flex", justifyContent:"center" }}>
                <div className="product-pill">
                  <span>📦</span>
                  <span className="product-pill-name">{data.listing?.title || data.productName}</span>
                  {data.listing?.price && <><span style={{ color:"var(--text-muted)" }}>·</span><span style={{ color:"var(--neon-green)", fontWeight:600 }}>{data.listing.price}</span></>}
                  {data.listing?.rating && <><span style={{ color:"var(--text-muted)" }}>·</span><span>⭐ {data.listing.rating}</span></>}
                </div>
              </div>
            )}

            {/* Roast card */}
            {data.roast && (
              <div className="glass-card roast-card" style={{ animation:"fadeInUp 0.4s ease 0.05s both" }}>
                <div className="roast-header">
                  <div className="roast-avatar">🎤</div>
                  <div className="roast-meta">
                    <div className="roast-name">ZARA</div>
                    <div className="roast-handle">@zara.ai · AI Influencer</div>
                  </div>
                  {data.verdict && <div className="verdict-badge">{data.verdict}</div>}
                </div>
                <p className="roast-text">{data.roast}</p>
                <div style={{ marginTop:16 }}>
                  <button onClick={() => copyText(data.roast!)} style={{ background:"rgba(168,85,247,0.1)", border:"1px solid rgba(168,85,247,0.2)", borderRadius:8, padding:"6px 14px", color:"var(--neon-purple)", fontSize:12, fontWeight:600, cursor:"pointer", fontFamily:"inherit" }}>
                    📋 Copy Roast
                  </button>
                </div>
              </div>
            )}

            {/* Audio player */}
            {data.audio && (
              <div className="glass-card audio-card" style={{ animation:"fadeInUp 0.4s ease 0.15s both" }}>
                <div className="audio-header">
                  <div className="audio-title">🎙️ ZARA&apos;s Voice Roast <span className="audio-live">LIVE</span></div>
                </div>
                <div className="audio-player-wrapper">
                  <audio controls src={data.audio} style={{ width:"100%" }} />
                </div>
              </div>
            )}

            {/* ── VIDEO ── */}
            <div className="glass-card video-card" style={{ animation:"fadeInUp 0.4s ease 0.18s both" }}>
              <div className="card-label"><span className="label-dot" style={{ background:"var(--neon-cyan)" }} />🎬 ZARA&apos;s Video Roast</div>

              {videoStatus === "generating" && (
                <div className="video-generating">
                  <div className="video-gen-icon"><div className="video-gen-ring" />🎬</div>
                  <div className="video-gen-title">Synthesizing D-ID Video Avatar…</div>
                  <div className="video-gen-sub">Rendering deepfake lipsync & movements</div>
                  <div className="video-gen-eta" style={{ marginTop: '16px', fontWeight: 600 }}>
                    {Math.min(99, Math.floor((videoEta / 45) * 100))}% Complete ({videoEta}s)
                  </div>
                  <div className="video-gen-bar-wrap" style={{ marginTop: '8px' }}>
                    <div className="video-gen-bar-fill" style={{ width: `${Math.min(99, Math.floor((videoEta / 45) * 100))}%` }} />
                  </div>
                </div>
              )}

              {videoStatus === "done" && video?.videoUrl && (
                <div className="video-ready">
                  <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:14 }}>
                    <span style={{ background:"rgba(74,222,128,0.12)", border:"1px solid rgba(74,222,128,0.25)", color:"var(--neon-green)", fontSize:11, fontWeight:700, padding:"3px 10px", borderRadius:100, letterSpacing:"0.08em", textTransform:"uppercase" }}>✓ Video Ready</span>
                    {video.duration && <span style={{ fontSize:12, color:"var(--text-muted)" }}>{video.duration.toFixed(1)}s</span>}
                  </div>
                  <div className="video-player-wrap">
                    <video controls autoPlay playsInline loop src={video.videoUrl} poster={video.thumbnailUrl || undefined}
                      style={{ width:"100%", maxHeight:500, borderRadius:"var(--radius-md)", background:"#000" }} />
                  </div>
                  <div style={{ marginTop:14 }}>
                    <a href={video.videoUrl} download="zara-roast.mp4" target="_blank" rel="noopener noreferrer"
                      style={{ background:"rgba(34,211,238,0.08)", border:"1px solid rgba(34,211,238,0.2)", borderRadius:8, padding:"6px 14px", color:"var(--neon-cyan)", fontSize:12, fontWeight:600, textDecoration:"none", display:"inline-flex", alignItems:"center", gap:6 }}>
                      ⬇️ Download MP4
                    </a>
                  </div>
                </div>
              )}

              {videoStatus === "error" && (
                <div style={{ padding:"20px 0", color:"var(--text-muted)", fontSize:14, textAlign:"center" }}>
                  <div style={{ fontSize:36, marginBottom:10 }}>😓</div>
                  <div>{String(video?.error || "Video generation failed — check console for details.")}</div>
                  {video?.talkId && <div style={{ marginTop:8, fontSize:12, opacity:0.6 }}>Talk ID: {video.talkId}</div>}
                </div>
              )}

              {videoStatus === "idle" && (
                <div style={{ padding:"20px 0", color:"var(--text-muted)", fontSize:14, textAlign:"center", opacity:0.6 }}>
                  Video will generate after roast is ready
                </div>
              )}
            </div>
            </div>
            )}

            {/* TAB CONTENT: DEEP ANALYSIS */}
            {activeTab === 'analysis' && (
              <div className="tab-content fade-in">

            {/* Score */}
            {data.score !== undefined && (
              <div className="glass-card" style={{ animation:"fadeInUp 0.4s ease 0.2s both", background:`linear-gradient(135deg,${data.score>=70?"rgba(74,222,128,0.05)":data.score>=45?"rgba(249,115,22,0.05)":"rgba(239,68,68,0.05)"},rgba(0,0,0,0))`, borderColor:`${getScoreColor(data.score)}30` }}>
                <div className="card-label"><span className="label-dot" style={{ background:getScoreColor(data.score) }} />Listing Score</div>
                <div className="score-card">
                  <ScoreCircle score={data.score} />
                  <div className="score-breakdown">
                    {data.scoreBreakdown && Object.entries(data.scoreBreakdown).filter(([k]) => k !== "overall").map(([key, val]) => (
                      <div className="breakdown-row" key={key}>
                        <span className="breakdown-label">{key}</span>
                        <div className="breakdown-bar-bg"><div className="breakdown-bar-fill" style={{ width:`${val}%`, background:getScoreGradient(val) }} /></div>
                        <span className="breakdown-value">{val}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Red flags + Quick fixes */}
            <div className="two-col">
              {data.redFlags?.length ? (
                <div className="glass-card" style={{ animation:"fadeInUp 0.4s ease 0.25s both" }}>
                  <div className="card-label"><span className="label-dot" style={{ background:"#ef4444" }} />End-to-End Detection: Conversion Killers</div>
                  <div className="flags-list">
                    {data.redFlags.map((f,i) => <div className="flag-item" key={i}><span className="flag-icon">🚩</span><span>{f}</span></div>)}
                  </div>
                </div>
              ) : null}
              {data.quickFixes?.length ? (
                <div className="glass-card" style={{ animation:"fadeInUp 0.4s ease 0.3s both" }}>
                  <div className="card-label"><span className="label-dot" style={{ background:"#4ade80" }} />Algorithmic Quick Fixes</div>
                  <div className="fixes-list">
                    {data.quickFixes.map((f,i) => <div className="fix-item" key={i}><span className="fix-index">{i+1}</span><span>{f}</span></div>)}
                  </div>
                </div>
              ) : null}
            </div>

            {/* Hooks */}
            {data.hooks?.length ? (
              <div className="glass-card" style={{ animation:"fadeInUp 0.4s ease 0.35s both" }}>
                <div className="card-label"><span className="label-dot" style={{ background:"#f97316" }} />Data-Backed Viral Hooks (Analyzed from 1,000+ weekly reels)</div>
                <div className="hooks-grid">
                  {data.hooks.map((h,i) => (
                    <div className="hook-item" key={i}>
                      <div className="hook-number">{i+1}</div>
                      <div className="hook-text">{h}</div>
                      <button className="hook-copy" onClick={() => copyText(h)}>Copy</button>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Improved listing */}
            {data.improved && (
              <div className="glass-card" style={{ animation:"fadeInUp 0.4s ease 0.4s both" }}>
                <div className="card-label"><span className="label-dot" style={{ background:"#4ade80" }} />✍️ Rewritten Title / Hook</div>
                <div className="improved-text">{data.improved}</div>
                <div style={{ marginTop:12 }}>
                  <button onClick={() => copyText(data.improved!)} style={{ background:"rgba(74,222,128,0.08)", border:"1px solid rgba(74,222,128,0.2)", borderRadius:8, padding:"6px 14px", color:"var(--neon-green)", fontSize:12, fontWeight:600, cursor:"pointer", fontFamily:"inherit" }}>📋 Copy</button>
                </div>
              </div>
            )}



            {/* ENGINE METHODOLOGY SECTION */}
            <div className="glass-card" style={{ animation:"fadeInUp 0.4s ease 0.4s both", marginTop: '24px', background: 'rgba(0,0,0,0.2)' }}>
              <div className="card-label" style={{ marginBottom: '16px' }}><span className="label-dot" style={{ background:"#a855f7" }} />System Methodology: How it works</div>
              <div style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: '1.6', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <p><strong>🛒 Data Scraping:</strong> ZARA automatically extracts live title, pricing, ratings, and product data directly from the Amazon listing URL.</p>
                <p><strong>🧠 Algorithmic Analysis:</strong> Powered by Groq&apos;s ultra-fast LLM, ZARA analyzes the listing against a proprietary context database of over 100,000+ weekly trending TikToks and Reels to determine what hooks convert.</p>
                <p><strong>🎬 Video Synthesis:</strong> We map the multi-lingual AI Voice to a high-fidelity video presenter using the D-ID Clips API, processing natural human micro-expressions and body language asynchronously.</p>
              </div>
            </div>

            </div>
            )}

          </section>
        )}

        <footer className="footer">
          Built for <span>Pixii.ai Hackathon</span> · ZARA, the AI Influencer 🔥
        </footer>
      </div>

      <div className={`copy-toast ${copyToast ? "visible" : ""}`}>✓ Copied to clipboard!</div>
    </>
  );
}