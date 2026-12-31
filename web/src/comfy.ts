/**
 * The ComfyUI frontend surface we depend on, in one file.
 *
 * Two reasons this exists rather than importing `/scripts/app.js` everywhere:
 *
 * 1. The frontend moves fast. Confining every touch point to one module means
 *    a breaking change is a handful of lines here rather than a hunt through
 *    every node file.
 * 2. `app` and `api` are provided by the host page, not bundled. Declaring the
 *    shape we rely on keeps the rest of the codebase type-checked against a
 *    contract we control.
 *
 * Verified against comfyui-frontend-package 1.47.11, 1.49.6 and 1.62.3, in both the
 * Classic and the Modern node design.
 */

// The host resolves these at runtime; esbuild leaves them external.
// @ts-ignore - provided by ComfyUI, no types published
import { app } from '/scripts/app.js';
// @ts-ignore
import { api } from '/scripts/api.js';

import { execId, nodeByExecId } from './core/exec_id.ts';

export { app, api };

/** Lowest frontend we have actually tested against. */
export const MIN_FRONTEND = [1, 40, 0] as const;

export interface WidgetLike {
  name: string;
  type: string;
  value: any;
  options?: Record<string, any>;
  callback?: (value: any) => void;
  computeSize?: (width: number) => [number, number];
  serialize?: boolean;
}

export interface NodeLike {
  id: number | string;
  type: string;
  size: [number, number];
  widgets?: WidgetLike[];
  graph?: unknown;
  setDirtyCanvas?: (fg: boolean, bg?: boolean) => void;
  onRemoved?: () => void;
  /** Called when a saved workflow applies its stored values to the node. */
  onConfigure?: (info: any) => any;
}

export function getWidget(node: NodeLike, name: string): WidgetLike | undefined {
  return node.widgets?.find((w) => w.name === name);
}

/** Parse the frontend version the host reports, or null if it will not say. */
export function frontendVersion(): number[] | null {
  const raw =
    (globalThis as any).__COMFYUI_FRONTEND_VERSION__ ??
    (app as any)?.frontendVersion ??
    (app as any)?.extensionManager?.version;
  if (typeof raw !== 'string') return null;
  const m = raw.match(/(\d+)\.(\d+)\.(\d+)/);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** Warn once if the host is older than we have tested. Never throw: a warning
 *  the user can act on beats a pack that refuses to load. */
export function warnIfUnsupported(): void {
  const v = frontendVersion();
  if (!v) return;
  const [a, b] = v;
  const [minA, minB] = MIN_FRONTEND;
  if (a < minA || (a === minA && b < minB)) {
    console.warn(
      `[PW Color] ComfyUI frontend ${v.join('.')} is older than the tested minimum ` +
        `${MIN_FRONTEND.join('.')}. Nodes may render incorrectly.`,
    );
  }
}

/** The whole workflow's graph, whichever subgraph the canvas is showing. */
function rootGraph(): any {
  return (app as any).rootGraph ?? (app as any).graph;
}

/** The id the server knows this node by: "outer:inner" inside a subgraph. */
export function serverId(node: NodeLike): string {
  return execId(node, (node.graph as any)?.rootGraph ?? rootGraph());
}

/** The node a server message names, on the root graph or inside a subgraph. */
export function nodeFromServerId(id: unknown): any {
  return nodeByExecId(rootGraph(), id);
}
