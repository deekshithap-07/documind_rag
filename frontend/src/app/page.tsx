"use client";

import React, { useState, useRef } from "react";

interface Citation {
  source: string;
  page: number;
  snippet: string;
}

interface Message {
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export default function DocuMindPage() {
  const [files, setFiles] = useState<FileList | null>(null);
  const [indexedDocs, setIndexedDocs] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string>("");

  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content:
        "Welcome to DocuMind. Upload one or more PDFs on the left to build your vector knowledge base, then ask any question grounded in your documents.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleUpload = async () => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setUploadStatus("Chunking & embedding documents...");

    const formData = new FormData();
    Array.from(files).forEach((file) => formData.append("files", file));

    try {
      const res = await fetch(`${API_URL}/upload`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.detail || "Upload failed");
      }

      const newlyAdded: string[] = data.indexed_files || data.files || [];
      setIndexedDocs((prev) => Array.from(new Set([...prev, ...newlyAdded])));
      setUploadStatus(
        data.status === "already_indexed"
          ? "Already indexed (deduplicated via SHA-256)."
          : `Indexed ${newlyAdded.length} file(s) (${data.total_chunks || 0} chunks).`
      );
      if (fileInputRef.current) fileInputRef.current.value = "";
      setFiles(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error uploading files";
      setUploadStatus(`Error: ${msg}`);
    } finally {
      setUploading(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const userQuestion = input.trim();
    setInput("");
    setMessages((prev) => [...prev, { role: "user", content: userQuestion }]);
    setLoading(true);

    try {
      const res = await fetch(`${API_URL}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: userQuestion }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.detail || "Failed to retrieve answer");
      }

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.answer,
          citations: data.citations || [],
        },
      ]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: `⚠️ ${msg}` },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col md:flex-row font-sans">
      {/* Left Sidebar: Knowledge Base Ingestion */}
      <aside className="w-full md:w-80 bg-slate-900 border-b md:border-b-0 md:border-r border-slate-800 p-6 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <span className="text-2xl">🧠</span>
            <h1 className="text-xl font-bold tracking-tight bg-gradient-to-r from-sky-400 to-indigo-400 bg-clip-text text-transparent">
              DocuMind AI
            </h1>
          </div>
          <p className="text-xs text-slate-400 mb-6">
            Full-Stack RAG Engine • FastAPI + Next.js
          </p>

          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 mb-5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              1. Upload PDF Knowledge Base
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf"
              multiple
              onChange={(e) => setFiles(e.target.files)}
              className="block w-full text-xs text-slate-300 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-sky-500/10 file:text-sky-400 hover:file:bg-sky-500/20 cursor-pointer mb-3"
            />
            <button
              onClick={handleUpload}
              disabled={!files || files.length === 0 || uploading}
              className="w-full py-2.5 px-4 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-sm transition cursor-pointer"
            >
              {uploading ? "Indexing Vectors..." : "Process & Embed PDFs"}
            </button>
            {uploadStatus && (
              <p className="mt-2.5 text-xs text-sky-300 leading-relaxed">
                {uploadStatus}
              </p>
            )}
          </div>

          {/* Indexed Documents List */}
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Active Documents ({indexedDocs.length})
            </h2>
            {indexedDocs.length === 0 ? (
              <p className="text-xs text-slate-500 italic">
                No new PDFs uploaded this session.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {indexedDocs.map((doc, idx) => (
                  <li
                    key={idx}
                    className="text-xs bg-slate-800/70 border border-slate-700/60 rounded-lg px-3 py-2 flex items-center gap-2 truncate"
                  >
                    <span className="text-emerald-400">●</span>
                    <span className="truncate">{doc}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-slate-800 text-[11px] text-slate-500">
          Powered by LangChain • Vector Search • Groq Llama 3.3
        </div>
      </aside>

      {/* Main Panel: RAG Chat Interface */}
      <main className="flex-1 flex flex-col h-screen">
        <header className="px-6 py-4 border-b border-slate-800 bg-slate-900/50 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-200">
              Grounded Document Q&A
            </h2>
            <p className="text-xs text-slate-400">
              Answers are retrieved strictly from your embedded PDF chunks
            </p>
          </div>
          <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            API Connected
          </span>
        </header>

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {messages.map((msg, i) => (
            <div
              key={i}
              className={`flex flex-col max-w-3xl ${
                msg.role === "user" ? "ml-auto items-end" : "mr-auto items-start"
              }`}
            >
              <div
                className={`rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === "user"
                    ? "bg-sky-600 text-white"
                    : "bg-slate-900 border border-slate-800 text-slate-200"
                }`}
              >
                {msg.content}
              </div>

              {/* Source Citations */}
              {msg.citations && msg.citations.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {msg.citations.map((cite, cIdx) => (
                    <div
                      key={cIdx}
                      className="text-xs bg-slate-900/90 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-400 max-w-sm"
                    >
                      <span className="font-semibold text-sky-400">
                        📄 {cite.source} (p. {cite.page})
                      </span>
                      <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">
                        &ldquo;{cite.snippet}&rdquo;
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="mr-auto bg-slate-900 border border-slate-800 rounded-2xl px-4 py-3 text-xs text-slate-400 animate-pulse">
              Retrieving relevant chunks & synthesizing answer...
            </div>
          )}
        </div>

        {/* Input Bar */}
        <form
          onSubmit={handleSendMessage}
          className="p-4 border-t border-slate-800 bg-slate-900/60"
        >
          <div className="max-w-3xl mx-auto flex gap-3">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a question about your uploaded PDFs..."
              className="flex-1 bg-slate-950 border border-slate-800 focus:border-sky-500 focus:outline-none rounded-xl px-4 py-3 text-sm text-slate-100 placeholder-slate-500"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="px-5 py-3 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-sm transition cursor-pointer"
            >
              Send
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}