import { useState, useRef, useEffect, useMemo } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import { EffectComposer, Bloom } from "@react-three/postprocessing";
import * as THREE from "three";
import SherlockMascot from "./SherlockMascot";
import "./App.css";

function computeLayout(nodes, edges) {
  const positions = {};
  nodes.forEach((node) => {
    positions[node.id] = new THREE.Vector3(
      (Math.random() - 0.5) * 2.5,
      (Math.random() - 0.5) * 2.5,
      (Math.random() - 0.5) * 2.5
    );
  });

  for (let iteration = 0; iteration < 150; iteration++) {
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = positions[nodes[i].id];
        const b = positions[nodes[j].id];
        const diff = new THREE.Vector3().subVectors(a, b);
        const distance = Math.max(diff.length(), 0.1);
        const repelForce = 0.3 / (distance * distance);
        diff.normalize().multiplyScalar(repelForce);
        a.add(diff);
        b.sub(diff);
      }
    }

    edges.forEach((edge) => {
      const a = positions[edge.source];
      const b = positions[edge.target];
      if (!a || !b) return;
      const diff = new THREE.Vector3().subVectors(b, a);
      diff.multiplyScalar(0.03);
      a.add(diff);
      b.sub(diff);
    });

    nodes.forEach((node) => {
      positions[node.id].multiplyScalar(0.97);
    });
  }

  return positions;
}

function AutoFitCamera({ positions, nodeCount }) {
  const { camera } = useThree();

  useEffect(() => {
    if (nodeCount === 0) return;
    let maxDistance = 1;
    Object.values(positions).forEach((pos) => {
      const distFromCenter = pos.length();
      if (distFromCenter > maxDistance) maxDistance = distFromCenter;
    });
    const cameraDistance = Math.max(maxDistance * 2.2, 5);
    camera.position.set(0, 0, cameraDistance);
    camera.updateProjectionMatrix();
  }, [positions, nodeCount, camera]);

  return null;
}

const HUB_COLOR = "#ffb84d";
const ISOLATED_COLOR = "#ff5c7a";
const CONNECTED_COLOR = "#4da6ff";
const LOCATED_COLOR = "#6bffb0";
const IMPACT_COLOR = "#ff3b3b";
const TOUR_COLOR = "#c77dff";

function getNodeColor(node, isSelected, isLocated, isImpacted, isTourStep) {
  if (isTourStep) return TOUR_COLOR;
  if (isSelected) return "#ffffff";
  if (isImpacted) return IMPACT_COLOR;
  if (isLocated) return LOCATED_COLOR;
  if (node.connections === 0) return ISOLATED_COLOR;
  if (node.connections >= 3) return HUB_COLOR;
  return CONNECTED_COLOR;
}

