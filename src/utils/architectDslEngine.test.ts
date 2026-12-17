import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseArchitectDsl,
  compileArchitectDslToElements,
  serializeElementsToArchitectDsl,
  hierarchicalAutoArrangeElements,
} from './architectDslEngine.ts';
import { getErdTableRowCenterY, recomputeBoundArrows } from './excalidrawGeometry.ts';
import { serializeElementsToSchemaDocument } from './schemaEngine.ts';

describe('Calque Architect DSL & ERD Geometry Engine', () => {
  it('enforces strict PK -> FK Crow Foot cardinality orientation and nullable glyphs', () => {
    const dsl = `
      type erd
      users [color: blue] {
        id uuid pk
        email string unique
      }
      orders [color: emerald] {
        id uuid pk
        user_id uuid fk
        reviewer_id uuid nullable fk
      }
      users.id < orders.user_id
      orders.reviewer_id > users.id [nullable]
      users.id - orders.id
      users.id <> orders.user_id
    `;
    const { parsed, elements } = compileArchitectDslToElements(dsl);
    assert.equal(parsed.errors.length, 0);

    const arrows = elements.filter((e) => e.type === 'arrow');
    assert.equal(arrows.length, 4);

    // 1. users.id < orders.user_id => bar (1) at users.id, crowsfoot (many) at orders.user_id
    assert.equal(arrows[0].startArrowhead, 'bar');
    assert.equal(arrows[0].endArrowhead, 'crowsfoot');
    assert.equal(arrows[0].startBinding?.columnName, 'id');
    assert.equal(arrows[0].endBinding?.columnName, 'user_id');

    // 2. orders.reviewer_id > users.id [nullable] => many-optional at orders.reviewer_id, bar (one) at users.id
    assert.equal(arrows[1].startArrowhead, 'many-optional');
    assert.equal(arrows[1].endArrowhead, 'bar');
    assert.equal(arrows[1].startBinding?.columnName, 'reviewer_id');
    assert.equal(arrows[1].endBinding?.columnName, 'id');

    // 3. 1:1
    assert.equal(arrows[2].startArrowhead, 'bar');
    assert.equal(arrows[2].endArrowhead, 'bar');

    // 4. N:M
    assert.equal(arrows[3].startArrowhead, 'crowsfoot');
    assert.equal(arrows[3].endArrowhead, 'crowsfoot');

    const schemaDoc = serializeElementsToSchemaDocument(elements);
    assert.equal(schemaDoc.relationships[0].cardinality, 'one-to-many');
    assert.equal(schemaDoc.relationships[1].cardinality, 'many-to-one');
  });

  it('anchors ERD connectors to exact column row Y and preserves column alignment across node drags', () => {
    const dsl = `
      type erd
      users [color: blue] {
        id uuid pk
        email string unique
        org_id uuid
      }
      orders [color: emerald] {
        id uuid pk
        total int
        status text
        user_id uuid fk
      }
      users.id < orders.user_id
    `;
    const { elements } = compileArchitectDslToElements(dsl);
    const usersEl = elements.find((e) => e.dslKey === 'erd:users')!;
    const ordersEl = elements.find((e) => e.dslKey === 'erd:orders')!;
    const rel = elements.find((e) => e.type === 'arrow')!;

    const expectedStartY = getErdTableRowCenterY(usersEl, 'id')!;
    const expectedEndY = getErdTableRowCenterY(ordersEl, 'user_id')!;
    assert.ok(Math.abs(rel.y - expectedStartY) <= 1.5, 'Start Y must align with users.id row center');
    const relEndY = rel.y + rel.points![rel.points!.length - 1].y;
    assert.ok(Math.abs(relEndY - expectedEndY) <= 1.5, 'End Y must align with orders.user_id row center');

    // Simulate dragging orders table down by 140px and across to the left of users
    const movedOrders = {
      ...ordersEl,
      x: usersEl.x - 420,
      y: ordersEl.y + 140,
    };
    const updated = recomputeBoundArrows(
      elements.map((e) => (e.id === ordersEl.id ? movedOrders : e)),
      new Set([ordersEl.id])
    );
    const movedArrow = updated.find((e) => e.id === rel.id)!;
    const movedEndY = movedArrow.y + movedArrow.points![movedArrow.points!.length - 1].y;
    const newExpectedEndY = getErdTableRowCenterY(movedOrders, 'user_id')!;

    assert.ok(
      Math.abs(movedEndY - newExpectedEndY) <= 1.5,
      'Dragged table must retain exact column row Y alignment'
    );
    assert.equal(movedArrow.endBinding?.port, 'right', 'Arrow should flip port cleanly when table moves left');
    assert.equal(movedArrow.startBinding?.port, 'left');
  });

  it('reports exact line numbers for unclosed brace syntax errors', () => {
    const brokenDsl = [
      'type cloud',
      'title Broken Topology',
      'VPC [color: blue] {',
      '  API [icon: service]',
      'Gateway > API: gRPC',
    ].join('\n');

    const parsed = parseArchitectDsl(brokenDsl);
    assert.ok(parsed.errors.length >= 1, 'Expected unclosed brace diagnostic');
    assert.equal(parsed.errors[0].line, 3);
    assert.ok(parsed.errors[0].message.toLowerCase().includes('unclosed'));
  });

  it('parses DBML namespaces, Enum blocks, Indexes blocks, composite PKs, and round-trips DSL serialization', () => {
    const dsl = `
      type erd
      enum billing.plan_tier {
        free
        pro
        enterprise
      }
      billing.tenants [color: indigo] {
        org_id uuid pk
        slug string unique
        tier billing.plan_tier
        Indexes {
          (slug) [unique, name: 'idx_tenants_slug']
        }
      }
      billing.memberships [color: blue] {
        tenant_id uuid pk fk
        user_id uuid pk
        Indexes {
          (tenant_id, user_id) [unique]
        }
      }
      billing.tenants.org_id < billing.memberships.tenant_id [delete: cascade]
    `;

    const { parsed, elements } = compileArchitectDslToElements(dsl);
    assert.equal(parsed.errors.length, 0);
    assert.equal(parsed.erdEnums?.length, 1);
    assert.equal(parsed.erdEntities.length, 2);

    const tenantsEl = elements.find((e) => e.dslKey === 'erd:billing.tenants')!;
    assert.ok(tenantsEl);
    assert.equal(tenantsEl.tableData?.indexes?.[0]?.name, 'idx_tenants_slug');

    const roundTrip = serializeElementsToArchitectDsl(elements, 'Billing');
    assert.ok(roundTrip.includes('type erd'));
    assert.ok(roundTrip.includes('billing.tenants.org_id < billing.memberships.tenant_id'));
  });

  it('arranges disconnected or layered architecture graphs without overlap via hierarchicalAutoArrangeElements', () => {
    const dsl = `
      type cloud
      Client [icon: webapp]
      Gateway [icon: gateway]
      Auth [icon: auth]
      DB [icon: postgres]
      Client > Gateway: HTTPS
      Gateway > Auth: mTLS
      Auth > DB: SQL
    `;
    const { elements } = compileArchitectDslToElements(dsl);
    // Stack all nodes on top of each other to verify auto-arrange separates them cleanly
    const stacked = elements.map((el) =>
      el.type === 'arrow' ? el : { ...el, x: 100, y: 100 }
    );
    const arranged = hierarchicalAutoArrangeElements(stacked, 'right');
    const nodes = arranged.filter((e) => e.type !== 'arrow');
    const xs = nodes.map((n) => n.x);
    assert.ok(new Set(xs).size >= 3, 'Topological ranks should spread horizontally');
  });
});
