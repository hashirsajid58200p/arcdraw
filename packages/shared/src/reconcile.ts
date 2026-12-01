import type { CanvasElement } from "./schema/index";

/**
 * Deterministic version-based CRDT reconciliation (Excalidraw-inspired):
 * Higher `version` wins; equal `version` breaks ties deterministically by `versionNonce`.
 */
export function shouldDiscardRemoteElement(
  local: CanvasElement | undefined,
  remote: CanvasElement,
): boolean {
  if (!local) return false;
  if (local.version > remote.version) return true;
  if (local.version === remote.version && local.versionNonce <= remote.versionNonce) {
    return true;
  }
  return false;
}

export function reconcileElements(
  localElements: readonly CanvasElement[],
  remoteElements: readonly CanvasElement[],
): CanvasElement[] {
  const localMap = new Map<string, CanvasElement>();
  for (const el of localElements) {
    localMap.set(el.id, el);
  }

  const result: CanvasElement[] = [];
  const seen = new Set<string>();

  for (const remote of remoteElements) {
    if (seen.has(remote.id)) continue;
    const local = localMap.get(remote.id);
    if (local && shouldDiscardRemoteElement(local, remote)) {
      result.push(local);
    } else {
      result.push(remote);
    }
    seen.add(remote.id);
  }

  for (const local of localElements) {
    if (!seen.has(local.id)) {
      result.push(local);
      seen.add(local.id);
    }
  }

  return result;
}
