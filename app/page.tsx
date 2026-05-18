"use client";

import { useState } from "react";

type Platform = "linkedin" | "instagram";

type Post = {
  platform: Platform;
  body: string;
  hashtags: string[];
};

const TONES = [
  "Professional",
  "Conversational",
  "Bold & punchy",
  "Inspirational",
  "Witty",
  "Educational",
];

const PLATFORM_META: Record<
  Platform,
  { label: string; handle: string; initial: string; limit: number }
> = {
  linkedin: { label: "LinkedIn", handle: "Your Name · 1st", initial: "Y", limit: 3000 },
  instagram: { label: "Instagram", handle: "yourbrand", initial: "Y", limit: 2200 },
};

export default function Home() {
  const [topic, setTopic] = useState("");
  const [tone, setTone] = useState(TONES[0]);
  const [platforms, setPlatforms] = useState<Platform[]>(["linkedin", "instagram"]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [posts, setPosts] = useState<Post[]>([]);

  const togglePlatform = (p: Platform) => {
    setPlatforms((prev) =>
      prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p],
    );
  };

  const generate = async () => {
    setLoading(true);
    setError("");
    setPosts([]);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, tone, platforms }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Something went wrong.");
        return;
      }
      setPosts(data.posts ?? []);
    } catch {
      setError("Could not reach the server.");
    } finally {
      setLoading(false);
    }
  };

  const canGenerate = topic.trim().length > 0 && platforms.length > 0 && !loading;

  return (
    <main className="layout">
      <div className="header">
        <h1>Social Media Post Generator</h1>
        <p>Turn an idea into platform-ready LinkedIn and Instagram posts.</p>
      </div>

      <div className="grid">
        <div className="panel">
          <div className="field">
            <label htmlFor="topic">What is the post about?</label>
            <textarea
              id="topic"
              rows={5}
              placeholder="e.g. We just shipped a feature that cuts onboarding time in half..."
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="tone">Tone</label>
            <select id="tone" value={tone} onChange={(e) => setTone(e.target.value)}>
              {TONES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label>Platforms</label>
            <div className="platforms">
              {(Object.keys(PLATFORM_META) as Platform[]).map((p) => (
                <label
                  key={p}
                  className={`platform-toggle ${platforms.includes(p) ? "active" : ""}`}
                >
                  <input
                    type="checkbox"
                    checked={platforms.includes(p)}
                    onChange={() => togglePlatform(p)}
                  />
                  {PLATFORM_META[p].label}
                </label>
              ))}
            </div>
          </div>

          <button className="generate" onClick={generate} disabled={!canGenerate}>
            {loading ? "Generating…" : "Generate posts"}
          </button>

          {error && <div className="error">{error}</div>}
        </div>

        <div className="results">
          {posts.length === 0 && !loading && (
            <div className="empty">Your generated posts will appear here.</div>
          )}
          {loading && <div className="empty">Writing your posts…</div>}
          {posts.map((post) => (
            <PostCard key={post.platform} post={post} />
          ))}
        </div>
      </div>
    </main>
  );
}

function PostCard({ post }: { post: Post }) {
  const meta = PLATFORM_META[post.platform];
  const hashtagLine = post.hashtags.map((h) => `#${h}`).join(" ");
  const initialText = hashtagLine ? `${post.body}\n\n${hashtagLine}` : post.body;

  const [text, setText] = useState(initialText);
  const [copied, setCopied] = useState(false);

  const count = text.length;
  const over = count > meta.limit;

  const copy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="post-card">
      <div className="post-head">
        <div className={`avatar ${post.platform}`}>{meta.initial}</div>
        <div>
          <div className="name">{meta.label} preview</div>
          <div className="sub">{meta.handle}</div>
        </div>
        <div className={`char-count ${over ? "over" : ""}`}>
          {count.toLocaleString()} / {meta.limit.toLocaleString()}
        </div>
      </div>
      <textarea
        className="post-edit"
        rows={9}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <button className="copy-btn" onClick={copy}>
        {copied ? "Copied!" : "Copy post"}
      </button>
    </div>
  );
}
