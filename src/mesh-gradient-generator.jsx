import { useState, useRef, useEffect, useCallback } from "react";

const SIZE_PRESETS = [
  { id: "linkedin", label: "LinkedIn Banner", w: 1584, h: 396 },
  { id: "fb_cover", label: "Facebook Cover", w: 820, h: 312 },
  { id: "fb_event", label: "Facebook Event", w: 1200, h: 628 },
  { id: "x_header", label: "X / Twitter Header", w: 1500, h: 500 },
  { id: "yt_banner", label: "YouTube Banner", w: 2560, h: 440 },
];

const DEFAULT_NODES = [
  { x: 0.12, y: 0.3, color: "#0A1628", radius: 0.55 },
  { x: 0.5, y: 0.2, color: "#1B2D4F", radius: 0.5 },
  { x: 0.8, y: 0.5, color: "#F5E6C8", radius: 0.52 },
  { x: 0.35, y: 0.75, color: "#162544", radius: 0.48 },
  { x: 0.7, y: 0.8, color: "#EDD9B3", radius: 0.45 },
];

function hexToRgb(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return [r, g, b];
}

function adjustColor(rgb, brightness, saturation) {
  let [r, g, b] = rgb;
  const avg = (r + g + b) / 3;
  r = avg + (r - avg) * saturation;
  g = avg + (g - avg) * saturation;
  b = avg + (b - avg) * saturation;
  r *= brightness;
  g *= brightness;
  b *= brightness;
  return [Math.min(255, Math.max(0, r)), Math.min(255, Math.max(0, g)), Math.min(255, Math.max(0, b))];
}

function renderGradient(ctx, w, h, nodes, opts) {
  const { blur, grain, scale, rotation, brightness, saturation } = opts;
  
  // Use an oversized offscreen canvas so rotation never clips
  const diag = Math.sqrt(w * w + h * h);
  const pad = Math.ceil((diag * Math.max(scale, 1) - Math.min(w, h)) / 2) + 100;
  const ow = w + pad * 2;
  const oh = h + pad * 2;

  const offscreen = document.createElement("canvas");
  offscreen.width = ow;
  offscreen.height = oh;
  const oc = offscreen.getContext("2d");

  // Draw gradient on the oversized canvas (no rotation yet)
  oc.fillStyle = "#0a0a0a";
  oc.fillRect(0, 0, ow, oh);

  nodes.forEach((node) => {
    const cx = pad + node.x * w;
    const cy = pad + node.y * h;
    const maxDim = Math.max(w, h);
    const r = node.radius * maxDim * (blur * 0.6 + 0.7);
    const rgb = adjustColor(hexToRgb(node.color), brightness, saturation);
    const grad = oc.createRadialGradient(cx, cy, 0, cx, cy, r);
    grad.addColorStop(0, `rgba(${rgb[0]|0},${rgb[1]|0},${rgb[2]|0},0.95)`);
    grad.addColorStop(0.4, `rgba(${rgb[0]|0},${rgb[1]|0},${rgb[2]|0},0.6)`);
    grad.addColorStop(0.7, `rgba(${rgb[0]|0},${rgb[1]|0},${rgb[2]|0},0.25)`);
    grad.addColorStop(1, `rgba(${rgb[0]|0},${rgb[1]|0},${rgb[2]|0},0)`);
    oc.globalCompositeOperation = "screen";
    oc.fillStyle = grad;
    oc.fillRect(0, 0, ow, oh);
  });

  // Blur the oversized canvas
  const blurred = document.createElement("canvas");
  blurred.width = ow;
  blurred.height = oh;
  const bc = blurred.getContext("2d");
  bc.filter = `blur(${blur * 30 + 10}px)`;
  bc.drawImage(offscreen, 0, 0);
  bc.filter = "none";

  // Second blur pass for extra smoothness
  const temp = document.createElement("canvas");
  temp.width = ow;
  temp.height = oh;
  const tc = temp.getContext("2d");
  tc.filter = `blur(${blur * 15 + 5}px)`;
  tc.drawImage(blurred, 0, 0);
  bc.globalAlpha = 0.5;
  bc.drawImage(temp, 0, 0);
  bc.globalAlpha = 1;

  // Now draw to the final canvas with rotation + scale, sampling from the oversized blurred result
  ctx.save();
  ctx.fillStyle = "#0a0a0a";
  ctx.fillRect(0, 0, w, h);
  ctx.translate(w / 2, h / 2);
  ctx.rotate((rotation * Math.PI) / 180);
  ctx.scale(scale, scale);
  ctx.translate(-w / 2, -h / 2);
  // Draw the oversized canvas offset so the padded area covers any rotation gaps
  ctx.drawImage(blurred, -pad, -pad);
  ctx.restore();

  // Grain overlay
  if (grain > 0.01) {
    const imageData = ctx.getImageData(0, 0, w, h);
    const data = imageData.data;
    const intensity = grain * 50;
    for (let i = 0; i < data.length; i += 4) {
      const noise = (Math.random() - 0.5) * intensity;
      data[i] += noise;
      data[i + 1] += noise;
      data[i + 2] += noise;
    }
    ctx.putImageData(imageData, 0, 0);
  }
}

