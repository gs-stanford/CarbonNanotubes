import assert from "node:assert/strict";

const url = new URL("/api/v1/figures", process.env.QA_URL ?? "http://127.0.0.1:3000");
const doi = "10.1038/srep00083";
const peak = "rec_9f248bc8cb23";
const specific = "specific_electrical_conductivity";
const absolute = "electrical_conductivity";
const base = { kind: "scatter", x: "specific_strength", y: specific };
const optIn = { include_contested: true };

async function plot(request, status = 200) {
  const response = await fetch(url, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...base, ...request })
  });
  const result = await response.json();
  assert.equal(response.status, status, JSON.stringify(result.error));
  return result;
}

for (const kind of ["scatter", "ranked", "trend", "ashby"]) {
  const eligible = await plot({ kind });
  assert.equal(eligible.comparison_policy.include_contested, false);
  assert(!eligible.record_ids.includes(peak));
  const full = await plot({ kind, filters: optIn, selected_record_id: peak });
  assert(full.comparison_policy.contested_record_ids.includes(peak));
  assert.equal(full.selected_record.measurementWarnings[specific], "contested");
  assert.equal(full.comparability.points[peak].grade, "D");
  assert.match(full.citations.copy_all, /10\.1126\/science\.1228061/);
  assert.equal(full.selected_record.values[specific], 20);
  console.log(kind, eligible.point_count, full.point_count);
}

const raw = { x: "diameter", y: absolute, filters: { doi }, selected_record_id: peak };
const retained = await plot(raw);
assert.equal(retained.selected_record.record_id, peak);
assert.equal(retained.selected_record.values[specific], undefined);
assert.equal(retained.selected_record.measurementMetadata.density, undefined);
assert.equal(retained.selected_record.measurement_challenge.doi, "10.1126/science.1228061");
assert(Math.abs(retained.selected_record.values[absolute] - 6.6) < 1e-6);
for (const x of ["density", "specific_volume", "specific_strength", specific]) {
  await plot({ ...raw, x }, 400);
  await plot({ ...raw, x, filters: { doi, ...optIn } });
}
await plot({ ...raw, filters: { doi, measurement_filter: "density:100:500" } }, 400);
await plot({ filters: { include_contested: "yes" } }, 400);
const offAxis = await plot({ ...raw, kind: "trend", x: specific, top_by: "x", top: 1 });
assert.equal(offAxis.top_points.length, 0);
const filters = { material_family: "CNT_or_CNT_hybrid", form_factor: "fiber_yarn" };
const screen = { minimum_x: 0, top: 1, temporary: { x: 1, y: 19 } };
const unrestricted = await plot({ ...screen, filters: { ...filters, ...optIn } });
const normal = await plot({ ...screen, filters });
assert.equal(unrestricted.requirement.best.doi, doi);
assert.match(unrestricted.top_points[0].contested_properties, /specific_strength/);
assert.notEqual(normal.requirement.best.doi, doi);
assert.equal(normal.temporary_point.y_rank + 1, unrestricted.temporary_point.y_rank);
console.log("Default CNT fiber leader:", normal.requirement.best.doi, normal.requirement.best.y_value);
