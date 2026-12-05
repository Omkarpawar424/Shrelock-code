"""
dependency_graph.py

Builds a graph where each file (identified by its full relative path)
is a node, and imports become edges. Matching is done by comparing
the imported name to file BASENAMES, then connecting to the correct
full path -- if a basename is ambiguous (multiple files share a name
in different folders), we skip that edge rather than guess wrong.
"""

import os
import networkx as nx
from code_parser import parse_project


def build_dependency_graph(folder_path):
    parsed_files = parse_project(folder_path)

    graph = nx.DiGraph()

    # Map each file's basename to the list of full paths that share it
    basename_to_paths = {}
    for file_info in parsed_files:
        node_id = file_info["file"]
        graph.add_node(node_id)
        basename = file_info["name"]
        basename_to_paths.setdefault(basename, []).append(node_id)

    for file_info in parsed_files:
        current_file = file_info["file"]
        for imported_name in file_info["imports"]:
            # Strip common JS-style prefixes like "./" or "../"
            cleaned = imported_name.lstrip("./")
            last_part = cleaned.split("/")[-1].split(".")[-1]

            # Try matching against both Python and JS/JSX file extensions
            possible_basenames = [last_part + ".py", last_part + ".js", last_part + ".jsx"]

            matched = False
            for possible_basename in possible_basenames:
                candidates = basename_to_paths.get(possible_basename, [])
                if len(candidates) == 1 and candidates[0] != current_file:
                    graph.add_edge(current_file, candidates[0])
                    matched = True
                    break

    return graph


def print_graph_summary(graph):
    print("\n🗺️  DEPENDENCY MAP\n")
    for node in graph.nodes:
        deps = list(graph.successors(node))
        print(f"   {node}  →  {deps if deps else 'nothing else'}")


if __name__ == "__main__":
    project_folder = os.path.join(os.path.dirname(__file__), "..", "sample_project")
    graph = build_dependency_graph(project_folder)
    print_graph_summary(graph)