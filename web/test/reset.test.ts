/**
 * The reset menu entry is added once per node type.
 *
 * index.ts adds it to every node in the pack, and Look, Curves and Review add
 * it again with their own options. That used to stack two identical entries in
 * the right-click menu, and the first of them reset the sliders without the
 * node's own `after` hook, leaving the curve points or HSL state behind.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { addResetMenu } from '../src/widgets/reset.ts';

function menuOf(nodeType: any): any[] {
  const node = Object.assign(new nodeType(), { type: 'PW_Test', widgets: [] });
  const options: any[] = [];
  node.getExtraMenuOptions(null, options);
  return options.filter((o) => o && /^Reset/.test(o.content));
}

describe('addResetMenu', () => {
  it('adds one entry however many times it is called', () => {
    class NodeType {}
    addResetMenu(NodeType);
    addResetMenu(NodeType, () => ({}));
    assert.equal(menuOf(NodeType).length, 1);
  });

  it("uses the node's own options over the pack-wide default", () => {
    class NodeType {}
    let ran = 0;
    addResetMenu(NodeType);
    addResetMenu(NodeType, () => ({ after: () => ran++ }));
    addResetMenu(NodeType);
    menuOf(NodeType)[0].callback();
    assert.equal(ran, 1);
  });

  it('keeps entries an earlier patch added', () => {
    class NodeType {
      getExtraMenuOptions(_c: unknown, options: any[]) {
        options.push({ content: 'Other' });
      }
    }
    addResetMenu(NodeType);
    const node: any = Object.assign(new NodeType(), { widgets: [] });
    const options: any[] = [];
    node.getExtraMenuOptions(null, options);
    assert.equal(options[0].content, 'Other');
  });
});
