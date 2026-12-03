import {
  BRAND,
  SceneDataSchema,
  type CanvasElement,
  type CodeBlockElement,
  type FontFamily,
  type MindmapNodeElement,
  type Point,
  type SceneData,
  type SceneFileMetadata,
} from "@unamed/shared";
import { getCommonBounds } from "./bounds";
import { renderStaticScene } from "./renderer";
import { computeElbowPoints, getArrowMidpoint } from "./shapes/drawLinear";
import { resolveThemeColor } from "./themeColors";
import { localStorageAdapter } from "@/lib/localStorageAdapter";

export interface ExportImageOptions {
  elements: CanvasElement[];
  selectedIds?: string[];
  onlySelection?: boolean;
  scale?: 1 | 2 | 3;
  theme?: "light" | "dark";
  transparentBackground?: boolean;
  padding?: number;
}

function selectExportElements(options: ExportImageOptions): CanvasElement[] {
  const active = options.elements.filter((el) => !el.isDeleted);
  if (options.onlySelection && options.selectedIds && options.selectedIds.length > 0) {
    const set = new Set(options.selectedIds);
    return active.filter(
      (el) => set.has(el.id) || (el.type === "text" && el.containerId && set.has(el.containerId)),
    );
  }
  return active;
}

export async function exportSceneToRasterBlob(
  options: ExportImageOptions,
  mimeType: "image/png" | "image/webp" = "image/png",
  quality = 0.94,
): Promise<Blob> {
  const items = selectExportElements(options);
  const bounds = getCommonBounds(items) ?? {
    minX: 0,
    minY: 0,
    maxX: 600,
    maxY: 400,
    width: 600,
    height: 400,
  };
  const padding = options.padding ?? 32;
  const scale = options.scale ?? 2;
  const theme = options.theme ?? "light";

  const cssWidth = Math.max(64, Math.ceil(bounds.width + padding * 2));
  const cssHeight = Math.max(64, Math.ceil(bounds.height + padding * 2));

  const canvas = document.createElement("canvas");
  canvas.width = cssWidth * scale;
  canvas.height = cssHeight * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas context unavailable");

  renderStaticScene(ctx, items, {
    viewport: {
      zoom: 1,
      scrollX: -bounds.minX + padding,
      scrollY: -bounds.minY + padding,
    },
    cssWidth,
    cssHeight,
    dpr: scale,
    theme,
    gridEnabled: false,
    gridSize: 20,
  });

  if (options.transparentBackground) {
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const [br, bg, bb] = theme === "dark" ? [0, 0, 0] : [255, 255, 255];
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i] === br && d[i + 1] === bg && d[i + 2] === bb) {
        d[i + 3] = 0;
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error(`${mimeType} export failed`));
      },
      mimeType,
      quality,
    );
  });
}

export async function exportSceneToPngBlob(options: ExportImageOptions): Promise<Blob> {
  return exportSceneToRasterBlob(options, "image/png");
}

export function exportSceneToHtmlString(options: ExportImageOptions, title: string = BRAND.name): string {
  const svg = exportSceneToSvgString(options);
  const bg = options.theme === "dark" ? "#000000" : "#FFFFFF";
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeXml(title)}</title>
<style>
  html, body { margin: 0; height: 100%; background: ${bg}; display: flex; align-items: center; justify-content: center; }
  svg { max-width: 96vw; max-height: 96vh; height: auto; width: auto; }
