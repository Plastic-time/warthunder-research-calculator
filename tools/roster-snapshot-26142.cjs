// Reconstruct the preceding snapshot for the repository's historical integrity checks.
const winter = require('./fixtures/roster-before-winter-2027.json');
const previous = require('./fixtures/roster-before-26142.json');
const aircraft = require('./fixtures/aircraft-review-26354.json');
const spectre = require('./fixtures/roster-before-263.json');
const { createHash } = require('node:crypto');
const assert = require('node:assert/strict');

function indexNodes(tree) {
  const nodes = new Map();
  for (const rank of tree) for (const section of ['researchable_vehicles', 'premium_vehicles']) {
    for (const item of (rank[section] || []).flat()) {
      nodes.set(item.type + ':' + item.data_unit_id, item);
      for (const child of item.items || []) nodes.set('single:' + child.data_unit_id, child);
    }
  }
  return nodes;
}

function restoreTree(value) {
  const tree = structuredClone(value);
  for (const row of tree) {
    for (const column of row.premium_vehicles || []) {
      const index = column.findIndex(unit => winter.ids.includes(unit.data_unit_id));
      if (index >= 0) column.splice(index, 1);
    }
  }
  const nodes = indexNodes(tree);
  for (const { ids, ratings } of aircraft.previousRatings) {
    for (const id of ids) {
      const unit = nodes.get('single:' + id);
      if (!unit) continue;
      unit.br = ratings.by_battle.air.RB;
      unit.game_battle_ratings = structuredClone(ratings);
    }
  }
  return restoreLayout(restoreLayout(tree, spectre), previous);
}

function restoreLayout(tree, previous) {
  const nodes = indexNodes(tree);
  const entry = previous.trees.find(t => nodes.has('single:' + t.anchorId));
  if (!entry) return tree;
  for (const [key, fields] of Object.entries(entry.fields)) {
    Object.assign(nodes.get(key), fields);
  }
  for (const [key, fields] of Object.entries(entry.removeFields)) {
    for (const field of fields) delete nodes.get(key)[field];
  }
  const single = id => nodes.get('single:' + id);
  for (const { rank, section, columns } of entry.sections) {
    tree.find(row => row.rank === rank)[section] = columns.map(column => column.map(item =>
      typeof item === 'string' ? single(item) : { ...item, items: item.items.map(single) }));
  }
  return tree.filter(row => !entry.newRanks.includes(row.rank));
}

function restoreReviews(value, undo) {
  const copy = structuredClone(value);
  delete copy.aircraftReview;
  for (const [field, review] of [['winterRewards', winter], ['spectre35', spectre], ['rosterUpdate', previous]]) {
    if (!copy[field]) continue;
    delete copy[field];
    undo(copy, review);
  }
  return copy;
}

function restoreManifest(value) {
  const manifest = restoreReviews(value, (copy, review) => {
    copy.unit_count -= review.ids.length;
    copy.unique_units -= review.ids.length;
    for (const entry of copy.files) Object.assign(entry, review.manifest[entry.path]);
  });
  delete manifest.vehicleUpdates;
  return manifest;
}

function restoreRoster(value) {
  return restoreReviews(value, (copy, review) => {
    copy.acquisitionCounts = structuredClone(review.acquisitionCounts);
    for (const [key, changes] of Object.entries(review.audit)) {
      const tree = copy.trees[key];
      tree.matched -= changes.ids.length;
      for (const id of changes.ids) delete tree.units[id];
      if (changes.gameOnlyCount == null) delete tree.gameOnlyCount;
      else tree.gameOnlyCount = changes.gameOnlyCount;
      for (const [index, candidate] of changes.candidates) tree.candidates.splice(index, 0, candidate);
    }
  });
}

function restoreCatalog(value) {
  return restoreReviews(value, (copy, review) => {
    for (const id of review.ids) delete copy.vehicles[id];
    for (const [key, meta] of Object.entries(review.chunks)) {
      if (meta === null) delete copy.chunks[key];
      else copy.chunks[key] = structuredClone(meta);
    }
    copy.stats = structuredClone(review.catalogStats);
  });
}

function restoreChunk(value) {
  const copy = structuredClone(value);
  for (const id of [...winter.ids, ...spectre.ids, ...previous.ids]) delete copy.v[id];
  for (const [id, entry] of Object.entries(spectre.vehicles)) {
    if (!copy.v[id]) continue;
    const hash = createHash('sha256').update(JSON.stringify(copy.v[id]) + '\n').digest('hex');
    assert.equal(hash, aircraft.afterHashes[id] ?? entry.afterHash, id);
    copy.v[id] = structuredClone(entry.before);
  }
  return copy;
}

module.exports = { indexNodes, restoreTree, restoreManifest, restoreRoster, restoreCatalog, restoreChunk };
