import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dedupeSourceClaims,buildReaderModel} from '../docs/graph-model.js';

const graph=JSON.parse(readFileSync(
  new URL('../docs/graph.json',import.meta.url),'utf8'
));
const pins=[
  {
    "id": "9d35060e0261",
    "alias": "SRC0162",
    "hash": "9d35060e0261f340ad93de9785cd05d7827300af2e102c334e12295478726c86",
    "count": 10,
    "bytes": 651211,
    "pages": [
      3,
      5
    ]
  },
  {
    "id": "cd4da46210e1",
    "alias": "SRC0194",
    "hash": "cd4da46210e1b296950232ce2617127674e6285c410074885f7229f0e9379ab8",
    "count": 9,
    "bytes": 426171,
    "pages": [
      3,
      9
    ]
  }
];

function checkReader(assert, merge, reader, g, expected) {
  const claims = reader(g, 'chain:android-app-framework').sourceClaims;

  function validate(rows) {
    for (const p of expected) {
      const entries = rows.filter(x => x.sourceId === p.id);
      assert.equal(entries.length, 1);
      assert.equal(entries[0].sha256, p.hash);
      assert.deepEqual(
        [...entries[0].pages].sort((a,b) => a-b),
        p.pages
      );
    }
  }

  validate(claims);

  const [a,b] = expected.map(
    p => claims.find(c => c.sourceId === p.id)
  );

  validate([b,a]);

  for (const field of ['sourceId','sha256','pages']) {
    assert.throws(() => validate([
      {...a, [field]: b[field]},
      {...b, [field]: a[field]}
    ]));
  }

  assert.deepEqual(
    merge([a, {...a, pages:[5,6]}])[0].pages,
    [3,5,6]
  );

  assert.equal(merge([a, {...b, sourceId:a.sourceId}]).length, 2);
  assert.equal(merge([{title:'x'}, {title:'x'}]).length, 2);
  assert.equal(merge([{sourceId:'x'}, {sourceId:'x'}]).length, 2);
  assert.equal(merge([{sha256:a.sha256}, {sha256:a.sha256}]).length, 2);
}

test('R02 I2C independent source identity and page provenance',()=>{
  checkReader(assert,dedupeSourceClaims,buildReaderModel,graph,pins);
});