</style>
</head>
<body>
${svg}
</body>
</html>`;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildRoundedSvgPolyline(pts: Point[], ox: number, oy: number, radius: number): string {
  if (pts.length === 0) return "";
  const first = pts[0]!;
  if (radius <= 0 || pts.length < 3) {
    return pts.map(([px, py], idx) => `${idx === 0 ? "M" : "L"} ${ox + px} ${oy + py}`).join(" ");
  }

  const cmds: string[] = [`M ${ox + first[0]} ${oy + first[1]}`];
  for (let i = 1; i < pts.length - 1; i += 1) {
    const prev = pts[i - 1]!;
    const curr = pts[i]!;
    const next = pts[i + 1]!;
    const v1x = prev[0] - curr[0];
    const v1y = prev[1] - curr[1];
    const v2x = next[0] - curr[0];
    const v2y = next[1] - curr[1];
    const len1 = Math.hypot(v1x, v1y);
    const len2 = Math.hypot(v2x, v2y);
    if (len1 < 1 || len2 < 1) {
      cmds.push(`L ${ox + curr[0]} ${oy + curr[1]}`);
      continue;
    }
    const r = Math.min(radius, len1 / 2, len2 / 2);
    const sx = ox + curr[0] + (v1x / len1) * r;
    const sy = oy + curr[1] + (v1y / len1) * r;
    const ex = ox + curr[0] + (v2x / len2) * r;
    const ey = oy + curr[1] + (v2y / len2) * r;
    cmds.push(`L ${sx} ${sy} Q ${ox + curr[0]} ${oy + curr[1]} ${ex} ${ey}`);
  }
  const last = pts[pts.length - 1]!;
  cmds.push(`L ${ox + last[0]} ${oy + last[1]}`);
  return cmds.join(" ");
}

const CODE_KEYWORDS = new Set([
  "const",
  "let",
  "var",
  "function",
  "return",
  "async",
  "await",
  "import",
  "from",
  "export",
  "type",
  "interface",
  "CREATE",
  "TABLE",
  "SELECT",
  "FROM",
  "WHERE",
  "PRIMARY",
  "KEY",
  "NOT",
  "NULL",
  "REFERENCES",
  "DEFAULT",
  "UNIQUE",
  "TEXT",
]);

function renderSvgCodeBlock(el: CodeBlockElement, x: number, y: number, theme: "light" | "dark"): string {
  const isDark = theme === "dark";
  const w = Math.max(140, Math.abs(el.width));
  const h = Math.max(80, Math.abs(el.height));
  const r = Math.min(12, el.roundness || 10);
  const headerH = 30;
  const gutterW = 34;
  const clipId = `clip-${el.id.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const cardBg = isDark ? "#000000" : "#FFFFFF";
  const headerBg = isDark ? "#000000" : "#FFFFFF";
  const gutterBg = isDark ? "#000000" : "#FFFFFF";
  const borderCol = isDark ? "#52525B" : "#D4D4D8";
  const lang = (el.language || "ts").toUpperCase();
  const langPillW = Math.max(28, lang.length * 7 + 14);
  const langBg = isDark ? "rgba(235, 155, 22, 0.24)" : "rgba(235, 155, 22, 0.16)";
  const langFg = isDark ? "#F5A623" : "#B45309";
  const baseFg = isDark ? "#E4E4E7" : "#18181B";
  const numFg = isDark ? "#52525B" : "#A1A1AA";

  const fontSize = Math.min(13, el.fontSize || 12);
  const lineH = Math.round(fontSize * 1.5);
  const lines = (el.code || "").split("\n");
  const linesSvg: string[] = [];

  lines.forEach((line, idx) => {
    const ly = y + headerH + 10 + idx * lineH;
    if (ly + lineH > y + h - 4) return;
    linesSvg.push(
      `<text x="${x + gutterW - 8}" y="${ly}" fill="${numFg}" font-size="${fontSize - 1}" text-anchor="end" dominant-baseline="hanging" font-family="'JetBrains Mono', monospace">${idx + 1}</text>`,
    );

    const regex = /('[^']*'|"[^"]*"|`[^`]*`|\b[A-Za-z_][A-Za-z0-9_]*\b|\b\d+(?:\.\d+)?\b|[^'"`\w]+|.)/g;
    let cursorX = x + gutterW + 10;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(line)) !== null) {
      const tok = m[0]!;
      if (cursorX > x + w - 10) break;
      const color =
        (tok.startsWith("'") || tok.startsWith('"') || tok.startsWith("`")) && tok.length >= 2
          ? isDark
            ? "#34D399"
            : "#059669"
          : CODE_KEYWORDS.has(tok)
            ? isDark
              ? "#F5A623"
              : "#B45309"
            : /^\d+(?:\.\d+)?$/.test(tok)
              ? isDark
                ? "#FBBF24"
                : "#D97706"
              : baseFg;
      linesSvg.push(
        `<text x="${cursorX}" y="${ly}" fill="${color}" font-size="${fontSize}" xml:space="preserve" dominant-baseline="hanging" font-family="'JetBrains Mono', monospace">${escapeXml(tok)}</text>`,
      );
      cursorX += tok.length * (fontSize * 0.6);
    }
  });

  return [
    `<defs><clipPath id="${clipId}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" /></clipPath></defs>`,
    `<g opacity="${el.opacity / 100}">`,
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${cardBg}" stroke="${borderCol}" stroke-width="1.25" />`,
    `<g clip-path="url(#${clipId})">`,
    `<rect x="${x}" y="${y}" width="${w}" height="${headerH}" fill="${headerBg}" />`,
    `<line x1="${x}" y1="${y + headerH}" x2="${x + w}" y2="${y + headerH}" stroke="${borderCol}" stroke-width="1" />`,
    `<circle cx="${x + 16}" cy="${y + headerH / 2}" r="3.5" fill="#EF4444" />`,
    `<circle cx="${x + 30}" cy="${y + headerH / 2}" r="3.5" fill="#F59E0B" />`,
    `<circle cx="${x + 44}" cy="${y + headerH / 2}" r="3.5" fill="#10B981" />`,
    `<rect x="${x + w - langPillW - 10}" y="${y + 6}" width="${langPillW}" height="18" rx="5" fill="${langBg}" />`,
    `<text x="${x + w - langPillW / 2 - 10}" y="${y + 15.5}" fill="${langFg}" font-size="10" font-weight="600" text-anchor="middle" dominant-baseline="central" font-family="'JetBrains Mono', monospace">${escapeXml(lang)}</text>`,
    `<rect x="${x}" y="${y + headerH}" width="${gutterW}" height="${Math.max(0, h - headerH)}" fill="${gutterBg}" />`,
    ...linesSvg,
    `</g>`,
    `</g>`,
  ].join("\n");
}

