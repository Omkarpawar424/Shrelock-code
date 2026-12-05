"""
vector_store.py

Converts every piece of understandable content into embeddings and
stores them in ChromaDB. The collection is always fetched fresh via
get_collection() -- never held as a stale copied variable -- so that
reset_collection() (called before indexing any new project) is always
reflected everywhere, avoiding leftover data from previous projects.
"""

import os
import chromadb
from sentence_transformers import SentenceTransformer
from code_parser import parse_project

print("Loading the embedding model...")
model = SentenceTransformer("all-MiniLM-L6-v2")
print("Model loaded!\n")

client = chromadb.PersistentClient(path="./chroma_data")
_collection = client.get_or_create_collection(name="codebase")


def get_collection():
    """Always returns the CURRENT collection -- never a stale snapshot,
    even right after a reset."""
    return _collection


def reset_collection():
    """Wipes all previously stored entries before indexing a new project,
    so old projects' leftover data never gets mixed into search results."""
    global _collection
    client.delete_collection(name="codebase")
    _collection = client.get_or_create_collection(name="codebase")


def chunk_text(text, chunk_size=800, max_chunks=15):
    chunks = []
    for i in range(0, len(text), chunk_size):
        chunks.append(text[i:i + chunk_size])
        if len(chunks) >= max_chunks:
            break
    return chunks


def build_search_index(folder_path):
    reset_collection()
    parsed_files = parse_project(folder_path)

    documents, metadatas, ids = [], [], []
    seen_ids = set()

    def safe_id(text):
        return text.replace("/", "__").replace(" ", "_")

    def add_entry(text, file, entry_type, name, line):
        base_id = safe_id(f"{file}::{name}::{line}")
        unique_id = base_id
        counter = 1
        while unique_id in seen_ids:
            unique_id = f"{base_id}::{counter}"
            counter += 1
        seen_ids.add(unique_id)

        documents.append(text)
        metadatas.append({"file": file, "type": entry_type, "name": name, "line": line})
        ids.append(unique_id)

    for file_info in parsed_files:
        filename = file_info["file"]

        if file_info["language"] == "python":
            for fn in file_info["functions"]:
                text = f"Function '{fn['name']}' in {filename}: {fn['docstring']}"
                add_entry(text, filename, "function", fn["name"], fn["line"])
            for cls in file_info["classes"]:
                text = f"Class '{cls['name']}' in {filename}: {cls['docstring']}"
                add_entry(text, filename, "class", cls["name"], cls["line"])
        else:
            content = file_info["content"] or ""
            if not content.strip():
                continue
            chunks = chunk_text(content)
            for i, chunk in enumerate(chunks):
                text = f"Content from {filename} (part {i + 1}):\n{chunk}"
                add_entry(text, filename, "file_content", f"chunk{i}", i)

    if not documents:
        print("Warning: no searchable content found.")
        return

    embeddings = model.encode(documents).tolist()
    get_collection().upsert(documents=documents, embeddings=embeddings, metadatas=metadatas, ids=ids)
    print(f"Stored {len(documents)} pieces of content into the search index.\n")


def search_codebase(question, top_n=3):
    question_embedding = model.encode([question]).tolist()
    results = get_collection().query(query_embeddings=question_embedding, n_results=top_n)

    print(f'Question: "{question}"\n')
    for doc, meta, distance in zip(results["documents"][0], results["metadatas"][0], results["distances"][0]):
        print(f"  📍 {meta['file']} — {meta['type']} '{meta['name']}' (distance: {distance:.3f})")


if __name__ == "__main__":
    project_folder = os.path.join(os.path.dirname(__file__), "..", "sample_project")
    build_search_index(project_folder)
    search_codebase("where do we check if a password is correct")