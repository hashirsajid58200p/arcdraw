import { RoughGenerator } from "roughjs/bin/generator";
import type { Drawable, Options } from "roughjs/bin/core";
import type { CanvasElement } from "@unamed/shared";
import { localStorageAdapter } from "@/lib/localStorageAdapter";

export type CachedDrawable = Drawable | Drawable[];

interface CacheEntry {
  versionNonce: number;
  theme: "light" | "dark";
  drawable: CachedDrawable;
}

export type ImageCacheEntry =
  | { status: "loading" }
  | { status: "error" }
  | { status: "loaded"; image: ImageBitmap | HTMLImageElement };

class CanvasShapeCache {
  readonly rg = new RoughGenerator();
  private shapes = new Map<string, CacheEntry>();
  private images = new Map<string, ImageCacheEntry>();
  public hits = 0;
  public misses = 0;

  getOrCreate(
    element: CanvasElement,
    theme: "light" | "dark",
    factory: (rg: RoughGenerator) => CachedDrawable,
  ): CachedDrawable {
    const existing = this.shapes.get(element.id);
    if (
      existing &&
      existing.versionNonce === element.versionNonce &&
      existing.theme === theme
    ) {
      this.hits += 1;
      return existing.drawable;
    }

    this.misses += 1;
    const drawable = factory(this.rg);
    this.shapes.set(element.id, {
      versionNonce: element.versionNonce,
      theme,
      drawable,
    });
    return drawable;
  }

  invalidate(elementId: string) {
    this.shapes.delete(elementId);
  }

  clearShapes() {
    this.shapes.clear();
  }

  getImage(fileId: string, onLoaded?: () => void): ImageCacheEntry {
    const existing = this.images.get(fileId);
    if (existing) return existing;

    this.images.set(fileId, { status: "loading" });

    void (async () => {
      try {
        const url = await localStorageAdapter.getUrl(fileId);
        if (!url) {
          this.images.set(fileId, { status: "error" });
          onLoaded?.();
          return;
        }
        const img = new Image();
        img.decoding = "async";
        img.onload = () => {
          this.images.set(fileId, { status: "loaded", image: img });
          onLoaded?.();
        };
        img.onerror = () => {
          this.images.set(fileId, { status: "error" });
          onLoaded?.();
        };
        img.src = url;
      } catch {
        this.images.set(fileId, { status: "error" });
        onLoaded?.();
      }
    })();

    return { status: "loading" };
  }

  setImage(fileId: string, image: ImageBitmap | HTMLImageElement) {
    this.images.set(fileId, { status: "loaded", image });
  }
}

export const shapeCache = new CanvasShapeCache();

export function buildRoughOptions(
  element: CanvasElement,
  strokeColor: string,
  backgroundColor: string,
): Options {
  const fillStyleMap: Record<string, Options["fillStyle"]> = {
    solid: "solid",
    hachure: "hachure",
    "cross-hatch": "cross-hatch",
    dots: "dots",
  };

  return {
    seed: element.seed,
    roughness: element.roughness,
    stroke: strokeColor,
    strokeWidth: element.strokeWidth,
    fill: backgroundColor !== "transparent" ? backgroundColor : undefined,
    fillStyle: fillStyleMap[element.fillStyle] ?? "solid",
    fillWeight: Math.max(1, element.strokeWidth * 0.6),
    hachureGap: Math.max(4, element.strokeWidth * 2.5),
    strokeLineDash:
      element.strokeStyle === "dashed"
        ? [8, 6]
        : element.strokeStyle === "dotted"
          ? [2, 5]
          : undefined,
  };
}