function Knob({ value, onChange, min = 0, max = 1, step = 0.01, label, color = "#888" }) {
  const knobRef = useRef(null);
  const dragging = useRef(false);
  const startY = useRef(0);
  const startVal = useRef(0);

  const pct = ((value - min) / (max - min)) * 270 - 135;

  const onPointerDown = (e) => {
    dragging.current = true;
    startY.current = e.clientY;
    startVal.current = value;
    e.target.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e) => {
    if (!dragging.current) return;
    const delta = (startY.current - e.clientY) * ((max - min) / 150);
    const newVal = Math.min(max, Math.max(min, startVal.current + delta));
    onChange(Math.round(newVal / step) * step);
  };
  const onPointerUp = () => { dragging.current = false; };

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, userSelect: "none" }}>
      <div
        ref={knobRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        style={{
          width: 48, height: 48, borderRadius: "50%",
          background: `conic-gradient(from -135deg, ${color} ${((value - min) / (max - min)) * 100}%, #2a2a2a ${((value - min) / (max - min)) * 100}%)`,
          display: "flex", alignItems: "center", justifyContent: "center",
          cursor: "ns-resize", position: "relative",
          boxShadow: `0 0 12px ${color}33, inset 0 0 8px rgba(0,0,0,0.5)`,
        }}
      >
        <div style={{
          width: 36, height: 36, borderRadius: "50%",
          background: "linear-gradient(145deg, #1e1e1e, #2a2a2a)",
          display: "flex", alignItems: "center", justifyContent: "center",
        }}>
          <div style={{
            width: 2, height: 12, background: color, borderRadius: 1,
            transform: `rotate(${pct}deg)`, transformOrigin: "bottom center",
            position: "relative", top: -2,
          }} />
        </div>
      </div>
      <span style={{ fontSize: 10, color: "#888", letterSpacing: "0.05em", textTransform: "uppercase", fontFamily: "'SF Mono', 'Fira Code', monospace" }}>{label}</span>
      <span style={{ fontSize: 11, color: "#bbb", fontFamily: "'SF Mono', 'Fira Code', monospace" }}>
        {typeof value === "number" ? (max > 10 ? Math.round(value) : value.toFixed(2)) : value}
      </span>
    </div>
  );
}

function Slider({ value, onChange, min = 0, max = 1, step = 0.01, label, color = "#999" }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 120 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: 10, color: "#888", letterSpacing: "0.05em", fontFamily: "'SF Mono', 'Fira Code', monospace" }}>{label}</span>
        <span style={{ fontSize: 11, color: "#bbb", fontFamily: "'SF Mono', 'Fira Code', monospace" }}>
          {max > 10 ? Math.round(value) : value.toFixed(2)}
        </span>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        style={{
          width: "100%", accentColor: color, height: 4,
          background: `linear-gradient(to right, ${color}, ${color} ${((value - min) / (max - min)) * 100}%, #2a2a2a ${((value - min) / (max - min)) * 100}%)`,
          borderRadius: 2, appearance: "none", outline: "none", cursor: "pointer",
        }}
      />
    </div>
  );
}

