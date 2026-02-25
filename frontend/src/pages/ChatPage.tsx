import { useEffect, useRef, useState, useCallback } from "react";
import { useAuth } from "../context/AuthContext";
import { trackMetric } from "../api/client";
import { api } from "../api/client";

const MicIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M12 2a3 3 0 0 1 3 3v7a3 3 0 0 1-6 0V5a3 3 0 0 1 3-3Z" />
    <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
    <line x1="12" y1="19" x2="12" y2="22" />
  </svg>
);

const SendIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="m22 2-7 20-4-9-9-4Z" />
    <path d="M22 2 11 13" />
  </svg>
);

export interface Message {
  role: "user" | "assistant";
  content: string;
}

export default function ChatPage() {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [diagnostics, setDiagnostics] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const startListening = useCallback(() => {
    const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!Recognition) return;
    const rec = new Recognition();
    rec.continuous = false;
    rec.interimResults = false;
    rec.lang = "en-US";
    rec.onstart = () => setIsListening(true);
    rec.onend = () => setIsListening(false);
    rec.onresult = (e: SpeechRecognitionEvent) => {
      const t = e.results[e.resultIndex][0].transcript;
      setInput((prev) => (prev ? `${prev} ${t}` : t));
    };
    rec.onerror = () => setIsListening(false);
    rec.start();
  }, []);

  useEffect(() => {
    if (user) {
      trackMetric("page_view", user.role, user.username, { page: "assistant" });
    }
  }, [user]);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function sendMessage(text: string) {
    if (!text.trim() || loading) return;
    const newMessages = [...messages, { role: "user" as const, content: text.trim() }];
    setInput("");
    setError("");
    setDiagnostics(null);
    setMessages(newMessages);
    setLoading(true);
    try {
      const res = await api.chat({
        role: user?.role ?? "FARMER",
        user: user?.username ?? "anonymous",
        messages: newMessages.map((x) => ({ role: x.role, content: x.content })),
        context: undefined,
      });
      if (res.error) {
        setMessages(messages);
        setError(res.error);
        setInput(text);
        if (res.diagnostics) setDiagnostics(res.diagnostics);
      } else {
        setMessages((m) => [...m, { role: "assistant", content: res.reply || "No response." }]);
        if (res.diagnostics) setDiagnostics(res.diagnostics);
      }
    } catch (err) {
      setMessages(messages);
      setError(err instanceof Error ? err.message : "Something went wrong");
      setInput(text);
    } finally {
      setLoading(false);
    }
  }

  function handleSend(e: React.FormEvent) {
    e.preventDefault();
    sendMessage(input.trim());
  }

  if (!user) return null;

  return (
    <div className="chat-page flex flex-col h-full min-h-0">
      <header className="flex-shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] backdrop-blur-sm px-6 py-4">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-lg font-medium text-[var(--text-primary)]">AI Field Assistant</h1>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">
            Advisory support for field incident interpretation
          </p>
        </div>
      </header>

      <div className="chat-conversation flex-1 min-h-0 overflow-y-auto px-6 py-6">
        <div className="max-w-4xl mx-auto">
          <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6">
          {messages.length === 0 && (
            <div className="text-center py-12">
              <p className="text-[var(--text-secondary)] text-base mb-1">
                Ask about crops, forms, drone results, or support.
              </p>
              <p className="text-sm text-[var(--text-muted)]">
                Type a message below to get started.
              </p>
            </div>
          )}
          <div className="space-y-4">
            {messages.map((msg, i) => (
              <div
                key={i}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <span
                  className={`max-w-[85%] rounded-xl px-4 py-2.5 text-sm whitespace-pre-wrap ${
                    msg.role === "user"
                      ? "bg-[var(--accent-primary)] text-white"
                      : "bg-white/5 text-[var(--text-primary)] border border-[var(--border-subtle)]"
                  }`}
                >
                  {msg.content}
                </span>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <span className="rounded-xl bg-white/5 text-[var(--text-muted)] px-4 py-2.5 text-sm border border-[var(--border-subtle)]">
                  …
                </span>
              </div>
            )}
          </div>
          <div ref={scrollRef} />
          </div>
        </div>
      </div>

      <div className="chat-input flex-shrink-0 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-4">
        <div className="max-w-4xl mx-auto">
          {error && <p className="text-sm text-red-300 mb-2">{error}</p>}
          {diagnostics && (
            <p className="text-xs text-[var(--text-muted)] mb-2 font-mono" title="Backend diagnostics">
              Diagnostics: {diagnostics}
            </p>
          )}
          <form onSubmit={handleSend} className="flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type a message…"
              disabled={loading}
              className="flex-1 rounded-lg border border-white/20 bg-black/20 px-3 py-2 text-sm text-[var(--text-primary)] placeholder-white/40 disabled:opacity-60 focus:border-white/40 focus:outline-none transition-colors"
            />
            <button
              type="button"
              onClick={startListening}
              disabled={loading}
              title="Voice input"
              className={`rounded-lg border border-white/20 bg-black/20 p-2 text-white/90 hover:bg-black/30 hover:border-white/30 disabled:opacity-50 transition-colors ${isListening ? "bg-black/40 border-white/40" : ""}`}
            >
              <MicIcon />
            </button>
            <button
              type="submit"
              disabled={loading}
              title="Send"
              className="rounded-lg border border-white/20 bg-black/20 px-3 py-2 text-white/90 hover:bg-black/30 hover:border-white/30 disabled:opacity-50 transition-colors flex items-center gap-1.5"
            >
              <SendIcon />
              <span className="text-sm">Send</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
