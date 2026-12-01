import type { CodeBlockElement } from "@unamed/shared";
import { traceRoundedRect } from "./common";

const KEYWORDS = new Set([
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
  "SELECT",
  "FROM",
  "WHERE",
  "CREATE",
  "TABLE",
  "INSERT",
  "INTO",
  "UPDATE",
  "DELETE",
  "VALUES",
  "flowchart",
  "graph",
  "subgraph",
  "end",
  "if",
  "else",
  "for",
  "true",
  "false",
  "null",
]);

function tokenizeLine(
  line: string,
  isDark: boolean,
): Array<{ text: string; color: string }> {
  const baseColor = isDark ? "#E4E4E7" : "#18181B";
  const commentColor = isDark ? "#71717A" : "#71717A";
  const stringColor = isDark ? "#34D399" : "#059669";
  const keywordColor = isDark ? "#F5A623" : "#B45309";
  const numberColor = isDark ? "#FBBF24" : "#D97706";

  const trimmed = line.trimStart();
  if (trimmed.startsWith("//") || trimmed.startsWith("--") || trimmed.startsWith("#")) {
    return [{ text: line, color: commentColor }];
  }

  const parts: Array<{ text: string; color: string }> = [];
  const regex = /('[^']*'|"[^"]*"|`[^`]*`|\b[A-Za-z_][A-Za-z0-9_]*\b|\b\d+(?:\.\d+)?\b|.)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(line)) !== null) {
    const token = match[0]!;
    if (
      (token.startsWith("'") || token.startsWith('"') || token.startsWith("`")) &&
      token.length >= 2
    ) {
      parts.push({ text: token, color: stringColor });
    } else if (KEYWORDS.has(token)) {
      parts.push({ text: token, color: keywordColor });
    } else if (/^\d+(?:\.\d+)?$/.test(token)) {
      parts.push({ text: token, color: numberColor });
    } else {
      parts.push({ text: token, color: baseColor });
    }
  }
  return parts;
}

/** Renders a native syntax-highlighted code-block element on Canvas2D. */
export function drawCodeBlock(
  ctx: CanvasRenderingContext2D,
  el: CodeBlockElement,
  theme: "light" | "dark",
) {
  const isDark = theme === "dark";
  const w = Math.max(140, Math.abs(el.width));
  const h = Math.max(80, Math.abs(el.height));
  const radius = Math.min(12, el.roundness || 10);
  const headerH = 30;

  ctx.save();
  ctx.shadowColor = isDark ? "rgba(0,0,0,0.42)" : "rgba(9,9,11,0.08)";
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 5;

  traceRoundedRect(ctx, 0, 0, w, h, radius);
  ctx.fillStyle = isDark ? "#000000" : "#FFFFFF";
  ctx.fill();
  ctx.shadowColor = "transparent";

  ctx.strokeStyle = isDark ? "#52525B" : "#D4D4D8";
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // Clip interior for header strip + scrolling code lines
  ctx.beginPath();
  traceRoundedRect(ctx, 0, 0, w, h, radius);
  ctx.clip();

  ctx.fillStyle = isDark ? "#000000" : "#FFFFFF";
  ctx.fillRect(0, 0, w, headerH);

  ctx.strokeStyle = isDark ? "#52525B" : "#D4D4D8";
  ctx.beginPath();
  ctx.moveTo(0, headerH);
  ctx.lineTo(w, headerH);
  ctx.stroke();

  // Minimalist dots
  const dotColors = ["#EF4444", "#F59E0B", "#10B981"];
  dotColors.forEach((c, idx) => {
    ctx.beginPath();
    ctx.arc(16 + idx * 14, headerH / 2, 3.6, 0, Math.PI * 2);
    ctx.fillStyle = c;
    ctx.fill();
  });

  // Language pill
  const langLabel = (el.language || "ts").toUpperCase();
  ctx.font = '600 10px "JetBrains Mono", monospace';
  const pillW = ctx.measureText(langLabel).width + 14;
  traceRoundedRect(ctx, w - pillW - 10, 6, pillW, 18, 5);
  ctx.fillStyle = isDark ? "rgba(235, 155, 22, 0.24)" : "rgba(235, 155, 22, 0.16)";
  ctx.fill();
  ctx.fillStyle = isDark ? "#F5A623" : "#B45309";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(langLabel, w - pillW / 2 - 10, 15.5);

  // Code lines + gutter
  const fontSize = el.fontSize || 13;
  const lineH = Math.round(fontSize * 1.55);
  const gutterW = 34;
  const lines = (el.code || "").split("\n");

  ctx.fillStyle = isDark ? "#18181F" : "#F5F5F8";
  ctx.fillRect(0, headerH, gutterW, h - headerH);

  ctx.font = `400 ${fontSize}px "JetBrains Mono", monospace`;
  ctx.textBaseline = "top";

  lines.forEach((line, idx) => {
    const y = headerH + 10 + idx * lineH;
    if (y > h - 10) return;

    // Line number
    ctx.textAlign = "right";
    ctx.fillStyle = isDark ? "#52525B" : "#A1A1AA";
    ctx.fillText(String(idx + 1), gutterW - 8, y);

    // Syntax-highlighted tokens
    ctx.textAlign = "left";
    let cursorX = gutterW + 10;
    const tokens = tokenizeLine(line, isDark);
    for (const tok of tokens) {
      if (cursorX > w - 12) break;
      ctx.fillStyle = tok.color;
      ctx.fillText(tok.text, cursorX, y);
      cursorX += ctx.measureText(tok.text).width;
    }
  });

  ctx.restore();
}
