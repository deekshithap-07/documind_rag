import os
import requests
from langchain_community.vectorstores import Chroma
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_groq import ChatGroq
from langchain_core.prompts import ChatPromptTemplate

import config

PROMPT_TEMPLATE = """You are a helpful assistant that answers questions using ONLY the context provided below, which was retrieved from the user's own documents.

Rules:
- If the answer is not contained in the context, say "I couldn't find that in the provided documents." instead of guessing.
- Be concise and direct.
- When useful, refer to specific facts from the context rather than paraphrasing loosely.

Context:
{context}

Question: {question}
Answer:"""


def get_embeddings():
    model_name = getattr(config, "EMBEDDING_MODEL", "sentence-transformers/all-MiniLM-L6-v2")
    return HuggingFaceEmbeddings(model_name=model_name)


def load_vectorstore():
    embeddings = get_embeddings()
    return Chroma(
        persist_directory=config.VECTORSTORE_DIR,
        embedding_function=embeddings,
    )


def get_active_groq_llm(temperature: float = 0.2):
    api_key = os.environ.get("GROQ_API_KEY", "")
    configured_model = getattr(config, "LLM_MODEL", "")
    preferred = [
        configured_model,
        "llama-3.3-70b-versatile",
        "llama-3.1-8b-instant",
        "openai/gpt-oss-120b",
        "qwen/qwen3-32b",
        "gemma2-9b-it",
        "mixtral-8x7b-32768",
    ]
    preferred = [m for m in preferred if m]

    try:
        res = requests.get(
            "https://api.groq.com/openai/v1/models",
            headers={"Authorization": f"Bearer {api_key}"},
            timeout=5,
        )
        if res.status_code == 200:
            available = [
                m["id"]
                for m in res.json().get("data", [])
                if not any(x in m["id"] for x in ("whisper", "guard", "tts", "safeguard"))
            ]
            for model_id in preferred:
                if model_id in available:
                    return ChatGroq(model=model_id, temperature=temperature)
            if available:
                return ChatGroq(model=available[0], temperature=temperature)
    except Exception as e:
        print(f"Groq model lookup fallback: {e}")

    return ChatGroq(model="llama-3.1-8b-instant", temperature=temperature)


def get_answer(question: str, vectorstore):
    top_k = getattr(config, "TOP_K", 4)
    results = vectorstore.similarity_search_with_score(question, k=top_k)

    if not results:
        return {
            "answer": "I couldn't find that in the provided documents.",
            "source_documents": [],
        }

    docs = [doc for doc, _score in results]
    context = "\n\n---\n\n".join(doc.page_content for doc in docs)

    prompt = ChatPromptTemplate.from_template(PROMPT_TEMPLATE)
    llm = get_active_groq_llm(temperature=0.2)
    chain = prompt | llm

    response = chain.invoke({"context": context, "question": question})
    answer_text = response.content if hasattr(response, "content") else str(response)

    return {
        "answer": answer_text,
        "source_documents": docs,
    }