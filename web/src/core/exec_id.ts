/**
 * The id ComfyUI executes a node under, which is not always `node.id`.
 *
 * A node inside a subgraph runs as "outer:inner", one segment per enclosing
 * subgraph node, and that is the `unique_id` the server keys its preview and
 * review caches by. `node.id` alone is only right on the root graph: inside a
 * subgraph it asks for a cache entry that was never written, or for the one
 * belonging to a root node that happens to share the number.
 *
 * Pure, so it is tested without a graph. Callers pass the root graph in.
 *
 * One subgraph used by several subgraph nodes has several execution ids for
 * the same inner node. The first instance found wins; the frontend gives an
 * extension no way to tell which instance the user opened.
 */

type Graph = any;

function nodesOf(graph: Graph): any[] {
  return graph?.nodes ?? graph?._nodes ?? [];
}

/** Ids of the subgraph nodes leading from `from` down to `target`. */
function pathTo(from: Graph, target: Graph, seen: Set<Graph>): string[] | null {
  if (seen.has(from)) return null;
  seen.add(from);
  for (const n of nodesOf(from)) {
    const sub = n?.subgraph;
    if (!sub) continue;
    if (sub === target) return [String(n.id)];
    const rest = pathTo(sub, target, seen);
    if (rest) return [String(n.id), ...rest];
  }
  return null;
}

/** The id the server knows this node by. */
export function execId(node: { id: number | string; graph?: unknown }, root: Graph): string {
  const own = String(node.id);
  const graph = node.graph;
  if (!graph || !root || graph === root) return own;
  const path = pathTo(root, graph, new Set());
  return path ? [...path, own].join(':') : own;
}

/** The node an execution id names, or undefined. The inverse of `execId`. */
export function nodeByExecId(root: Graph, id: unknown): any {
  if (id == null || !root) return undefined;
  const parts = String(id).split(':');
  let graph = root;
  for (const part of parts.slice(0, -1)) {
    graph = graph?.getNodeById?.(part)?.subgraph ?? graph?.getNodeById?.(Number(part))?.subgraph;
    if (!graph) return undefined;
  }
  const last = parts[parts.length - 1]!;
  return graph.getNodeById?.(last) ?? graph.getNodeById?.(Number(last)) ?? undefined;
}
