# 🧠 DocuMind AI — Full-Stack Grounded Document RAG Engine

[![Live Demo](https://img.shields.io/badge/Live_Demo-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://frontend-seven-rust-ssal7az6y1.vercel.app/)
[![FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Next.js](https://img.shields.io/badge/Frontend-Next.js_15-black?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![LangChain](https://img.shields.io/badge/Orchestration-LangChain-1C3C3C?style=for-the-badge)](https://www.langchain.com/)
[![ChromaDB](https://img.shields.io/badge/Vector_DB-ChromaDB-FF6F00?style=for-the-badge)](https://www.trychroma.com/)

**DocuMind AI** is a full-stack Retrieval-Augmented Generation (RAG) web application that enables users to upload PDF documents, index them into a persistent vector knowledge base, and ask natural-language questions grounded strictly in their uploaded content—complete with page-level source citations.

🔗 **Live Application:** [https://frontend-seven-rust-ssal7az6y1.vercel.app/](https://frontend-seven-rust-ssal7az6y1.vercel.app/)

---

## ✨ Key Features

- **Multi-PDF Knowledge Base Ingestion:** Upload one or multiple PDF files through an intuitive drag-and-drop web UI to build a searchable vector store.
- **SHA-256 Content Deduplication:** Computes cryptographic SHA-256 hashes on uploaded files to prevent duplicate chunking and redundant vector embeddings.
- **Semantic Vector Retrieval:** Splits documents using `RecursiveCharacterTextSplitter`, embeds chunks with HuggingFace (`all-MiniLM-L6-v2`), and retrieves top-$k$ relevant context via **ChromaDB**.
- **Grounded LLM Synthesis with Dynamic Model Fallback:** Powered by **Groq** inference with strict context-only prompting to eliminate hallucinations, plus automatic active-model detection via the Groq Models API.
- **Verifiable Page-Level Citations:** Returns the exact source filename, page number, and retrieved text snippet alongside every generated answer.
- **Decoupled Full-Stack Architecture:** Asynchronous **FastAPI** REST backend paired with a responsive **Next.js (TypeScript + Tailwind CSS)** frontend.

---

## 🏗️ System Architecture

```text
┌─────────────────────────────┐        HTTP / REST API        ┌──────────────────────────────────┐
│     Next.js Frontend        │  ──────────────────────────▶  │         FastAPI Backend          │
│  (TypeScript + Tailwind)    │  POST /upload  |  POST /chat  │     (Python + Uvicorn)           │
└─────────────────────────────┘  ◀──────────────────────────  └────────────────┬─────────────────┘
                                    JSON Answer + Citations                    │
                                                                               ▼
                                                              ┌──────────────────────────────────┐
                                                              │      RAG & Vector Pipeline       │
                                                              │  • PyPDFLoader + TextSplitter    │
                                                              │  • SHA-256 Deduplication         │
                                                              │  • HuggingFace Embeddings        │
                                                              │  • ChromaDB Persistent Store     │
                                                              │  • LangChain + Groq LLM API      │
                                                              └──────────────────────────────────┘
