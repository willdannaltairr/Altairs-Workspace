"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { forceCenter, forceCollide, forceLink, forceManyBody, forceSimulation, type SimulationNodeDatum, type SimulationLinkDatum } from "d3-force";
import { useTranslations } from "next-intl";
import type { GraphData } from "@/lib/notes";

type Node = SimulationNodeDatum & { id: string; title: string; folder: string | null };
type Link = SimulationLinkDatum<Node> & { source: string | Node; target: string | Node };

export function GraphView({ data }: { data: GraphData }) {
  const t = useTranslations("notes");
  const router = useRouter();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [filter, setFilter] = useState("");
  const [folderFilter, setFolderFilter] = useState("");
  const dragRef = useRef<{ node: Node | null; offsetX: number; offsetY: number }>({ node: null, offsetX: 0, offsetY: 0 });

  const folders = [...new Set(data.nodes.map((n) => n.folder).filter((f): f is string => Boolean(f)))];
  const visibleNodes = data.nodes.filter((n) => {
    const q = filter.trim().toLowerCase();
    return (!q || n.title.toLowerCase().includes(q)) && (!folderFilter || n.folder === folderFilter);
  });
  const visibleIds = new Set(visibleNodes.map((n) => n.id));
  const visibleEdges = data.edges.filter((e) => visibleIds.has(e.source) && visibleIds.has(e.target));

  useEffect(() => {
    const canvasEl = canvasRef.current;
    if (!canvasEl) return;
    const canvas: HTMLCanvasElement = canvasEl;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    const accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#e0b15c";
    const muted = getComputedStyle(document.documentElement).getPropertyValue("--muted").trim() || "#888";
    const border = getComputedStyle(document.documentElement).getPropertyValue("--border").trim() || "#333";

    const nodes: Node[] = visibleNodes.map((n, i) => ({
      id: n.id,
      title: n.title,
      folder: n.folder,
      x: width / 2 + Math.cos((i / Math.max(1, visibleNodes.length)) * Math.PI * 2) * 140,
      y: height / 2 + Math.sin((i / Math.max(1, visibleNodes.length)) * Math.PI * 2) * 110,
    }));
    const links: Link[] = visibleEdges.map((e) => ({ source: e.source, target: e.target }));
    const sim = forceSimulation<Node>(nodes)
      .force("link", forceLink<Node, Link>(links).id((d) => d.id).distance(90))
      .force("charge", forceManyBody<Node>().strength(-260))
      .force("center", forceCenter(width / 2, height / 2))
      .force("collide", forceCollide<Node>().radius(26))
      .stop();

    let raf = 0;
    let frame = 0;
    function draw() {
      ctx?.clearRect(0, 0, width, height);
      if (!ctx) return;
      ctx.strokeStyle = border;
      ctx.lineWidth = 1;
      for (const link of links) {
        const s = link.source as Node;
        const tar = link.target as Node;
        if (s.x == null || tar.x == null) continue;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y ?? 0);
        ctx.lineTo(tar.x, tar.y ?? 0);
        ctx.stroke();
      }
      for (const node of nodes) {
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(node.x ?? 0, node.y ?? 0, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = muted;
        ctx.font = "11px system-ui, sans-serif";
        ctx.textAlign = "center";
        const label = node.title.length > 22 ? `${node.title.slice(0, 22)}…` : node.title;
        ctx.fillText(label, node.x ?? 0, (node.y ?? 0) - 10);
      }
    }
    function tick() {
      sim.tick();
      draw();
      frame += 1;
      if (frame < 240) raf = window.requestAnimationFrame(tick);
    }
    raf = window.requestAnimationFrame(tick);

    function onPointerDown(event: PointerEvent) {
      const rect = canvas.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      const node = [...nodes].reverse().find((n) => Math.hypot((n.x ?? 0) - x, (n.y ?? 0) - y) < 16);
      dragRef.current = { node: node ?? null, offsetX: x - (node?.x ?? 0), offsetY: y - (node?.y ?? 0) };
      if (node) {
        node.fx = node.x;
        node.fy = node.y;
      }
    }
    function onPointerMove(event: PointerEvent) {
      const { node, offsetX, offsetY } = dragRef.current;
      if (!node) return;
      const rect = canvas.getBoundingClientRect();
      node.fx = event.clientX - rect.left - offsetX;
      node.fy = event.clientY - rect.top - offsetY;
      sim.alpha(0.3).restart();
      draw();
    }
    function onPointerUp(event: PointerEvent) {
      const { node } = dragRef.current;
      const wasDrag = node && (Math.abs((node.fx ?? 0) - event.offsetX) > 4 || Math.abs((node.fy ?? 0) - event.offsetY) > 4);
      if (node && !wasDrag) router.push(`/notes/${node.id}`);
      if (node) {
        node.fx = null;
        node.fy = null;
      }
      dragRef.current = { node: null, offsetX: 0, offsetY: 0 };
    }
    canvas.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      cancelAnimationFrame(raf);
      sim.stop();
      canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
    // Filter/font berubah → gambar ulang dengan data tersaring.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleNodes.map((n) => n.id).join(","), visibleEdges.length]);

  return (
    <div className="graph-wrap">
      <div className="graph-filters">
        <input
          className="field graph-filter-input"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder={t("graphFilter")}
          aria-label={t("graphFilter")}
        />
        <select className="field graph-folder" value={folderFilter} onChange={(e) => setFolderFilter(e.target.value)} aria-label={t("folderLabel")}>
          <option value="">{t("allFolders")}</option>
          {folders.map((f) => (
            <option key={f} value={f}>{f}</option>
          ))}
        </select>
        <span className="muted graph-count">{visibleNodes.length} · {visibleEdges.length}</span>
      </div>
      {visibleNodes.length === 0 ? (
        <p className="muted graph-empty">{t("graphEmpty")}</p>
      ) : (
        <canvas ref={canvasRef} className="graph-canvas" aria-label={t("graphTitle")} />
      )}
      <style>{`
        .graph-wrap { display: grid; gap: var(--space-3); }
        .graph-filters { display: flex; flex-wrap: wrap; gap: var(--space-2); align-items: center; }
        .graph-filter-input { min-height: 38px; flex: 1; min-width: 180px; }
        .graph-folder { min-height: 38px; }
        .graph-count { font-size: var(--text-xs); }
        .graph-canvas {
          width: 100%; height: 480px; display: block;
          border: 1px solid var(--border); border-radius: var(--radius-card);
          background: var(--surface); cursor: grab; touch-action: none;
        }
        .graph-empty { font-size: var(--text-sm); padding: var(--space-6); }
      `}</style>
    </div>
  );
}
