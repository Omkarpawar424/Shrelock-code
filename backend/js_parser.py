"""
js_parser.py

Parses JavaScript/JSX files using tree-sitter, producing the SAME
output shape as our Python parser (functions, classes, imports) --
so everything downstream (graph, search, tour) works identically
regardless of which language a file is written in.
"""

import os
from tree_sitter import Language, Parser
import tree_sitter_javascript as tsjavascript

JS_LANGUAGE = Language(tsjavascript.language())
parser = Parser(JS_LANGUAGE)


def get_node_text(node, source_code):
    return source_code[node.start_byte:node.end_byte].decode("utf-8")


def parse_javascript_file(file_path, relative_path):
    with open(file_path, "rb") as f:
        source_code = f.read()

    tree = parser.parse(source_code)
    root = tree.root_node

    functions = []
    classes = []
    imports = []

    def walk(node):
        # Regular function declarations: function myFunc() {}
        if node.type == "function_declaration":
            name_node = node.child_by_field_name("name")
            if name_node:
                functions.append({
                    "name": get_node_text(name_node, source_code),
                    "line": node.start_point[0] + 1,
                    "docstring": "(no description written)",
                })

        # Arrow functions/const functions: const myFunc = () => {}
        elif node.type == "variable_declarator":
            name_node = node.child_by_field_name("name")
            value_node = node.child_by_field_name("value")
            if name_node and value_node and value_node.type == "arrow_function":
                functions.append({
                    "name": get_node_text(name_node, source_code),
                    "line": node.start_point[0] + 1,
                    "docstring": "(no description written)",
                })

        # Class declarations: class MyClass {}
        elif node.type == "class_declaration":
            name_node = node.child_by_field_name("name")
            if name_node:
                classes.append({
                    "name": get_node_text(name_node, source_code),
                    "line": node.start_point[0] + 1,
                    "docstring": "(no description written)",
                })

        # Import statements: import x from 'y'
        elif node.type == "import_statement":
            source_node = node.child_by_field_name("source")
            if source_node:
                import_path = get_node_text(source_node, source_code).strip("'\"")
                imports.append(import_path)

        for child in node.children:
            walk(child)

    walk(root)

    return {
        "file": relative_path,
        "name": os.path.basename(file_path),
        "language": "javascript",
        "functions": functions,
        "classes": classes,
        "imports": imports,
        "content": None,
    }


if __name__ == "__main__":
    # Quick standalone test
    test_code = b"""
import React from 'react';
import { useState } from './hooks';

function greet(name) {
    return "Hello " + name;
}

const add = (a, b) => a + b;

class Calculator {
    constructor() {}
}
"""
    with open("_test.js", "wb") as f:
        f.write(test_code)

    result = parse_javascript_file("_test.js", "_test.js")
    print(result)

    os.remove("_test.js")

 