function CodeCube({ node, position, onClick, isSelected, isLocated, isImpacted, isTourStep }) {
  const meshRef = useRef();
  const size = 0.4 + Math.min(node.connections, 6) * 0.12;

  useFrame((state) => {
    if (meshRef.current) {
      meshRef.current.position.y = position.y + Math.sin(state.clock.elapsedTime + position.x) * 0.08;
      meshRef.current.rotation.y += 0.006;
      meshRef.current.rotation.x += 0.002;
    }
  });

  const color = getNodeColor(node, isSelected, isLocated, isImpacted, isTourStep);

  const ringRef = useRef();
  useFrame((state) => {
    if (ringRef.current) {
      const pulse = 1 + Math.sin(state.clock.elapsedTime * 3) * 0.15;
      ringRef.current.scale.set(pulse, pulse, pulse);
    }
  });

  return (
    <group>
      <mesh
        ref={meshRef}
        position={[position.x, position.y, position.z]}
        onClick={(e) => {
          e.stopPropagation();
          onClick(node);
        }}
      >
        <boxGeometry args={[size, size, size]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={isSelected || isLocated || isImpacted ? 2 : isTourStep ? 1.2 : 1.4}
          roughness={0.25}
          metalness={0.5}
          toneMapped={false}
        />
        <lineSegments>
          <edgesGeometry args={[new THREE.BoxGeometry(size, size, size)]} />
          <lineBasicMaterial color="#ffffff" transparent opacity={0.3} />
        </lineSegments>
      </mesh>

      {isTourStep && (
        <mesh ref={ringRef} position={[position.x, position.y, position.z]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[size * 1.3, 0.03, 8, 32]} />
          <meshBasicMaterial color="#ffd54f" toneMapped={false} />
        </mesh>
      )}
      <Html position={[position.x, position.y + size + 0.2, position.z]} center>
        <div className={`cube-label ${isSelected || isLocated || isImpacted || isTourStep ? "cube-label-active" : ""}`}>{node.name}</div>
      </Html>
    </group>
  );return (
    <group>
      <mesh
        ref={meshRef}
        position={[position.x, position.y, position.z]}
        onClick={(e) => {
          e.stopPropagation();
          onClick(node);
        }}
      >
        <boxGeometry args={[size, size, size]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={isSelected || isLocated || isImpacted || isTourStep ? 2 : 1.4}
          roughness={0.25}
          metalness={0.5}
          toneMapped={false}
        />
        <lineSegments>
          <edgesGeometry args={[new THREE.BoxGeometry(size, size, size)]} />
          <lineBasicMaterial color="#ffffff" transparent opacity={0.3} />
        </lineSegments>
      </mesh>
      <Html position={[position.x, position.y + size + 0.2, position.z]} center>
        <div className={`cube-label ${isSelected || isLocated || isImpacted || isTourStep ? "cube-label-active" : ""}`}>{node.name}</div>
      </Html>
    </group>
  );
}

function GraphEdges({ edges, positions }) {
  const points = [];
  edges.forEach((edge) => {
    const a = positions[edge.source];
    const b = positions[edge.target];
    if (a && b) points.push(a, b);
  });
  const geometry = new THREE.BufferGeometry().setFromPoints(points);

  return (
    <lineSegments geometry={geometry}>
      <lineBasicMaterial color="#4a5490" transparent opacity={0.7} />
    </lineSegments>
  );
}

function CodebaseMapScene({ graphData, onNodeClick, selectedNode, locatedFile, impactedFiles, isTourMode }) {
  if (!graphData || graphData.nodes.length === 0) {
    return <div className="map-loading">Loading graph...</div>;
  }

  const nodeIds = graphData.nodes.map((n) => n.id).join(",");
  const positions = useMemo(
    () => computeLayout(graphData.nodes, graphData.edges),
    [nodeIds]
  );

  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      <Canvas camera={{ position: [0, 0, 6], fov: 50 }}>
        <ambientLight intensity={0.5} />
        <pointLight position={[5, 5, 5]} intensity={0.8} />
        <pointLight position={[-5, -3, -5]} intensity={0.3} color="#4da6ff" />
        <AutoFitCamera positions={positions} nodeCount={graphData.nodes.length} />
        <OrbitControls autoRotate autoRotateSpeed={0.6} enableZoom={true} />
        <GraphEdges edges={graphData.edges} positions={positions} />
        {graphData.nodes.map((node) => (
          <CodeCube
            key={node.id}
            node={node}
            position={positions[node.id]}
            onClick={onNodeClick}
            isSelected={selectedNode?.id === node.id}
            isLocated={locatedFile === node.id && !isTourMode}
            isImpacted={impactedFiles?.includes(node.id)}
            isTourStep={isTourMode && locatedFile === node.id}
          />
        ))}
        <EffectComposer>
          <Bloom intensity={1.1} luminanceThreshold={0.15} luminanceSmoothing={0.4} mipmapBlur />
        </EffectComposer>
      </Canvas>
      <div className="graph-legend">
        <div className="legend-item"><span className="legend-dot" style={{ background: "#ffb84d" }}></span> Hub</div>
        <div className="legend-item"><span className="legend-dot" style={{ background: "#4da6ff" }}></span> Connected</div>
        <div className="legend-item"><span className="legend-dot" style={{ background: "#ff5c7a" }}></span> Isolated</div>
        <div className="legend-item"><span className="legend-dot" style={{ background: "#6bffb0" }}></span> Located</div>
        <div className="legend-item"><span className="legend-dot" style={{ background: "#ff3b3b" }}></span> Would be affected</div>
        <div className="legend-item"><span className="legend-dot" style={{ background: "#c77dff" }}></span> Current tour step</div>
      </div>
    </div>
  );
}

function containsPath(node, targetPath) {
  if (!targetPath) return false;
  if (node.type === "file") return node.path === targetPath;
  return node.children?.some((child) => containsPath(child, targetPath)) || false;
}

function FileTreeNode({ node, locatedPath, depth = 0 }) {
  const containsLocated = node.type === "folder" && containsPath(node, locatedPath);
  const [open, setOpen] = useState(depth < 1 || containsLocated);

  useEffect(() => {
    if (containsLocated) setOpen(true);
  }, [locatedPath]);

  const isLocated = node.type === "file" && node.path === locatedPath;
  const nodeRef = useRef(null);

  useEffect(() => {
    if (isLocated && nodeRef.current) {
      nodeRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [isLocated]);

  if (node.type === "file") {
    return (
      <div ref={nodeRef} className={`tree-file ${isLocated ? "tree-file-located" : ""}`} style={{ paddingLeft: depth * 16 }}>
        <span className="tree-icon">📄</span> {node.name}
        {isLocated && <span className="tree-found-tag">FOUND HERE</span>}
      </div>
    );
  }

  return (
    <div>
      <div className="tree-folder" style={{ paddingLeft: depth * 16 }} onClick={() => setOpen(!open)}>
        <span className="tree-icon">{open ? "📂" : "📁"}</span> {node.name}
      </div>
      {open && node.children?.map((child, i) => (
        <FileTreeNode key={i} node={child} locatedPath={locatedPath} depth={depth + 1} />
      ))}
    </div>
  );
}

const NAV_ITEMS = [
  { label: "Investigation Hub", icon: "🏠" },
  { label: "AI Code Tour", icon: "🚀" },
  { label: "Code Universe", icon: "🗺️" },
  { label: "Ask Sherlock", icon: "🔎" },
  { label: "Evidence Locker", icon: "📁" },
  { label: "Auto Reports", icon: "📝" },
  { label: "Insight Radar", icon: "📊" },
];

function App() {
  const [messages, setMessages] = useState([
    { sender: "ai", text: "Hi! Ask me anything about your codebase." },
  ]);
  const [input, setInput] = useState("");
  const [activeNav, setActiveNav] = useState("Investigation Hub");
  const chatEndRef = useRef(null);
  const [tourSteps, setTourSteps] = useState([]);
  const [tourIndex, setTourIndex] = useState(0);
  const [tourLoading, setTourLoading] = useState(false);
  const [tourComplete, setTourComplete] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState(null);
  const [graphData, setGraphData] = useState(null);
  const [selectedNode, setSelectedNode] = useState(null);
  const [repoName, setRepoName] = useState("sample-project");
  const [isSample, setIsSample] = useState(true);
  const [fileTree, setFileTree] = useState(null);
  const [locatedFile, setLocatedFile] = useState(null);
  const [impactData, setImpactData] = useState(null);
  const [impactLoading, setImpactLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (activeNav === "AI Code Tour" && tourSteps.length === 0) {
      setTourLoading(true);
      fetch("http://127.0.0.1:8000/tour")
        .then((res) => res.json())
        .then((data) => {
          setTourSteps(data.steps);
          setTourLoading(false);
        })
        .catch(() => setTourLoading(false));
    }
  }, [activeNav]);

  useEffect(() => {
    fetch("http://127.0.0.1:8000/graph")
      .then((res) => res.json())
      .then((data) => setGraphData(data))
      .catch(() => console.log("Could not load graph data"));
  }, []);

  useEffect(() => {
    fetch("http://127.0.0.1:8000/current-project")
      .then((res) => res.json())
      .then((data) => {
        setRepoName(data.project_name);
        setIsSample(data.is_sample);
      })
      .catch(() => console.log("Could not load project name"));
  }, []);

  function loadFileTree() {
    fetch("http://127.0.0.1:8000/file-tree")
      .then((res) => res.json())
      .then((data) => setFileTree(data))
      .catch(() => console.log("Could not load file tree"));
  }

  useEffect(() => {
    loadFileTree();
  }, []);

  function checkImpact(filePath) {
    setImpactLoading(true);
    setImpactData(null);
    fetch(`http://127.0.0.1:8000/impact/${filePath}`)
      .then((res) => res.json())
      .then((data) => {
        setImpactData(data);
        setImpactLoading(false);
      })
      .catch(() => setImpactLoading(false));
  }
  function handleVoiceInput() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    alert("Voice input isn't supported in this browser. Try Chrome.");
    return;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = "en-US";
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onstart = () => setIsListening(true);
  recognition.onend = () => setIsListening(false);
  recognition.onerror = () => setIsListening(false);

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    setInput(transcript);
  };

  recognition.start();
}

  async function handleSend() {
    if (input.trim() === "") return;
    const userMessage = { sender: "user", text: input };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");

    setMessages((prev) => [...prev, { sender: "ai", text: "Investigating...", thinking: true }]);

    try {
      const response = await fetch("http://127.0.0.1:8000/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: userMessage.text }),
      });

      const data = await response.json();

      setMessages((prev) => {
        const withoutThinking = prev.filter((m) => !m.thinking);
        return [...withoutThinking, { sender: "ai", text: data.answer, foundIn: data.top_file }];
      });

      if (data.top_file) {
        setLocatedFile(data.top_file);
      }
    } catch (error) {
      setMessages((prev) => {
        const withoutThinking = prev.filter((m) => !m.thinking);
        return [
          ...withoutThinking,
          { sender: "ai", text: "Couldn't reach the backend. Is the server running?" },
        ];
      });
    }
  }

  async function handleFileUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    setUploading(true);
    setUploadStatus(null);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await fetch("http://127.0.0.1:8000/upload", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();
      setUploadStatus(
        `✅ Analyzed ${data.files_found} files, ${data.functions_found} functions, ${data.classes_found} classes.`
      );
      setRepoName(file.name.replace(".zip", ""));
      setIsSample(false);

      setTourSteps([]);
      setTourIndex(0);
      setTourComplete(false);
      setSelectedNode(null);
      setLocatedFile(null);
      setImpactData(null);

      fetch("http://127.0.0.1:8000/graph")
        .then((res) => res.json())
        .then((data) => setGraphData(data));

      loadFileTree();

      setMessages((prev) => [
        ...prev,
        { sender: "ai", text: "New codebase uploaded and analyzed. Ask me anything about it!" },
      ]);
    } catch (error) {
      setUploadStatus("❌ Upload failed. Is the backend running?");
    } finally {
      setUploading(false);
    }
  }

  const chatPanelJSX = (fullHeight) => (
    <div className="chat-panel" style={fullHeight ? { maxHeight: "75vh" } : {}}>
      <div className="panel-header">
        <span>Ask Sherlock</span>
      </div>
      <div className="chat-window">
        {messages.map((msg, index) => (
          <div key={index} className={`message-row ${msg.sender}`}>
            {msg.sender === "ai" && <div className="avatar">🕵️</div>}
            <div className={`message ${msg.sender}`}>
              {msg.sender === "ai" && <span className="eyebrow">Finding</span>}
              {msg.text}
              {msg.foundIn && (
                <div
                  className="found-in-tag"
                  onClick={() => {
                    setLocatedFile(msg.foundIn);
                    setActiveNav("Evidence Locker");
                  }}
                >
                  📍 Located in: {msg.foundIn} — click to view in tree
                </div>
              )}
            </div>
          </div>
        ))}
        <div ref={chatEndRef} />
      </div>
      <div className="input-row">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSend()}
          placeholder="Ask about a function, a file, a connection..."
        />
        <button
          className={`mic-btn ${isListening ? "mic-listening" : ""}`}
          onClick={handleVoiceInput}
          title="Ask by voice"
        >
          🎙️
        </button>
        <button onClick={handleSend}>➤</button>
      </div>
    </div>
  );

  const sampleBanner = () =>
    isSample && (
      <div className="sample-banner">
        👋 You're viewing example data from a small demo project. Upload your own codebase (top right) to see real results.
      </div>
    );

  const insightsJSX = () => {
    if (!graphData || graphData.nodes.length === 0) {
      return (
        <div className="insights-row">
          <p>No data yet — upload a codebase.</p>
        </div>
      );
    }

    const sortedByConnections = [...graphData.nodes].sort((a, b) => b.connections - a.connections);
    const dependencyKing = sortedByConnections[0];

    let mostFunctions = graphData.nodes[0];
    graphData.nodes.forEach((n) => {
      if (n.function_count > mostFunctions.function_count) mostFunctions = n;
    });

    const deadFiles = graphData.nodes.filter((n) => n.connections === 0);

    return (
      <div className="insights-row">
        <div className="insight-card" title="The file most other files depend on — changes here are risky.">
          <span className="insight-label">🕸 Dependency King</span>
          <span className="insight-value">{dependencyKing?.name || "N/A"}</span>
        </div>
        <div className="insight-card" title="The file with the most functions — likely core logic.">
          <span className="insight-label">🔥 Hotspot</span>
          <span className="insight-value">{mostFunctions?.name || "N/A"}</span>
        </div>
        <div className="insight-card" title="Files nothing else imports — candidates for cleanup.">
          <span className="insight-label">🧹 Dead Code</span>
          <span className="insight-value">{deadFiles.length} files</span>
        </div>
      </div>
    );
  };

  return (
    <div className="dashboard">
      <aside className="sidebar">
        <div className="sidebar-logo">
          <span className="logo-icon">🔎</span>
          <span>
            Sherlock<span className="accent">.code</span>
          </span>
        </div>

        <nav className="sidebar-nav">
          {NAV_ITEMS.map((item) => (
            <div
              key={item.label}
              className={`nav-item ${activeNav === item.label ? "active" : ""}`}
              onClick={() => setActiveNav(item.label)}
            >
              <span>{item.icon}</span>
              {item.label}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <SherlockMascot />
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div>
            <span className="topbar-label">Repository</span>
            <h2>{repoName}</h2>
            {uploadStatus && <span className="upload-status">{uploadStatus}</span>}
          </div>

          <div className="topbar-right">
            <label className="upload-btn">
              {uploading ? "Analyzing..." : "📤 Upload Codebase"}
              <input
                type="file"
                accept=".zip"
                onChange={handleFileUpload}
                disabled={uploading}
                style={{ display: "none" }}
              />
            </label>

            <div
              className={`settings-icon ${activeNav === "Settings" ? "active" : ""}`}
              onClick={() => setActiveNav("Settings")}
              title="Settings"
            >
              ⚙️
            </div>
          </div>
        </header>

        {activeNav === "Investigation Hub" && (
          <div className="content-grid">
            <div className="left-column">
              {sampleBanner()}

              <div className="panel">
                <div className="panel-header">
                  <span>Codebase Map</span>
                </div>
                <div className="map-canvas">
                  <CodebaseMapScene graphData={graphData} onNodeClick={setSelectedNode} selectedNode={selectedNode} locatedFile={locatedFile} />
                </div>
              </div>

              <div className="panel">
                <div className="panel-header">
                  <span>Auto Documentation</span>
                </div>
                {graphData && graphData.nodes.length > 0 ? (
                  <div className="doc-block">
                    <code>{graphData.nodes[0].id}</code>
                    <p>
                      {graphData.nodes[0].functions.length > 0
                        ? `Functions: ${graphData.nodes[0].functions.join(", ")}`
                        : "No functions found in this file."}
                    </p>
                    <span className="doc-tag">AI Generated</span>
                  </div>
                ) : (
                  <div className="doc-block"><p>No data yet — upload a codebase.</p></div>
                )}
              </div>

              {insightsJSX()}
            </div>

            {chatPanelJSX(false)}
          </div>
        )}

        {activeNav === "Code Universe" && (
          <div className="single-panel">
            {sampleBanner()}
            <div className="graph-layout">
              <div className="panel" style={{ height: "70vh" }}>
                <div className="panel-header"><span>Full Codebase Map — click a cube</span></div>
                <div className="map-canvas" style={{ height: "calc(100% - 40px)" }}>
                  <CodebaseMapScene
                    graphData={graphData}
                    onNodeClick={(node) => { setSelectedNode(node); setImpactData(null); }}
                    selectedNode={selectedNode}
                    locatedFile={locatedFile}
                    impactedFiles={impactData?.full_impact}
                  />
                </div>
              </div>

              <div className="panel node-details-panel">
                <div className="panel-header"><span>File Details</span></div>
                {selectedNode ? (
                  <div className="doc-block">
                    <h3 className="node-title">{selectedNode.name}</h3>
                    <p className="node-path">{selectedNode.id}</p>
                    <p><strong>Connections:</strong> {selectedNode.connections}</p>
                    <p><strong>Functions ({selectedNode.function_count}):</strong></p>
                    <p>{selectedNode.functions.join(", ") || "None"}</p>

                    <button className="impact-btn" onClick={() => checkImpact(selectedNode.id)}>
                      ⚠️ What breaks if I change this?
                    </button>

                    {impactLoading && <p className="impact-loading">Tracing dependencies...</p>}

                    {impactData && impactData.file === selectedNode.id && (
                      <div className={`impact-result risk-${impactData.risk_level}`}>
                        <p className="impact-risk">Risk level: <strong>{impactData.risk_level.toUpperCase()}</strong></p>
                        <p className="impact-count">{impactData.total_affected} file(s) would be affected:</p>
                        {impactData.full_impact.length > 0 ? (
                          <ul className="impact-list">
                            {impactData.full_impact.map((f) => <li key={f}>{f}</li>)}
                          </ul>
                        ) : (
                          <p>Nothing else in the codebase depends on this file — safe to change.</p>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="doc-block"><p>Click a cube to see its details here.</p></div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeNav === "AI Code Tour" && (
          <div className="single-panel">
            {sampleBanner()}
            {tourLoading && (
              <div className="panel"><div className="doc-block"><p>Sherlock is investigating the codebase...</p></div></div>
            )}

            {!tourLoading && tourSteps.length > 0 && !tourComplete && (
              <div className="tour-layout">
                <div className="panel tour-map-panel">
                  <div className="panel-header"><span>Codebase Map</span></div>
                  <div className="map-canvas">
                    <CodebaseMapScene graphData={graphData} onNodeClick={setSelectedNode} selectedNode={selectedNode} locatedFile={tourSteps[tourIndex]?.file} isTourMode={true} />
                  </div>
                </div>

                <div className="panel tour-step-panel">
                  <div className="panel-header">
                    <span>Clue #{tourIndex + 1} of {tourSteps.length}</span>
                  </div>

                  <div className="tour-content">
                    <h3>{tourSteps[tourIndex].file}</h3>
                    <p className="tour-explanation">{tourSteps[tourIndex].explanation}</p>

                    <div className="tour-meta">
                      <div>
                        <span className="tour-meta-label">Depends on</span>
                        <span>{tourSteps[tourIndex].depends_on.length > 0 ? tourSteps[tourIndex].depends_on.join(", ") : "Nothing"}</span>
                      </div>
                      <div>
                        <span className="tour-meta-label">Used by</span>
                        <span>{tourSteps[tourIndex].used_by.length > 0 ? tourSteps[tourIndex].used_by.join(", ") : "Nothing yet"}</span>
                      </div>
                      <div>
                        <span className="tour-meta-label">Functions</span>
                        <span>{tourSteps[tourIndex].functions.join(", ") || "None"}</span>
                      </div>
                    </div>
                  </div>

                  <div className="tour-nav">
                    <button
                      disabled={tourIndex === 0}
                      onClick={() => setTourIndex((i) => Math.max(0, i - 1))}
                    >
                      Previous
                    </button>
                    {tourIndex < tourSteps.length - 1 ? (
                      <button className="primary" onClick={() => setTourIndex((i) => i + 1)}>
                        Next
                      </button>
                    ) : (
                      <button className="primary" onClick={() => setTourComplete(true)}>
                        🎉 Case Solved
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {tourComplete && (
              <div className="panel">
                <div className="panel-header"><span>Investigation Complete</span></div>
                <div className="doc-block">
                  <h3 className="node-title">🎉 Case Solved!</h3>
                  <p>You've walked through all {tourSteps.length} key files in this codebase, from most to least connected. You now have a working mental map of how this project fits together.</p>
                  <div className="tour-nav" style={{ borderTop: "none", paddingLeft: 0 }}>
                    <button onClick={() => { setTourIndex(0); setTourComplete(false); }}>Restart Tour</button>
                    <button className="primary" onClick={() => setActiveNav("Ask Sherlock")}>Ask a question instead →</button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeNav === "Ask Sherlock" && (
          <div className="single-panel">
            {sampleBanner()}
            {chatPanelJSX(true)}
          </div>
        )}

        {activeNav === "Evidence Locker" && (
          <div className="single-panel">
            {sampleBanner()}
            <div className="panel">
              <div className="panel-header"><span>Evidence Locker — Project File Tree</span></div>
              <div className="file-tree-container">
                {fileTree ? (
                  <FileTreeNode node={fileTree} locatedPath={locatedFile} />
                ) : (
                  <p>Loading file tree...</p>
                )}
              </div>
            </div>
          </div>
        )}

        {activeNav === "Auto Reports" && (
          <div className="single-panel">
            {sampleBanner()}
            <div className="panel">
              <div className="panel-header"><span>Auto Documentation Report</span></div>
              {graphData && graphData.nodes.length > 0 ? (
                graphData.nodes.map((node) => (
                  <div className="doc-block" key={node.id}>
                    <code>{node.id}</code>
                    <p>{node.functions.length > 0 ? `Functions: ${node.functions.join(", ")}` : "No functions found."}</p>
                    <span className="doc-tag">AI Generated</span>
                  </div>
                ))
              ) : (
                <p>No files yet — upload a codebase.</p>
              )}
            </div>
          </div>
        )}

        {activeNav === "Insight Radar" && (
          <div className="single-panel">
            {sampleBanner()}
            {insightsJSX()}
          </div>
        )}

        {activeNav === "Settings" && (
          <div className="single-panel">
            <div className="panel">
              <div className="panel-header"><span>Settings</span></div>
              <div className="doc-block">
                <p>Settings panel — coming soon.</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;