export default function MeshGradientGenerator() {
  const canvasRef = useRef(null);
  const previewRef = useRef(null);
  const [sizeId, setSizeId] = useState("linkedin");
  const size = SIZE_PRESETS.find((s) => s.id === sizeId) || SIZE_PRESETS[0];
  const [nodes, setNodes] = useState(DEFAULT_NODES);
  const [blur, setBlur] = useState(0.5);
  const [grain, setGrain] = useState(0.15);
  const [scale, setScale] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [brightness, setBrightness] = useState(1);
  const [saturation, setSaturation] = useState(1.2);
  const [draggingNode, setDraggingNode] = useState(null);
  const [activeTab, setActiveTab] = useState("mixer");
  const [activeNode, setActiveNode] = useState(null);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = size.w;
    canvas.height = size.h;
    const ctx = canvas.getContext("2d");
    renderGradient(ctx, size.w, size.h, nodes, { blur, grain, scale, rotation, brightness, saturation });
  }, [nodes, blur, grain, scale, rotation, brightness, saturation, size]);

  useEffect(() => {
    const id = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(id);
  }, [draw]);

  // Reset download state when gradient changes
  useEffect(() => {
    if (downloadState !== "idle") {
      setDownloadState("idle");
      setDownloadDataUrl(null);
    }
  }, [nodes, blur, grain, scale, rotation, brightness, saturation, size]);

  const handlePreviewMouseDown = (e, idx) => {
    e.preventDefault();
    setDraggingNode(idx);
  };

  const handlePreviewMouseMove = (e) => {
    if (draggingNode === null) return;
    const rect = previewRef.current.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    setNodes((prev) => prev.map((n, i) => (i === draggingNode ? { ...n, x, y } : n)));
  };

  const handlePreviewMouseUp = () => setDraggingNode(null);

  const updateNode = (idx, key, val) => {
    setNodes((prev) => prev.map((n, i) => (i === idx ? { ...n, [key]: val } : n)));
  };

  const addNode = () => {
    if (nodes.length >= 8) return;
    const hue = Math.random() * 360;
    setNodes((prev) => [
      ...prev,
      { x: 0.3 + Math.random() * 0.4, y: 0.3 + Math.random() * 0.4, color: `hsl(${hue},70%,55%)`.replace(/hsl\((\d+),(\d+)%,(\d+)%\)/, (_, h, s, l) => {
        const hslToHex = (h, s, l) => {
          s /= 100; l /= 100;
          const a = s * Math.min(l, 1 - l);
          const f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
          return `#${[f(0), f(8), f(4)].map(x => x.toString(16).padStart(2, '0')).join('')}`;
        };
        return hslToHex(+h, +s, +l);
      }), radius: 0.45 },
    ]);
  };

  const removeNode = (idx) => {
    if (nodes.length <= 2) return;
    setNodes((prev) => prev.filter((_, i) => i !== idx));
  };

  const [downloadState, setDownloadState] = useState("idle"); // idle | rendering | ready | showImage
  const [downloadDataUrl, setDownloadDataUrl] = useState(null);

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setDownloadState("rendering");

    // Small delay to let the UI update
    setTimeout(() => {
      try {
        const dataUrl = canvas.toDataURL("image/png");
        
        // Strategy 1: Try programmatic download
        const a = document.createElement("a");
        a.href = dataUrl;
        a.download = `${size.id}-banner.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        
        // Also store it in case the click was blocked
        setDownloadDataUrl(dataUrl);
        // Stay in "ready" state until user interacts again
        setDownloadState("ready");
      } catch (err) {
        // Fallback: show inline image
        const dataUrl = canvas.toDataURL("image/png");
        setDownloadDataUrl(dataUrl);
        setDownloadState("showImage");
      }
    }, 50);
  };

  const closeImagePreview = () => {
    setDownloadState("idle");
    setDownloadDataUrl(null);
  };

  const randomize = () => {
    // Color harmony strategies
    const strategies = [
      "analogous", "complementary", "triadic", "split-complementary", "monochromatic", "tetradic"
    ];
    const strategy = strategies[Math.floor(Math.random() * strategies.length)];
    const baseHue = Math.random() * 360;
    const baseSat = 55 + Math.random() * 35; // 55-90%
    const baseLit = 40 + Math.random() * 25; // 40-65%

    const hslToHex = (h, s, l) => {
      h = ((h % 360) + 360) % 360;
      s = Math.min(100, Math.max(0, s)) / 100;
      l = Math.min(100, Math.max(0, l)) / 100;
      const a = s * Math.min(l, 1 - l);
      const f = (n) => {
        const k = (n + h / 30) % 12;
        return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
      };
      return `#${[f(0), f(8), f(4)].map((x) => x.toString(16).padStart(2, "0")).join("")}`;
    };

    const jitter = (val, range) => val + (Math.random() - 0.5) * range;

    let hues;
    switch (strategy) {
      case "analogous":
        hues = Array.from({ length: 5 }, (_, i) => baseHue + (i - 2) * (20 + Math.random() * 15));
        break;
      case "complementary":
        hues = [baseHue, baseHue + 10, baseHue + 180, baseHue + 190, baseHue + Math.random() * 30 - 15];
        break;
      case "triadic":
        hues = [baseHue, baseHue + 8, baseHue + 120, baseHue + 128, baseHue + 240];
        break;
      case "split-complementary":
        hues = [baseHue, baseHue + 15, baseHue + 150, baseHue + 210, baseHue - 15];
        break;
      case "monochromatic":
        hues = Array.from({ length: 5 }, () => baseHue + (Math.random() - 0.5) * 12);
        break;
      case "tetradic":
        hues = [baseHue, baseHue + 90, baseHue + 180, baseHue + 270, baseHue + 45];
        break;
      default:
        hues = Array.from({ length: 5 }, () => Math.random() * 360);
    }

    // Vary saturation and lightness per node for depth
    const colors = hues.map((h, i) => {
      const s = jitter(baseSat, 20);
      const l = strategy === "monochromatic"
        ? 25 + (i / (hues.length - 1)) * 45 // spread lightness for mono
        : jitter(baseLit, 20);
      return hslToHex(h, s, l);
    });

    // Distribute positions using a relaxed Poisson-ish spread
    const positions = [];
    for (let i = 0; i < 5; i++) {
      let bestX, bestY, bestDist = -1;
      for (let attempt = 0; attempt < 20; attempt++) {
        const px = 0.1 + Math.random() * 0.8;
        const py = 0.08 + Math.random() * 0.84;
        let minDist = Infinity;
        for (const pos of positions) {
          const d = Math.sqrt((px - pos.x) ** 2 + (py - pos.y) ** 2);
          minDist = Math.min(minDist, d);
        }
        if (positions.length === 0) minDist = 1;
        if (minDist > bestDist) {
          bestDist = minDist;
          bestX = px;
          bestY = py;
        }
      }
      positions.push({ x: bestX, y: bestY });
    }

    setNodes((prev) =>
      prev.map((n, i) => ({
        ...n,
        x: positions[i % positions.length].x,
        y: positions[i % positions.length].y,
        color: colors[i % colors.length],
        radius: 0.35 + Math.random() * 0.3,
      }))
    );
    setRotation(Math.floor(Math.random() * 8) * 45); // clean angles
    setBrightness(0.85 + Math.random() * 0.35);
    setSaturation(1.0 + Math.random() * 0.5);
  };

  const presetPalettes = [
    { name: "Navy Cream", colors: ["#0A1628", "#1B2D4F", "#F5E6C8", "#162544", "#EDD9B3"] },
    { name: "Dusk", colors: ["#1a0533", "#4a1942", "#c74b50", "#d49b54", "#212121"] },
    { name: "Ocean", colors: ["#0077B6", "#00B4D8", "#90E0EF", "#023E8A", "#48CAE4"] },
    { name: "Neon", colors: ["#FF006E", "#8338EC", "#3A86FF", "#FFBE0B", "#FB5607"] },
    { name: "Forest", colors: ["#2D6A4F", "#40916C", "#95D5B2", "#1B4332", "#B7E4C7"] },
    { name: "Sunset", colors: ["#FF4E50", "#FC913A", "#F9D62E", "#EDE574", "#E84855"] },
    { name: "Aurora", colors: ["#0B0C2A", "#1B4965", "#5FA8D3", "#62D9A1", "#CAE9FF"] },
    { name: "Ember", colors: ["#590D22", "#A4133C", "#FF4D6D", "#FF8FA3", "#FFCCD5"] },
    { name: "Lavender", colors: ["#2D1B69", "#5B3E96", "#9D8EC7", "#D4C5F9", "#EDE4FF"] },
    { name: "Copper", colors: ["#1C110A", "#5C2E0E", "#B87333", "#D4A574", "#F2DCC4"] },
    { name: "Arctic", colors: ["#0D1B2A", "#1B3A5C", "#4A90D9", "#A8D0F0", "#E8F4FD"] },
    { name: "Sakura", colors: ["#2B0A1E", "#6B2D5B", "#D4799C", "#F2B5C8", "#FFF0F5"] },
    { name: "Moss", colors: ["#1A1C16", "#3D4A2E", "#7A8B5E", "#B5C49A", "#E2EACC"] },
    { name: "Midnight", colors: ["#020024", "#090979", "#1A1A8E", "#4646B5", "#00D4FF"] },
    { name: "Terracotta", colors: ["#2C1810", "#8B4513", "#CD7F5B", "#E8A87C", "#FAEBD7"] },
    { name: "Noir", colors: ["#0A0A0A", "#1A1A1A", "#333333", "#555555", "#888888"] },
  ];

  const applyPreset = (colors) => {
    setNodes((prev) => prev.map((n, i) => ({ ...n, color: colors[i % colors.length] })));
  };

  const tabs = ["mixer", "presets"];

  return (
    <div
      style={{
        minHeight: "100vh", background: "#111", color: "#eee",
        fontFamily: "'SF Mono', 'Fira Code', 'JetBrains Mono', monospace",
        display: "flex", flexDirection: "column", alignItems: "center",
        padding: "20px 16px", gap: 16,
      }}
      onMouseMove={handlePreviewMouseMove}
      onMouseUp={handlePreviewMouseUp}
      onMouseLeave={handlePreviewMouseUp}
    >
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", maxWidth: 900, justifyContent: "space-between", flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#fff", boxShadow: "0 0 8px rgba(255,255,255,0.4)" }} />
          <span style={{ fontSize: 13, fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase", color: "#ccc" }}>
            Mesh Gradient Studio
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ display: "flex", gap: 4, background: "rgba(255,255,255,0.04)", borderRadius: 8, padding: 4, border: "1px solid rgba(255,255,255,0.06)" }}>
            {SIZE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                onClick={() => setSizeId(preset.id)}
                style={{
                  padding: "4px 8px", borderRadius: 4, border: "none",
                  background: sizeId === preset.id ? "rgba(255,255,255,0.1)" : "transparent",
                  color: sizeId === preset.id ? "#fff" : "#666",
                  fontSize: 10, fontWeight: 600, letterSpacing: "0.03em",
                  cursor: "pointer", fontFamily: "inherit",
                  transition: "all 0.2s", whiteSpace: "nowrap",
                }}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Hint */}
      <div style={{ width: "100%", maxWidth: 900, marginBottom: -8 }}>
        <p style={{ fontSize: 10, color: "#888", margin: 0, fontFamily: "inherit" }}>Drag nodes on preview to move</p>
      </div>

      {/* Canvas preview with draggable nodes */}
      <div
        ref={previewRef}
        style={{
          width: "100%", maxWidth: 900, aspectRatio: `${size.w}/${size.h}`,
          position: "relative", borderRadius: 12, overflow: "hidden",
          boxShadow: "0 8px 40px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.06)",
          cursor: draggingNode !== null ? "grabbing" : "default",
        }}
      >
        <canvas
          ref={canvasRef}
          style={{ width: "100%", height: "100%", display: "block" }}
        />
        {/* Draggable nodes overlay */}
        {nodes.map((node, i) => (
          <div
            key={i}
            onMouseDown={(e) => handlePreviewMouseDown(e, i)}
            style={{
              position: "absolute",
              left: `${node.x * 100}%`, top: `${node.y * 100}%`,
              transform: `translate(-50%, -50%)${activeNode === i ? " scale(1.4)" : ""}`,
              width: 18, height: 18, borderRadius: "50%",
              background: node.color,
              border: activeNode === i ? "2px solid #fff" : "2px solid rgba(255,255,255,0.8)",
              boxShadow: activeNode === i
                ? `0 0 0 3px ${node.color}, 0 0 24px ${node.color}aa, 0 2px 8px rgba(0,0,0,0.4)`
                : `0 0 12px ${node.color}88, 0 2px 8px rgba(0,0,0,0.4)`,
              cursor: "grab", zIndex: activeNode === i ? 20 : 10,
              transition: draggingNode === i ? "none" : "all 0.25s ease",
            }}
          />
        ))}
      </div>

      {/* Actions */}
      <div style={{ display: "flex", gap: 8, width: "100%", maxWidth: 900, justifyContent: "flex-start" }}>
        <button
          onClick={randomize}
          style={{
            padding: "8px 16px", borderRadius: 10,
            background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)",
            color: "#aaa", fontSize: 12, fontWeight: 600, letterSpacing: "0.05em",
            cursor: "pointer", fontFamily: "inherit", textTransform: "uppercase",
            transition: "all 0.2s",
          }}
          onMouseEnter={(e) => { e.target.style.background = "rgba(255,255,255,0.1)"; }}
          onMouseLeave={(e) => { e.target.style.background = "rgba(255,255,255,0.05)"; }}
        >
          Randomize
        </button>
        <button
          onClick={handleDownload}
          disabled={downloadState === "rendering"}
          style={{
            padding: "8px 16px", borderRadius: 10,
            background: downloadState === "ready"
              ? "#fff"
              : downloadState === "rendering"
              ? "linear-gradient(135deg, #555, #444)"
              : "rgba(255,255,255,0.9)",
            border: "none", color: "#111", fontSize: 12, fontWeight: 700,
            letterSpacing: "0.08em", cursor: downloadState === "rendering" ? "wait" : "pointer",
            fontFamily: "inherit", textTransform: "uppercase",
            boxShadow: "0 4px 20px rgba(255,255,255,0.1)",
            transition: "all 0.3s",
          }}
        >
          {downloadState === "rendering" && "Rendering…"}
          {downloadState === "ready" && "✓ Downloaded!"}
          {downloadState === "idle" && "Download"}
          {downloadState === "showImage" && "See below"}
        </button>
      </div>

      {/* Controls panel */}
      <div style={{
        width: "100%", maxWidth: 900,
        background: "linear-gradient(145deg, #1a1a1a, #161616)",
        borderRadius: 12, border: "1px solid rgba(255,255,255,0.06)",
        overflow: "hidden",
      }}>
        {/* Tab bar */}
        <div style={{ display: "flex", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
          {tabs.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{
                flex: 1, padding: "12px 0", background: "none", border: "none",
                color: activeTab === tab ? "#fff" : "#999",
                fontSize: 11, fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase",
                cursor: "pointer", fontFamily: "inherit",
                borderBottom: activeTab === tab ? "2px solid #fff" : "2px solid transparent",
                transition: "all 0.2s",
              }}
            >
              {tab}
            </button>
          ))}
        </div>

        <div style={{ padding: "16px 20px" }}>
          {activeTab === "mixer" && (
            <div style={{ display: "flex", gap: 20, flexWrap: "wrap" }}>
              {/* Compact color swatches */}
              <div style={{ display: "flex", flexDirection: "column", gap: 16, flex: 1, minWidth: 200, alignItems: "flex-start" }}>
                <span style={{ fontSize: 10, color: "#999", letterSpacing: "0.08em", textTransform: "uppercase", fontFamily: "inherit" }}>Colors</span>
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", justifyContent: "space-between", gap: 12, width: "100%" }}>
                  {nodes.map((node, i) => (
                    <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12, width: 52, overflow: "visible" }}>
                      <label className="swatch-wrap" style={{ position: "relative", cursor: "pointer", display: "block", width: 52, height: 52, overflow: "visible" }}>
                        <div style={{
                          width: 52, height: 52, borderRadius: 12, background: node.color,
                          boxShadow: activeNode === i
                            ? `0 0 0 3px #111, 0 0 0 5px ${node.color}, 0 0 20px ${node.color}66`
                            : `0 0 10px ${node.color}33`,
                          border: activeNode === i
                            ? "2px solid rgba(255,255,255,0.6)"
                            : "2px solid rgba(255,255,255,0.1)",
                          transition: "all 0.2s",
                          transform: activeNode === i ? "scale(1.08)" : "scale(1)",
                        }}
                          onMouseEnter={(e) => { if (activeNode !== i) e.currentTarget.style.transform = "scale(1.06)"; }}
                          onMouseLeave={(e) => { if (activeNode !== i) e.currentTarget.style.transform = "scale(1)"; }}
                        />
                        <input
                          type="color" value={node.color}
                          onFocus={() => setActiveNode(i)}
                          onBlur={() => setActiveNode(null)}
                          onChange={(e) => updateNode(i, "color", e.target.value)}
                          style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer" }}
                        />
                        {nodes.length > 2 && (
                          <button
                            type="button"
                            className="swatch-delete"
                            onClick={(e) => { e.preventDefault(); e.stopPropagation(); removeNode(i); }}
                            title="Remove"
                            style={{
                              position: "absolute",
                              top: -6, right: -6,
                              width: 20, height: 20, borderRadius: "50%",
                              background: "#222",
                              border: "1px solid rgba(255,255,255,0.3)",
                              color: "#fff", cursor: "pointer",
                              padding: 0,
                              fontFamily: "inherit",
                              display: "flex", alignItems: "center", justifyContent: "center",
                              opacity: 0,
                              transition: "all 0.15s",
                              zIndex: 5,
                            }}
                          >
                            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M3 6h18" />
                              <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                            </svg>
                          </button>
                        )}
                      </label>
                      <input
                        type="range" min={0.15} max={1} step={0.01} value={node.radius}
                        onFocus={() => setActiveNode(i)}
                        onBlur={() => setActiveNode(null)}
                        onPointerDown={() => setActiveNode(i)}
                        onPointerUp={() => setActiveNode(null)}
                        onChange={(e) => updateNode(i, "radius", parseFloat(e.target.value))}
                        style={{
                          width: 52, height: 4, accentColor: "#999",
                          appearance: "none",
                          background: `linear-gradient(to right, #999, #999 ${((node.radius - 0.15) / 0.85) * 100}%, #2a2a2a ${((node.radius - 0.15) / 0.85) * 100}%)`,
                          borderRadius: 2, outline: "none", cursor: "pointer",
                        }}
                      />
                    </div>
                  ))}
                  {nodes.length < 8 && (
                    <button onClick={addNode}
                      onMouseEnter={(e) => { e.currentTarget.style.color = "#fff"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.4)"; }}
                      onMouseLeave={(e) => { e.currentTarget.style.color = "#555"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.15)"; }}
                      style={{
                      width: 52, height: 52, borderRadius: 12,
                      border: "1px dashed rgba(255,255,255,0.15)", background: "none",
                      color: "#555", cursor: "pointer", fontSize: 18, fontFamily: "inherit",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      transition: "all 0.15s",
                    }}>+</button>
                  )}
                </div>
              </div>

              {/* Divider */}
              <div style={{ width: 1, background: "rgba(255,255,255,0.06)", alignSelf: "stretch" }} />

              {/* Effects */}
              <div style={{ display: "flex", flexDirection: "column", gap: 12, flex: 1, minWidth: 200 }}>
                <span style={{ fontSize: 10, color: "#999", letterSpacing: "0.08em", textTransform: "uppercase", fontFamily: "inherit" }}>Effects</span>
                <Slider value={blur} onChange={setBlur} min={0} max={1} step={0.01} label="Blur" />
                <Slider value={grain} onChange={setGrain} min={0} max={1} step={0.01} label="Grain" />
                <Slider value={brightness} onChange={setBrightness} min={0.3} max={2} step={0.01} label="Brightness" />
                <Slider value={saturation} onChange={setSaturation} min={0} max={2.5} step={0.01} label="Saturation" />
                <Slider value={scale} onChange={setScale} min={0.5} max={2} step={0.01} label="Scale" />
                <Slider value={rotation} onChange={setRotation} min={0} max={360} step={1} label="Rotation" />
              </div>
            </div>
          )}

          {activeTab === "presets" && (
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 8 }}>
              {presetPalettes.map((preset) => (
                <button
                  key={preset.name}
                  onClick={() => applyPreset(preset.colors)}
                  style={{
                    display: "flex", alignItems: "center", gap: 8,
                    padding: "8px 12px", borderRadius: 8,
                    background: "rgba(255,255,255,0.04)",
                    border: "1px solid rgba(255,255,255,0.08)",
                    cursor: "pointer", transition: "all 0.2s",
                    fontFamily: "inherit",
                    flex: "1 1 auto",
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(255,255,255,0.08)"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.15)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = "rgba(255,255,255,0.04)"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)"; }}
                >
                  <div style={{ display: "flex", gap: 4 }}>
                    {preset.colors.map((c, j) => (
                      <div key={j} style={{ width: 16, height: 16, borderRadius: 4, background: c }} />
                    ))}
                  </div>
                  <span style={{ fontSize: 11, color: "#aaa" }}>{preset.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Fallback: if download was blocked, show "didn't work?" link */}
      {(downloadState === "ready" || downloadState === "showImage") && downloadDataUrl && (
        <div style={{ width: "100%", maxWidth: 900, display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
          {downloadState === "ready" && (
            <button
              onClick={() => setDownloadState("showImage")}
              style={{
                background: "none", border: "none", color: "#555", fontSize: 11,
                cursor: "pointer", fontFamily: "inherit", textDecoration: "underline",
                padding: 4,
              }}
            >
              Download didn't work? Click here to save manually
            </button>
          )}
          {downloadState === "showImage" && (
            <div style={{
              width: "100%", background: "rgba(255,255,255,0.03)", borderRadius: 12,
              border: "1px solid rgba(255,255,255,0.08)", padding: 16,
              display: "flex", flexDirection: "column", alignItems: "center", gap: 8,
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", width: "100%", alignItems: "center" }}>
                <span style={{ fontSize: 11, color: "#888" }}>Right-click (or long-press) the image below → Save Image As</span>
                <button onClick={closeImagePreview} style={{
                  background: "none", border: "none", color: "#555", cursor: "pointer", fontSize: 16,
                }}>×</button>
              </div>
              <img
                src={downloadDataUrl}
                alt={`${size.label} gradient`}
                style={{ width: "100%", borderRadius: 8, border: "1px solid rgba(255,255,255,0.06)" }}
              />
            </div>
          )}
        </div>
      )}

      <style>{`
        input[type="range"]::-webkit-slider-thumb {
          -webkit-appearance: none;
          width: 14px; height: 14px; border-radius: 50%;
          background: #eee;
          box-shadow: 0 1px 4px rgba(0,0,0,0.4);
          cursor: pointer;
        }
        input[type="range"]::-moz-range-thumb {
          width: 14px; height: 14px; border-radius: 50%;
          background: #eee; border: none;
          box-shadow: 0 1px 4px rgba(0,0,0,0.4);
          cursor: pointer;
        }
        .swatch-wrap {
          overflow: visible !important;
        }
        .swatch-wrap:hover .swatch-delete,
        .swatch-delete:focus {
          opacity: 1 !important;
        }
        .swatch-delete:hover {
          background: #ef4444 !important;
          color: #fff !important;
          border-color: #ef4444 !important;
          transform: scale(1.1);
        }
        .remove-tooltip {
          position: absolute;
          bottom: calc(100% + 6px);
          left: 50%;
          transform: translateX(-50%);
          background: #333;
          color: #eee;
          font-size: 10px;
          font-family: 'SF Mono', 'Fira Code', monospace;
          padding: 4px 8px;
          border-radius: 4px;
          white-space: nowrap;
          pointer-events: none;
          opacity: 0;
          transition: opacity 0.15s;
        }
        .remove-tooltip::after {
          content: '';
          position: absolute;
          top: 100%;
          left: 50%;
          transform: translateX(-50%);
          border: 4px solid transparent;
          border-top-color: #333;
        }
        .remove-btn-wrap:hover .remove-tooltip {
          opacity: 1;
        }
      `}</style>
    </div>
  );
}
