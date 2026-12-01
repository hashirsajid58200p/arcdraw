import { describe, expect, it } from "vitest";
import { CanvasElementSchema } from "@unamed/shared";
import { BOARD_TEMPLATES } from "../apps/web/src/lib/templatesCatalog";
import { exportSceneToSvgString } from "../apps/web/src/engine";

describe("Pro Blueprints Catalog (12 complex real-world templates)", () => {
  it("provides 12 distinct production blueprints with >= 20 valid schema elements each", () => {
    expect(BOARD_TEMPLATES.length).toBe(12);
    const seenIds = new Set<string>();

    for (const tpl of BOARD_TEMPLATES) {
      expect(seenIds.has(tpl.id)).toBe(false);
      seenIds.add(tpl.id);

      const els = tpl.buildElements();
      expect(els.length).toBeGreaterThanOrEqual(20);
      expect(tpl.tags.length).toBeGreaterThanOrEqual(2);

      for (const el of els) {
        const parsed = CanvasElementSchema.safeParse(el);
        expect(parsed.success, `Template ${tpl.id} element ${el.id} failed validation`).toBe(true);
      }

      const svg = exportSceneToSvgString({
        elements: els,
        theme: "light",
        transparentBackground: true,
        padding: 16,
      });
      expect(svg.startsWith("<svg")).toBe(true);
      expect(svg.length).toBeGreaterThan(200);
    }

    // Parity check 1: Microservices template code-block & elbowed arrow pills appear accurately in SVG
    const micro = BOARD_TEMPLATES.find((t) => t.id === "tpl-event-microservices")!;
    const microSvg = exportSceneToSvgString({ elements: micro.buildElements(), theme: "light" });
    expect(microSvg).toContain("OrderCreatedEvent");
    expect(microSvg).toContain("clipPath");
    expect(microSvg).toContain("gRPC");

    // Parity check 2: Strategy mindmap renders parent -> child cubic Bezier branch edges in SVG
    const mm = BOARD_TEMPLATES.find((t) => t.id === "tpl-product-strategy-mindmap")!;
    const mmEls = mm.buildElements();
    const mmSvg = exportSceneToSvgString({ elements: mmEls, theme: "light" });
    const curveMatches = mmSvg.match(/<path d="M [^"]+ C /g) ?? [];
    expect(curveMatches.length).toBe(mmEls.length - 1);
  });
});
