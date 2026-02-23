import { useState, useRef, useEffect, useImperativeHandle, forwardRef } from "react";
import { motion } from "framer-motion";
import { api } from "../api/client";

export interface Message {
  role: "user" | "assistant";
  content: string;
}

export interface ChatSectionRef {
  sendMessage: (text: string) => void;
}

interface ChatSectionProps {
  role: string;
  user: string;
  context?: string | null;
}

const ChatSection = forwardRef<ChatSectionRef, ChatSectionProps>(function ChatSection(
  { role, user, context },
  ref
) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [diagnostics, setDiagnostics] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = async (text: string) => {
    if (!text.trim() || loading) return;
    const newMessages = [...messages, { role: "user" as const, content: text.trim() }];
    setInput("");
    setError("");
    setDiagnostics(null);
    setMessages(newMessages);
    setLoading(true);
    try {
      const res = await api.chat({
        role,
        user,
        messages: newMessages.map((x) => ({ role: x.role, content: x.content })),
        context: context ?? undefined,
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
  };

  useImperativeHandle(ref, () => ({ sendMessage }), [role, user, context, messages]);

  function handleSend(e: React.FormEvent) {
    e.preventDefault();
    sendMessage(input.trim());
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="rounded-lg border border-stone-200 bg-white p-6 hover:shadow-md transition-shadow"
    >
      <h2 className="text-base font-medium text-stone-800 mb-4">Chat</h2>
      <div className="flex flex-col h-80">
        <div className="flex-1 overflow-y-auto space-y-3 mb-4 min-h-0">
          {messages.length === 0 && (
            <p className="text-sm text-stone-500">Ask about crops, forms, drone results, or support.</p>
          )}
          {messages.map((msg, i) => (
            <div
              key={i}
              className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <span
                className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${
                  msg.role === "user"
                    ? "bg-stone-800 text-white"
                    : "bg-stone-100 text-stone-800"
                }`}
              >
                {msg.content}
              </span>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <span className="rounded-lg bg-stone-100 px-3 py-2 text-sm text-stone-500">
                …
              </span>
            </div>
          )}
          <div ref={bottomRef} />
        </div>
        {error && <p className="text-sm text-red-600 mb-2">{error}</p>}
        {diagnostics && (
          <p className="text-xs text-stone-500 mb-2 font-mono" title="Backend diagnostics">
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
            className="flex-1 rounded border border-stone-300 px-3 py-2 text-sm text-stone-800 disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded bg-stone-800 text-white px-4 py-2 text-sm font-medium disabled:opacity-60"
          >
            Send
          </button>
        </form>
      </div>
    </motion.section>
  );
});
export default ChatSection;