export function exportSceneToSvgString(options: ExportImageOptions): string {
  const items = selectExportElements(options);
  const rawBounds = getCommonBounds(items) ?? {
    minX: 0,
    minY: 0,
    maxX: 600,
    maxY: 400,
    width: 600,
    height: 400,
  };
  const hasFrame = items.some((el) => el.type === "frame");
  const basePadding = options.padding ?? 32;
  const topExtra = hasFrame ? 30 : 0;
  const theme = options.theme ?? "light";
  const w = Math.max(64, Math.ceil(rawBounds.width + basePadding * 2));
  const h = Math.max(64, Math.ceil(rawBounds.height + basePadding * 2 + topExtra));
  const ox = -rawBounds.minX + basePadding;
  const oy = -rawBounds.minY + basePadding + topExtra;
  const sansFont = `'Plus Jakarta Sans', 'Inter', ui-sans-serif, system-ui, sans-serif`;
  const getSvgFont = (ff?: FontFamily) =>
    ff === "hand"
      ? `'Virgil', 'Caveat', cursive`
      : ff === "mono"
        ? `'JetBrains Mono', monospace`
        : sansFont;

  const parts: string[] = [];
  if (!options.transparentBackground) {
    parts.push(
      `<rect x="0" y="0" width="${w}" height="${h}" fill="${theme === "dark" ? "#000000" : "#FFFFFF"}" />`,
    );
  }

  // Pass 1: Mindmap parent -> child Bezier curves underneath nodes (parity with drawMindmapEdge)
  const mindmapMap = new Map<string, MindmapNodeElement>();
  for (const el of items) {
    if (el.type === "mindmap-node") mindmapMap.set(el.id, el);
  }
  for (const el of items) {
    if (el.type === "mindmap-node" && el.parentId) {
      const parent = mindmapMap.get(el.parentId);
      if (!parent) continue;
      const edgeCol = resolveThemeColor(el.branchColor || parent.strokeColor, theme);
      const fromRight = el.x >= parent.x;
      const sx = ox + (fromRight ? parent.x + parent.width : parent.x);
      const sy = oy + parent.y + parent.height / 2;
      const ex = ox + (fromRight ? el.x : el.x + el.width);
      const ey = oy + el.y + el.height / 2;
      const cpOffset = Math.max(32, Math.abs(ex - sx) * 0.45);
      const cp1x = fromRight ? sx + cpOffset : sx - cpOffset;
      const cp2x = fromRight ? ex - cpOffset : ex + cpOffset;
      parts.push(
        `<path d="M ${sx} ${sy} C ${cp1x} ${sy}, ${cp2x} ${ey}, ${ex} ${ey}" fill="none" stroke="${edgeCol}" stroke-width="2.25" stroke-linecap="round" />`,
      );
    }
  }

  // Defer arrow midpoint pills to render cleanly above shapes & connector shafts
  const deferredArrowPills: string[] = [];

  for (const el of items) {
    const stroke = resolveThemeColor(el.strokeColor, theme);
    const fill =
      el.backgroundColor === "transparent" ? "none" : resolveThemeColor(el.backgroundColor, theme);
    const x = el.x + ox;
    const y = el.y + oy;
    const bw = Math.abs(el.width);
    const bh = Math.abs(el.height);
    const cx = x + bw / 2;
    const cy = y + bh / 2;
    const transform = el.angle
      ? ` transform="rotate(${(el.angle * 180) / Math.PI} ${cx} ${cy})"`
      : "";

    if (el.type === "code-block") {
      parts.push(renderSvgCodeBlock(el, x, y, theme));
    } else if (el.type === "frame") {
      const frameStroke = theme === "dark" ? "#3F3F46" : "#D4D4D8";
      const labelBg = theme === "dark" ? "#27272A" : "#F4F4F5";
      const labelFg = theme === "dark" ? "#E4E4E7" : "#52525B";
      const frameBg = theme === "dark" ? "rgba(24, 24, 27, 0.35)" : "rgba(250, 250, 251, 0.6)";
      parts.push(
        `<rect x="${x}" y="${y}" width="${bw}" height="${bh}" rx="8" fill="${frameBg}" stroke="${frameStroke}" stroke-width="1.5" stroke-dasharray="6 4" opacity="${el.opacity / 100}"${transform} />`,
      );
      const fname = el.name || "Frame";
      const pillW = Math.max(48, fname.length * 6.8 + 18);
      const pillH = 22;
      const pillY = y - pillH - 6;
      parts.push(
        `<rect x="${x}" y="${pillY}" width="${pillW}" height="${pillH}" rx="6" fill="${labelBg}" stroke="${frameStroke}" stroke-width="1" />`,
        `<text x="${x + 8}" y="${pillY + pillH / 2}" fill="${labelFg}" font-size="11" font-weight="600" dominant-baseline="central" font-family="${sansFont}">${escapeXml(fname)}</text>`,
      );
    } else if (el.type === "sticky") {
      const fold = Math.min(18, bw * 0.16, bh * 0.16);
      const sFill = fill !== "none" ? fill : theme === "dark" ? "#78350F" : "#FEF3C7";
      const sStroke =
        el.strokeColor && el.strokeColor !== "#09090B"
          ? stroke
          : theme === "dark"
            ? "#B45309"
            : "#F59E0B";
      const textCol = theme === "dark" ? "#FEF3C7" : "#18181B";
      parts.push(
        `<path d="M ${x} ${y} L ${x + bw - fold} ${y} L ${x + bw} ${y + fold} L ${x + bw} ${y + bh} L ${x} ${y + bh} Z" fill="${sFill}" stroke="${sStroke}" stroke-width="1" opacity="${el.opacity / 100}"${transform} />`,
        `<polygon points="${x + bw - fold},${y} ${x + bw - fold},${y + fold} ${x + bw},${y + fold}" fill="${theme === "dark" ? "rgba(255,255,255,0.14)" : "rgba(0,0,0,0.06)"}"${transform} />`,
      );
      if (el.text) {
        const rawLines = el.text.split("\n");
        const maxChars = Math.max(10, Math.floor((bw - 24) / (el.fontSize * 0.54)));
        const lines: string[] = [];
        for (const rawLine of rawLines) {
          if (rawLine.length <= maxChars) {
            lines.push(rawLine);
            continue;
          }
          let cur = "";
          for (const word of rawLine.split(" ")) {
            const candidate = cur ? `${cur} ${word}` : word;
            if (candidate.length > maxChars && cur) {
              lines.push(cur);
              cur = word;
            } else {
              cur = candidate;
            }
          }
          if (cur) lines.push(cur);
        }
        const lineH = el.fontSize * 1.3;
        const startY = cy - ((lines.length - 1) * lineH) / 2;
        const tspans = lines
          .map(
            (line, idx) =>
              `<tspan x="${cx}" y="${startY + idx * lineH}">${escapeXml(line)}</tspan>`,
          )
          .join("");
        parts.push(
          `<text x="${cx}" y="${startY}" fill="${textCol}" font-size="${el.fontSize}" text-anchor="middle" dominant-baseline="central" font-family="${getSvgFont(el.fontFamily)}"${transform}>${tspans}</text>`,
        );
      }
      if ((el.votes?.length ?? 0) > 0) {
        const countStr = `+${el.votes.length}`;
        const pw = el.votes.length > 9 ? 40 : 34;
        parts.push(
          `<rect x="${x + bw - pw - 8}" y="${y + bh - 26}" width="${pw}" height="18" rx="9" fill="${theme === "dark" ? "#27272A" : "#FFFFFF"}" stroke="${sStroke}" stroke-opacity="0.45" stroke-width="1" />`,
          `<text x="${x + bw - pw / 2 - 8}" y="${y + bh - 17}" fill="${textCol}" font-size="10" font-weight="600" text-anchor="middle" dominant-baseline="central" font-family="'JetBrains Mono', monospace">${countStr}</text>`,
        );
      }
    } else if (el.type === "rectangle" || el.type === "mindmap-node") {
      const isRootMindmap = el.type === "mindmap-node" && el.parentId === null;
      const nodeStroke =
        el.type === "mindmap-node"
          ? resolveThemeColor(el.branchColor || el.strokeColor, theme)
          : stroke;
      const rectFill =
        el.type === "mindmap-node"
          ? fill !== "none"
            ? fill
            : isRootMindmap
              ? nodeStroke
              : theme === "dark"
                ? "#18181B"
                : "#FFFFFF"
          : fill;
      const rx = el.type === "mindmap-node" ? Math.min(14, el.roundness || 10) : el.roundness || 8;
      parts.push(
        `<rect x="${x}" y="${y}" width="${bw}" height="${bh}" rx="${rx}" fill="${rectFill}" stroke="${nodeStroke}" stroke-width="${isRootMindmap ? 2 : el.strokeWidth}" opacity="${el.opacity / 100}"${transform} />`,
      );
      if (el.type === "mindmap-node" && el.text) {
        const nodeTextCol = isRootMindmap
          ? el.backgroundColor === "transparent"
            ? "#FFFFFF"
            : resolveThemeColor(el.strokeColor, theme)
          : theme === "dark"
            ? "#FAFAFA"
            : "#09090B";
        parts.push(
          `<text x="${cx}" y="${cy}" fill="${nodeTextCol}" font-size="${el.fontSize}" font-weight="${isRootMindmap ? 600 : 500}" text-anchor="middle" dominant-baseline="central" font-family="${getSvgFont(el.fontFamily)}"${transform}>${escapeXml(el.text)}</text>`,
        );
      }
    } else if (el.type === "ellipse") {
      parts.push(
        `<ellipse cx="${cx}" cy="${cy}" rx="${bw / 2}" ry="${bh / 2}" fill="${fill}" stroke="${stroke}" stroke-width="${el.strokeWidth}" opacity="${el.opacity / 100}"${transform} />`,
      );
    } else if (el.type === "diamond") {
      const pts = `${cx},${y} ${x + bw},${cy} ${cx},${y + bh} ${x},${cy}`;
      parts.push(
        `<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="${el.strokeWidth}" opacity="${el.opacity / 100}"${transform} />`,
      );
    } else if (el.type === "line" || el.type === "arrow" || el.type === "freedraw") {
      const isElbowed = el.type === "arrow" && (el.routing === "elbowed" || el.elbowed);
      const isCurved = el.type === "arrow" && el.routing === "curved";
      const effectivePts = isElbowed ? computeElbowPoints(el.points) : el.points;

      let d = "";
      if (isCurved && effectivePts.length === 2) {
        const [p0, p1] = effectivePts as [Point, Point];
        const qx = (p0[0] + p1[0]) / 2;
        const qy = (p0[1] + p1[1]) / 2 - Math.abs(p1[0] - p0[0]) * 0.18;
        d = `M ${x + p0[0]} ${y + p0[1]} Q ${x + qx} ${y + qy} ${x + p1[0]} ${y + p1[1]}`;
      } else if (isElbowed) {
        const rad = el.type === "arrow" ? (el.elbowRadius ?? 10) : 0;
        d = buildRoundedSvgPolyline(effectivePts, x, y, rad);
      } else {
        d = effectivePts
          .map(([px, py], idx) => `${idx === 0 ? "M" : "L"} ${x + px} ${y + py}`)
          .join(" ");
      }

      parts.push(
        `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${el.strokeWidth}" stroke-linecap="round" stroke-linejoin="round" opacity="${el.opacity / 100}"${transform} />`,
      );

      if (el.type === "arrow" && effectivePts.length >= 2) {
        const last = effectivePts[effectivePts.length - 1]!;
        const prev = effectivePts[effectivePts.length - 2]!;
        const ex = x + last[0];
        const ey = y + last[1];
        const ang = Math.atan2(last[1] - prev[1], last[0] - prev[0]);
        const headLen = Math.max(8, el.strokeWidth * 3.5);
        const p1x = ex - headLen * Math.cos(ang - Math.PI / 6);
        const p1y = ey - headLen * Math.sin(ang - Math.PI / 6);
        const p2x = ex - headLen * Math.cos(ang + Math.PI / 6);
        const p2y = ey - headLen * Math.sin(ang + Math.PI / 6);
        parts.push(
          `<path d="M ${p1x} ${p1y} L ${ex} ${ey} L ${p2x} ${p2y}" fill="none" stroke="${stroke}" stroke-width="${el.strokeWidth}" stroke-linecap="round" stroke-linejoin="round" opacity="${el.opacity / 100}" />`,
        );

        if (el.label && el.label.trim().length > 0) {
          const [mx, my] = getArrowMidpoint(el);
          const lx = x + mx;
          const ly = y + my;
          const label = el.label.trim();
          const lw = Math.max(38, label.length * 6.8 + 16);
          const pillBg = theme === "dark" ? "#000000" : "#FFFFFF";
          const pillBorder = theme === "dark" ? "#52525B" : "#D4D4D8";
          const pillFg = theme === "dark" ? "#FAFAFA" : "#09090B";
          deferredArrowPills.push(
            `<rect x="${lx - lw / 2}" y="${ly - 10.5}" width="${lw}" height="21" rx="10.5" fill="${pillBg}" stroke="${pillBorder}" stroke-width="1" />`,
            `<text x="${lx}" y="${ly}" fill="${pillFg}" font-size="11" font-weight="600" text-anchor="middle" dominant-baseline="central" font-family="${getSvgFont("hand")}">${escapeXml(label)}</text>`,
          );
        }
      }
    } else if (el.type === "text") {
      const tx = el.textAlign === "center" ? cx : el.textAlign === "right" ? x + bw : x;
      const anchor = el.textAlign === "center" ? "middle" : el.textAlign === "right" ? "end" : "start";
      const lines = el.text.split("\n");
      const lineH = el.fontSize * 1.3;
      const blockH = lines.length * lineH;
      const startY =
        el.verticalAlign === "middle"
          ? cy - blockH / 2 + lineH / 2
          : y + el.fontSize;
      if (!el.containerId && el.textAlign === "center" && lines.length === 1 && el.fontSize <= 13) {
        const pillW = Math.max(32, el.text.length * (el.fontSize * 0.62) + 14);
        const pillH = Math.round(el.fontSize * 1.65);
        const pillBg = theme === "dark" ? "#000000" : "#FFFFFF";
        parts.push(
          `<rect x="${cx - pillW / 2}" y="${startY - pillH / 2}" width="${pillW}" height="${pillH}" rx="6" fill="${pillBg}" fill-opacity="0.94" />`,
        );
      }
      const tspans = lines
        .map(
          (line, idx) =>
            `<tspan x="${tx}" dy="${idx === 0 ? 0 : lineH}">${escapeXml(line)}</tspan>`,
        )
        .join("");
      parts.push(
        `<text x="${tx}" y="${startY}" fill="${stroke}" font-size="${el.fontSize}" text-anchor="${anchor}" dominant-baseline="central" font-family="${getSvgFont(el.fontFamily)}"${transform}>${tspans}</text>`,
      );
    }
  }

  parts.push(...deferredArrowPills);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">\n${parts.join("\n")}\n</svg>`;
}

