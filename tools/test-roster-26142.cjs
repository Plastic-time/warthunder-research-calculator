const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createHash } = require('node:crypto');
const { wikiUnits } = require('./audit-datamine-roster.cjs');
const manifest = require('../docs/database/manifest.json');
const catalog = require('../docs/database/modifications/catalog.json');
const roster = require('../docs/roster-audit.json');
const names = require('../docs/vehicle-names.json');
const snapshot = (country, type) => require('../docs/database/' + country + '/' + country + '_' + type + '.json');

test('all reviewed roster entries appear once with a localized name and a complete modification tree', () => {
  assert.equal(manifest.rosterUpdate.commit, '4268c8d0acfeeb8ba175176fabce053ceb74702f');
  assert.equal(manifest.spectre35.commit, '9c22889555881fc55987a54d597b5f6f84410208');
  for (const review of [manifest.rosterUpdate, manifest.spectre35, manifest.winterRewards]) {
    assert.equal(new Set(review.ids).size, review === manifest.winterRewards ? 5 : review === manifest.spectre35 ? 39 : 31);
    const seen = [];
    for (const [tree, audit] of Object.entries(roster.trees)) {
      const [country, type] = tree.split('/');
      for (const [id, unit] of wikiUnits(snapshot(country, type))) {
        if (!review.ids.includes(id)) continue;
        seen.push(id);
        const meta = catalog.chunks[catalog.vehicles[id]];
        const vehicle = require('../docs/' + meta.path).v[id];
        assert.equal(catalog.vehicles[id], country + '_' + type);
        const source = catalog.aircraftReview.ids.includes(id) ? catalog.aircraftReview : review;
        assert.equal(vehicle.gameSource.commit, source.commit);
        assert.deepEqual(vehicle.t, vehicle.m.reduce(([rp, sl], row) => [rp + row[7], sl + row[8]], [0, 0]));
        assert.equal(new Set(vehicle.m.map(row => row.slice(1, 4).join('/'))).size, vehicle.m.length);
        assert.equal(unit.game_source.commit, review.commit);
        assert.equal(audit.units[id].matched, true);
        assert.deepEqual(Object.keys(names.names[id]).sort(), ['de','en','es','fr','ja','ru','zh']);
      }
    }
    assert.deepEqual(seen.sort(), [...review.ids].sort());
  }
});

test('the PCE-842 event uses live battle ratings and excludes internal vehicle prices', () => {
  const unit = wikiUnits(snapshot('usa','boats')).get('us_pce_842_class');
  assert(unit);
  assert.equal(unit.br, '3.0');
  assert.deepEqual([unit.rp, unit.sp, unit.required_unit_id], [0, 0, '']);
  assert.equal(unit.game_source.acquisition.channel, 'vehicle-event');
  const vehicle = require('../docs/database/modifications/usa_boats.json').v[unit.data_unit_id];
  assert.deepEqual(vehicle.m.find(row => row[0] === 'new_ship_pumps').slice(7, 10), [17000, 27000, 480]);
  for (const id of ['us_pce_842_class', 'it_destroyer_audace', 'germ_battleship_pr_h39']) {
    const chunk = require('../docs/' + catalog.chunks[catalog.vehicles[id]].path);
    assert.equal(chunk.v[id].m.find(row => row[0] === 'ship_main_degaussing')[4], '消磁线圈');
    assert.equal(chunk.v[id].l.ship_main_degaussing.zh, '消磁线圈');
  }
});

test('the Leopard 2A8 retains its ordinary costs and the 2A7V prerequisite', () => {
  const unit = wikiUnits(snapshot('germany','ground')).get('germ_leopard_2a8');
  assert(unit);
  assert.deepEqual([unit.rp, unit.sp, unit.required_unit_id], [420000, 1120000, 'germ_leopard_2a7v']);
});

test('historical tree comparisons recover every pre-update byte including folder placement', () => {
  const before = require('./fixtures/roster-before-26142.json');
  const { restoreTree } = require('./roster-snapshot-26142.cjs');
  for (const [file, meta] of Object.entries(before.manifest)) {
    const restored = restoreTree(require('../docs/' + file));
    assert.equal(createHash('sha256').update(JSON.stringify(restored, null, 2) + '\n').digest('hex'), meta.sha256, file);
  }
});

