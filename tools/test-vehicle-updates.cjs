const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { buildVehicleUpdates } = require('./build-vehicle-updates.cjs');

const root = path.resolve(__dirname, '..');
const release = JSON.parse(fs.readFileSync(path.join(root, 'config/vehicle-release.json'), 'utf8'));
const marked = Object.values(release.trees).flat();
const { spectre35, winterRewards } = require('../docs/database/manifest.json');
const additions = [...spectre35.ids, ...winterRewards.ids];
assert.equal(release.major, '2.63');
assert.equal(marked.length, 43);
assert.deepEqual([...marked].sort(), additions.filter(id => id !== 'cn_t_34_85_tpo_50').sort());
const readData = file => {
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), context);
  return JSON.parse(JSON.stringify(context.window.WTVehicleUpdates));
};
const live = readData(path.join(root, 'public/vehicle-updates-data.js'));
assert.deepEqual(live, readData(path.join(root, 'docs/vehicle-updates-data.js')));
assert.deepEqual(live, require('../docs/database/manifest.json').vehicleUpdates);
assert.equal(live.basis, 'game-major-update');
assert.equal(live.status, 'reviewed');
assert.deepEqual(Object.values(live.trees).flat().sort(), [...marked].sort());

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'wt-release-test-'));
const write = (file, data) => {
  const target = path.join(temp, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, JSON.stringify(data));
};
try {
  fs.mkdirSync(path.join(temp, 'public'));
  write('config/vehicle-release.json', { ...release, major: '2.59', date: '2026-09-16',
    trees: { 'usa/aviation': ['f_102a_late', 'f_14d_vf_11'] } });
  write('config/data-version.json', { gameVersion: '2.59.0.27' });
  write('docs/database/manifest.json', { verified_at: '2099-01-01', files: [
    { path: 'database/usa/usa_aviation.json', added: ['b_52h', 'f_16xl'] },
  ] });
  write('docs/database/usa/usa_aviation.json', [{ researchable_vehicles: [[
    { data_unit_id: 'b_52h' }, { data_unit_id: 'f_16xl' },
    { items: [{ data_unit_id: 'f_102a_late' }, { data_unit_id: 'f_14d_vf_11' }] },
  ]] }]);
  const first = buildVehicleUpdates(temp);
  assert.deepEqual(first.trees['usa/aviation'], ['f_102a_late', 'f_14d_vf_11']);
  assert.equal(first.date, '2026-09-16');
  const output = fs.readFileSync(path.join(temp, 'public/vehicle-updates-data.js'), 'utf8');
  buildVehicleUpdates(temp);
  assert.equal(fs.readFileSync(path.join(temp, 'public/vehicle-updates-data.js'), 'utf8'), output);
  write('config/data-version.json', { gameVersion: '2.59.0.17', latestReview: { gameVersion: '2.61.0.9' } });
  const partial = buildVehicleUpdates(temp);
  assert.equal(partial.status, 'needs-review');
  assert.deepEqual(partial.trees['usa/aviation'], []);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(temp, 'docs/database/manifest.json'), 'utf8')).vehicleUpdates, partial);
  write('config/data-version.json', { gameVersion: '2.61.0.1', latestReview: { gameVersion: '2.59.0.88' } });
  const future = buildVehicleUpdates(temp);
  assert.equal(future.status, 'needs-review');
  assert.deepEqual(future.trees['usa/aviation'], []);
  console.log(JSON.stringify({ reviewed: marked.length, snapshotAdditionsIgnored: true, futureMajorClearsBadges: true, deterministic: true }));
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
