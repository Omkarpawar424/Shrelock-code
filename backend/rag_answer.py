"""
rag_answer.py

RAG pipeline: retrieve relevant code, then generate a grounded answer.
Also returns the single most relevant FILE PATH (from our own retrieval
data, not from the AI's text), so the frontend can reliably highlight
it in the file tree.
"""

import os
from dotenv import load_dotenv
from groq import Groq
from vector_store import build_search_index, model, get_collection

load_dotenv()
client = Groq(api_key=os.environ.get("GROQ_API_KEY"))


def retrieve_relevant_code(question, top_n=3):
    question_embedding = model.encode([question]).tolist()
    results = get_collection().query(query_embeddings=question_embedding, n_results=top_n)

    relevant_pieces = []
    top_file = None

    docs = results["documents"][0]
    metas = results["metadatas"][0]

    if metas:
        top_file = metas[0]["file"]  # closest match = most relevant file, from REAL data

    for doc, meta in zip(docs, metas):
        relevant_pieces.append(f"- {doc} (found in {meta['file']}, line {meta['line']})")

    return "\n".join(relevant_pieces), top_file


def ask_codebase(question):
    """Returns a dict: {answer, top_file} -- top_file is the single most
    relevant file path (from our retrieval system, not the AI's wording),
    used to reliably highlight location in the file tree."""

    relevant_code_info, top_file = retrieve_relevant_code(question)

    prompt = f"""You are a helpful assistant that explains codebases to developers.

Here is some relevant information found in the codebase:
{relevant_code_info}

Based ONLY on the information above, answer this question:
"{question}"

CRITICAL RULE: Only ever mention file names, function names, or class names
that appear EXACTLY as written in the information above. Never guess, assume,
or invent a file/function name based on common naming conventions, even if it
seems likely. If you are not sure, say so instead of guessing.

Rules for your answer:
- Keep it to 1-3 short sentences maximum.
- Be direct and confident only when the information above actually supports it.
- Only add a brief uncertainty note if the information genuinely doesn't cover it."""

    response = client.chat.completions.create(
        model="llama-3.1-8b-instant",
        messages=[{"role": "user", "content": prompt}],
    )

    answer_text = response.choices[0].message.content

    # If the AI's answer indicates it genuinely couldn't find the info,
    # don't claim a confident file location alongside it.
    uncertainty_phrases = [
        "couldn't find", "unable to determine", "don't have enough information",
        "not sure", "no information", "doesn't appear to", "cannot find",
        "not mentioned", "not covered",
    ]
    answer_lower = answer_text.lower()
    is_uncertain = any(phrase in answer_lower for phrase in uncertainty_phrases)

    return {
        "answer": answer_text,
        "top_file": None if is_uncertain else top_file,
    }


if __name__ == "__main__":
    project_folder = os.path.join(os.path.dirname(__file__), "..", "sample_project")
    build_search_index(project_folder)
    result = ask_codebase("Where do we check if a password is correct?")
    print(result)