test('J-35 requires PL-12A, PL-15 and three tier III purchases before PL-10', () => {
  const jet = require('../docs/database/modifications/china_aviation.json').v.j_35;
  const row = id => jet.m.find(m => m[0] === id);
  assert.deepEqual(row('cn_pl15')?.slice(7, 11), [16000, 24000, 530, ['cn_pl12a']]);
  assert.equal(row('cn_pl15')[2], 3);
  assert.deepEqual(row('cn_pl10')[10], ['cn_pl15']);
  assert.deepEqual(jet.r, [1, 2, 3]);
  assert.deepEqual(jet.t, [317000, 487000]);
  const data = {
    mods: jet.m.map(m => ({ id: m[0], tier: m[2], rp: m[7], sl: m[8], requires: m[10], order: m[11] })),
    tierRequirements: { 1: jet.r[0], 2: jet.r[1], 3: jet.r[2] },
  };
  const plan = require('../docs/modification-planner.js').plan(data, ['cn_pl10'], []);
  assert.deepEqual(plan.dependencyIds.sort(), ['cn_pl12a', 'cn_pl15']);
  assert.deepEqual([plan.rp, plan.sl], [117000, 179000]);
});

test('both Super Hornets branch from AIM-9M at tier I and keep AIM-120C independent of AIM-120B', () => {
  for (const id of ['fa_18e_block_2', 'fa_18f_block_2_raaf']) {
    const jet = require('../docs/' + catalog.chunks[catalog.vehicles[id]].path).v[id];
    const row = key => jet.m.find(m => m[0] === key);
    assert.deepEqual(row('us_aim_120b')?.slice(7, 11), [8800, 14000, 430, ['us_aim_9m']]);
    assert.equal(row('us_aim_120b')[2], 1);
    assert.deepEqual(row('us_aim_120c')[10], ['us_aim_9m']);
    assert.deepEqual([row('M60_belt_pack')[2], row('M60_new_gun')[2]], [2, 3]);
    assert.deepEqual(jet.r, [1, 3, 4]);
    assert.deepEqual(jet.t, [305900, 476000]);
  }
});

test('F-35I retains the old SPICE save key as an alias for SPICE 1000', () => {
  const jet = require('../docs/database/modifications/israel_aviation.json').v.f_35i_adir;
  assert.equal(jet.aliases?.il_spice_1000_2000, 'il_spice_1000');
  assert(!jet.m.some(m => m[0] === 'il_spice_1000_2000'));
  assert.deepEqual(jet.m.find(m => m[0] === 'il_spice_1000')[10], ['us_jdam']);
});

test('New Year rewards occupy special slots without ordinary research costs', () => {
  for (const [country, type, id, rank, slot, br, count, rp, sl] of [
    ['ussr', 'ground', 'ussr_aero_nkl_26_42', 'I', 0, '1.0', 13, 2970, 890],
    ['ussr', 'aviation', 'su_22m4_iriaf', 'VII', 2, '11.0', 28, 239400, 371000],
    ['usa', 'ground', 'us_himag', 'VII', 5, '12.7', 18, 275300, 456000],
    ['britain', 'ships', 'uk_battleship_king_georg_v', 'VI', 1, '8.0', 17, 227900, 392000],
    ['france', 'aviation', 'r_38_belgium', 'II', 0, '2.3', 11, 0, 0],
  ]) {
    const row = snapshot(country, type).find(r => r.rank === rank);
    const unit = row.premium_vehicles[1][slot];
    assert.equal(unit?.data_unit_id, id);
    assert.deepEqual([unit.br, unit.rp, unit.sp, unit.required_unit_id], [br, 0, 0, '']);
    assert.equal(unit.is_premium, id === 'r_38_belgium');
    assert.equal(unit.game_source.acquisition.type, 'event');
    const mods = require('../docs/' + catalog.chunks[catalog.vehicles[id]].path).v[id];
    assert.deepEqual([mods.m.length, ...mods.t], [count, rp, sl]);
    if (id === 'su_22m4_iriaf') {
      const data = {
        branch: 'aviation',
        mods: mods.m.map(m => ({ id: m[0], tier: m[2], rp: m[7], sl: m[8], requires: m[10], order: m[11] })),
        tierRequirements: { 1: mods.r[0], 2: mods.r[1], 3: mods.r[2] },
      };
      const plan = require('../docs/modification-planner.js').plan(data, ['su_17_x25'], ['f_4c_CdMin_Fuse']);
      assert.deepEqual(plan.dependencyIds, ['oghab_11']);
      assert.deepEqual([plan.rp, plan.sl], [14600, 23000]);
    }
  }
  for (const [id, moduleId, rp, sl] of [
    ['ussr_aero_nkl_26_42', 'tank_tool_kit', 200, 60],
    ['us_himag', 'tank_tool_kit', 6000, 31000],
    ['uk_battleship_king_georg_v', 'ship_tool_kit', 9100, 16000],
  ]) {
    const mods = require('../docs/' + catalog.chunks[catalog.vehicles[id]].path).v[id];
    assert.deepEqual(mods.m.find(m => m[0] === moduleId).slice(7, 9), [rp, sl], id);
  }
});
