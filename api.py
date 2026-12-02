import hashlib
from dotenv import load_dotenv; load_dotenv()
import os
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

import config
from ingest import load_documents, split_documents, build_vectorstore
from rag_chain import load_vectorstore, get_answer

app = FastAPI(title="DocuMind RAG API", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

indexed_hashes = set()
vectordb_instance = None


def get_or_load_vectordb():
    global vectordb_instance
    if vectordb_instance is not None:
        return vectordb_instance
    if os.path.exists(config.VECTORSTORE_DIR) and os.listdir(config.VECTORSTORE_DIR):
        vectordb_instance = load_vectorstore()
        return vectordb_instance
    return None


class ChatRequest(BaseModel):
    question: str


@app.get("/")
def health_check():
    return {"status": "ok", "service": "DocuMind RAG API"}


@app.post("/upload")
async def upload_pdfs(files: list[UploadFile] = File(...)):
    global vectordb_instance
    os.makedirs(config.DATA_DIR, exist_ok=True)

    saved_files = []
    skipped_files = []

    for file in files:
        content = await file.read()
        file_hash = hashlib.sha256(content).hexdigest()

        if file_hash in indexed_hashes:
            skipped_files.append(file.filename)
            continue

        file_path = os.path.join(config.DATA_DIR, file.filename)
        with open(file_path, "wb") as f:
            f.write(content)

        indexed_hashes.add(file_hash)
        saved_files.append(file.filename)

    if not saved_files and skipped_files:
        return {
            "status": "already_indexed",
            "message": "Document(s) already indexed.",
            "files": skipped_files,
        }

    docs = load_documents()
    chunks = split_documents(docs)
    vectordb_instance = build_vectorstore(chunks)

    return {
        "status": "success",
        "indexed_files": saved_files,
        "skipped_files": skipped_files,
        "total_chunks": len(chunks),
    }


@app.post("/chat")
async def chat_endpoint(req: ChatRequest):
    if not req.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty.")

    db = get_or_load_vectordb()
    if db is None:
        raise HTTPException(
            status_code=400,
            detail="No documents indexed yet. Please upload at least one PDF first.",
        )

    try:
        # rag_chain.get_answer expects (question, vectorstore)
        result = get_answer(req.question, db)
    except Exception as e:
        print(f"CHAT ERROR: {e}")
        raise HTTPException(status_code=500, detail=str(e))

    if isinstance(result, dict):
        answer_text = result.get("answer") or result.get("result") or str(result)
        raw_sources = result.get("source_documents") or result.get("sources") or []
        citations = []
        for doc in raw_sources:
            if hasattr(doc, "metadata"):
                citations.append({
                    "source": os.path.basename(doc.metadata.get("source", "Document")),
                    "page": doc.metadata.get("page", 0) + 1,
                    "snippet": doc.page_content[:220].strip() + "...",
                })
            elif isinstance(doc, dict):
                citations.append(doc)
        return {"answer": answer_text, "citations": citations}

    return {"answer": str(result), "citations": []}