export function serializeSceneJson(scene: SceneData): string {
  return JSON.stringify(
    {
      type: BRAND.slug,
      version: BRAND.sceneVersion,
      ...scene,
    },
    null,
    2,
  );
}

export async function exportSceneWithFilesJson(scene: SceneData): Promise<string> {
  const files: Record<string, SceneFileMetadata> = { ...(scene.files ?? {}) };

  for (const el of scene.elements) {
    if (el.type === "image" && el.fileId && !files[el.fileId]?.dataURL) {
      const url = await localStorageAdapter.getUrl(el.fileId);
      if (url) {
        try {
          const blob = await fetch(url).then((r) => r.blob());
          const dataURL = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result ?? ""));
            reader.readAsDataURL(blob);
          });
          files[el.fileId] = {
            id: el.fileId,
            mimeType: blob.type || "image/png",
            sizeBytes: blob.size,
            dataURL,
            created: Date.now(),
          };
        } catch {
          // Skip unreadable blob
        }
      }
    }
  }

  return serializeSceneJson({ ...scene, files });
}

export async function importSceneJson(rawJson: string): Promise<SceneData> {
  const parsed = JSON.parse(rawJson) as unknown;
  const validated = SceneDataSchema.parse(parsed);

  for (const [fileId, meta] of Object.entries(validated.files)) {
    if (meta.dataURL) {
      try {
        const res = await fetch(meta.dataURL);
        const blob = await res.blob();
        await localStorageAdapter.upload(blob, fileId);
      } catch {
        // Ignore broken inline file
      }
    }
  }

  return validated;
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function copyPngBlobToClipboard(blob: Blob): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.clipboard?.write || typeof ClipboardItem === "undefined") {
    return false;
  }
  await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
  return true;
}
