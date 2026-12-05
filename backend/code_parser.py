"""
code_parser.py

Reads files in a codebase and extracts useful information.
- Python files (.py): deep structural analysis via Python's ast module
- JavaScript/JSX files (.js, .jsx): deep structural analysis via tree-sitter
- Other text-based files (HTML, CSS, JSON, etc.): raw content, searchable
  but not structurally analyzed
"""

import ast
import os
from js_parser import parse_javascript_file

TEXT_EXTENSIONS = {
    ".html", ".css", ".ts", ".tsx",
    ".json", ".md", ".txt", ".yml", ".yaml", ".sql",
}

JS_EXTENSIONS = {".js", ".jsx"}

IGNORED_DIRS = {"venv", "env", "__pycache__", ".git", "node_modules", "chroma_data", "dist", "build"}


def parse_python_file(file_path, relative_path):
    with open(file_path, "r", encoding="utf-8") as f:
        source_code = f.read()

    tree = ast.parse(source_code)

    functions = []
    classes = []
    imports = []

    for node in ast.walk(tree):
        if isinstance(node, ast.FunctionDef):
            functions.append({
                "name": node.name,
                "line": node.lineno,
                "docstring": ast.get_docstring(node) or "(no description written)"
            })
        elif isinstance(node, ast.ClassDef):
            classes.append({
                "name": node.name,
                "line": node.lineno,
                "docstring": ast.get_docstring(node) or "(no description written)"
            })
        elif isinstance(node, ast.Import):
            for alias in node.names:
                imports.append(alias.name)
        elif isinstance(node, ast.ImportFrom):
            if node.module:
                imports.append(node.module)

    return {
        "file": relative_path,
        "name": os.path.basename(file_path),
        "language": "python",
        "functions": functions,
        "classes": classes,
        "imports": imports,
        "content": None,
    }


def parse_generic_file(file_path, relative_path):
    ext = os.path.splitext(file_path)[1]

    try:
        with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
            content = f.read()
    except Exception:
        content = ""

    return {
        "file": relative_path,
        "name": os.path.basename(file_path),
        "language": ext.replace(".", ""),
        "functions": [],
        "classes": [],
        "imports": [],
        "content": content,
    }


def parse_project(folder_path):
    results = []

    for root, dirs, files in os.walk(folder_path):
        dirs[:] = [d for d in dirs if d not in IGNORED_DIRS]

        for filename in files:
            full_path = os.path.join(root, filename)
            relative_path = os.path.relpath(full_path, folder_path).replace("\\", "/")
            ext = os.path.splitext(filename)[1]

            try:
                if ext == ".py":
                    results.append(parse_python_file(full_path, relative_path))
                elif ext in JS_EXTENSIONS:
                    results.append(parse_javascript_file(full_path, relative_path))
                elif ext in TEXT_EXTENSIONS:
                    results.append(parse_generic_file(full_path, relative_path))
            except Exception as e:
                print(f"Skipped {full_path}: {e}")

    return results


if __name__ == "__main__":
    project_folder = os.path.join(os.path.dirname(__file__), "..", "sample_project")
    parsed_data = parse_project(project_folder)
    for file_info in parsed_data:
        print(f"\n📄 {file_info['file']} ({file_info['language']})")