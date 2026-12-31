/**
 * Execution ids for nodes inside subgraphs.
 *
 * ComfyUI runs a node that sits in a subgraph under the id "outer:inner", and
 * that is the key the server caches its preview under. Asking by the bare
 * inner id finds nothing, or finds whichever root node shares the number.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { execId, nodeByExecId } from '../src/core/exec_id.ts';

function graph(nodes: any[]): any {
  const g: any = { nodes, getNodeById: (id: unknown) => nodes.find((n) => String(n.id) === String(id)) };
  for (const n of nodes) n.graph = g;
  return g;
}

function fixture() {
  const leaf: any = { id: 6 };
  const inner = graph([leaf]);
  const mid: any = { id: 3, subgraph: inner };
  const outerSub = graph([mid, { id: 9 }]);
  const top: any = { id: 19, subgraph: outerSub };
  const plain: any = { id: 6 };
  const root = graph([plain, top]);
  return { root, plain, top, mid, leaf };
}

describe('execId', () => {
  it('is the bare id for a node on the root graph', () => {
    const { root, plain } = fixture();
    assert.equal(execId(plain, root), '6');
  });

  it('prefixes every enclosing subgraph node, outermost first', () => {
    const { root, mid, leaf } = fixture();
    assert.equal(execId(mid, root), '19:3');
    assert.equal(execId(leaf, root), '19:3:6');
  });

  it('falls back to the bare id when the node is not reachable from the root', () => {
    const { root } = fixture();
    const stray: any = { id: 4 };
    graph([stray]);
    assert.equal(execId(stray, root), '4');
    assert.equal(execId({ id: 5 }, root), '5');
  });
});

describe('nodeByExecId', () => {
  it('resolves what execId produced', () => {
    const { root, plain, leaf } = fixture();
    assert.equal(nodeByExecId(root, '6'), plain);
    assert.equal(nodeByExecId(root, 6), plain);
    assert.equal(nodeByExecId(root, '19:3:6'), leaf);
  });

  it('is undefined for a path that does not exist', () => {
    const { root } = fixture();
    assert.equal(nodeByExecId(root, '19:8:6'), undefined);
    assert.equal(nodeByExecId(root, '6:1'), undefined);
    assert.equal(nodeByExecId(root, undefined), undefined);
  });
});
