"""
main.py
"""

import os
import time
import zipfile
from fastapi import FastAPI, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from rag_answer import ask_codebase, build_search_index
from dependency_graph import build_dependency_graph
from code_parser import parse_project

app = FastAPI(title="Codebase Assistant API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"],
)


class QuestionRequest(BaseModel):
    question: str


CURRENT_PROJECT_FOLDER = os.path.join(os.path.dirname(__file__), "..", "sample_project")


@app.on_event("startup")
def startup_event():
    build_search_index(CURRENT_PROJECT_FOLDER)
    print("Server ready! Search index built.")


@app.get("/")
def read_root():
    return {"message": "Codebase Assistant API is running!"}


@app.get("/current-project")
def get_current_project():
    is_sample = "sample_project" in CURRENT_PROJECT_FOLDER
    return {"project_name": os.path.basename(CURRENT_PROJECT_FOLDER), "is_sample": is_sample}


@app.post("/ask")
def ask_question(request: QuestionRequest):
    result = ask_codebase(request.question)
    return {"question": request.question, "answer": result["answer"], "top_file": result["top_file"]}


@app.post("/upload")
async def upload_codebase(file: UploadFile = File(...)):
    global CURRENT_PROJECT_FOLDER

    uploads_dir = os.path.join(os.path.dirname(__file__), "..", "uploaded_projects")
    os.makedirs(uploads_dir, exist_ok=True)

    unique_name = f"project_{int(time.time())}"
    extract_path = os.path.join(uploads_dir, unique_name)
    os.makedirs(extract_path)

    zip_path = os.path.join(uploads_dir, f"{unique_name}.zip")
    with open(zip_path, "wb") as f:
        content = await file.read()
        f.write(content)

    with zipfile.ZipFile(zip_path, "r") as zip_ref:
        zip_ref.extractall(extract_path)

    contents = os.listdir(extract_path)
    if len(contents) == 1 and os.path.isdir(os.path.join(extract_path, contents[0])):
        extract_path = os.path.join(extract_path, contents[0])

    CURRENT_PROJECT_FOLDER = extract_path
    build_search_index(CURRENT_PROJECT_FOLDER)

    parsed_files = parse_project(CURRENT_PROJECT_FOLDER)
    total_functions = sum(len(f["functions"]) for f in parsed_files)
    total_classes = sum(len(f["classes"]) for f in parsed_files)

    return {
        "message": "Codebase uploaded and analyzed successfully!",
        "files_found": len(parsed_files),
        "functions_found": total_functions,
        "classes_found": total_classes,
    }


@app.get("/graph")
def get_graph_data():
    project_folder = CURRENT_PROJECT_FOLDER
    graph = build_dependency_graph(project_folder)
    parsed_files = parse_project(project_folder)

    nodes = []
    for file_info in parsed_files:
        node_id = file_info["file"]
        incoming = len(list(graph.predecessors(node_id))) if node_id in graph else 0
        outgoing = len(list(graph.successors(node_id))) if node_id in graph else 0

        nodes.append({
            "id": node_id,
            "name": file_info["name"],
            "language": file_info["language"],
            "connections": incoming + outgoing,
            "function_count": len(file_info["functions"]),
            "class_count": len(file_info["classes"]),
            "functions": [fn["name"] for fn in file_info["functions"]],
        })

    edges = [{"source": s, "target": t} for s, t in graph.edges]
    return {"nodes": nodes, "edges": edges}

@app.get("/impact/{file_path:path}")
def get_impact_analysis(file_path: str):
    """
    Given a file, traces every file that depends on it (directly or
    indirectly) -- i.e. everything that could break if this file changes.
    """
    project_folder = CURRENT_PROJECT_FOLDER
    graph = build_dependency_graph(project_folder)

    if file_path not in graph:
        return {
            "file": file_path,
            "direct_impact": [],
            "full_impact": [],
            "risk_level": "unknown",
            "debug_available_files": list(graph.nodes),
        }

    # Direct impact: files that import this one directly
    direct_impact = list(graph.predecessors(file_path))

    # Full impact: everything upstream, even indirectly (A depends on B depends on C)
    full_impact = list(nx_ancestors_safe(graph, file_path))

    total_files = len(graph.nodes)
    impact_ratio = len(full_impact) / total_files if total_files > 0 else 0

    if impact_ratio > 0.3:
        risk_level = "high"
    elif impact_ratio > 0.1:
        risk_level = "medium"
    else:
        risk_level = "low"

    return {
        "file": file_path,
        "direct_impact": direct_impact,
        "full_impact": full_impact,
        "total_affected": len(full_impact),
        "risk_level": risk_level,
    }


def nx_ancestors_safe(graph, node):
    """Returns every node that can reach 'node' -- i.e. everything
    that depends on it, directly or through a chain of other files."""
    import networkx as nx
    try:
        return nx.ancestors(graph, node)
    except Exception:
        return set()


@app.get("/file-tree")
def get_file_tree():
    """
    Returns the project's real folder/file structure as a nested tree,
    so the frontend can render it and highlight a specific file --
    used by the 'locate this file' feature.
    """
    parsed_files = parse_project(CURRENT_PROJECT_FOLDER)

    root = {"name": os.path.basename(CURRENT_PROJECT_FOLDER) or "project", "type": "folder", "children": {}}

    for file_info in parsed_files:
        parts = file_info["file"].split("/")
        current = root
        for i, part in enumerate(parts):
            is_last = i == len(parts) - 1
            if is_last:
                current["children"][part] = {"name": part, "type": "file", "path": file_info["file"]}
            else:
                if part not in current["children"] or current["children"][part]["type"] != "folder":
                    current["children"][part] = {"name": part, "type": "folder", "children": {}}
                current = current["children"][part]

    def convert(node):
        if node["type"] == "file":
            return node
        return {
            "name": node["name"],
            "type": "folder",
            "children": [convert(child) for child in node["children"].values()],
        }

    return convert(root)


@app.get("/tour")
def get_code_tour():
    project_folder = CURRENT_PROJECT_FOLDER
    graph = build_dependency_graph(project_folder)
    parsed_files = parse_project(project_folder)

    file_importance = []
    for node in graph.nodes:
        incoming = len(list(graph.predecessors(node)))
        outgoing = len(list(graph.successors(node)))
        file_importance.append((node, incoming + outgoing))

    file_importance.sort(key=lambda x: x[1], reverse=True)

    tour_steps = []
    for filename, connections in file_importance:
        file_info = next((f for f in parsed_files if f["file"] == filename), None)
        if not file_info:
            continue

        question = f"What is the purpose of {filename} and what does it do?"
        result = ask_codebase(question)

        depends_on = list(graph.successors(filename))
        used_by = list(graph.predecessors(filename))

        tour_steps.append({
            "file": filename,
            "connections": connections,
            "explanation": result["answer"],
            "depends_on": depends_on,
            "used_by": used_by,
            "functions": [fn["name"] for fn in file_info["functions"]],
        })

    return {"steps": tour_steps}