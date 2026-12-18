import type { PlotRecord, PropertyKey } from "./data";
import type { CanonicalRecord, RecordQuery } from "./query-store";

// Version independently of the immutable source data. A challenge applies to
// particular combinations of records and properties, never to an entire DOI.
export const COMPARISON_POLICY = "contested-v1";

export type MeasurementChallenge = {
  properties: PropertyKey[];
  reason: string;
  reference: string;
  doi: string;
};

const zhao = {
  reason: "Zhao et al. reported group means for density. Given the spread in resistivity, Behabtu et al. questioned whether one density represented each filament. iCPM flags comparisons that rely on these means.",
  reference: "Behabtu et al. (2013), Supplementary Table S1, pp. 23–24",
  doi: "10.1126/science.1228061"
};
const densityBasis: PropertyKey[] = ["density", "specific_volume", "specific_electrical_conductivity"];
const challenges = new Map<string, MeasurementChallenge>([
  ["rec_9f248bc8cb23", {
    ...zhao,
    properties: [...densityBasis, "specific_strength"],
    reason: zhao.reason + " Zhao reported a peak of 19.6 kS m²/kg. Dividing the rounded 6.6 MS/m by 330 kg/m³ gives 20.0 kS m²/kg in iCPM."
  }],
  ["rec_0213d6e28ad9", { ...zhao, properties: densityBasis }],
  ["rec_f8b726871c86", { ...zhao, properties: [...densityBasis, "specific_strength"] }]
]);

export function excludedForComparison(query: RecordQuery): string[] {
  if (query.includeContested) return [];
  const keys = new Set(query.requiredProperties);
  if (query.property) keys.add(query.property);
  query.measurementRanges?.forEach(range => keys.add(range.property));
  return [...challenges].filter(([, item]) => item.properties.some(key => keys.has(key))).map(([id]) => id);
}

// Ranked and trend views can also use off-axis values for tie breaks, top-x,
// and temporary ranks. Never mutate a shared snapshot when masking them.
export function applyComparisonPolicy(item: CanonicalRecord, include: boolean): CanonicalRecord {
  const source = item.record;
  const challenge = challenges.get(source.record_id);
  if (!challenge) return item;
  const record: PlotRecord = {
    ...source, measurement_challenge: challenge,
    values: { ...source.values }, canonicalValues: { ...source.canonicalValues },
    measurementMetadata: { ...source.measurementMetadata }, measurementWarnings: { ...source.measurementWarnings }
  };
  for (const key of challenge.properties) {
    const measurement = source.measurementMetadata[key];
    if (!measurement) continue;
    if (!include) {
      delete record.values[key];
      delete record.canonicalValues[key];
      delete record.measurementMetadata[key];
      delete record.measurementWarnings[key];
    } else {
      record.measurementWarnings[key] = "contested";
      record.measurementMetadata[key] = { ...measurement, measurement_warning: "contested" };
    }
  }
  const measurements = item.measurements.flatMap(m => record.measurementMetadata[m.property] ?? []);
  return { ...item, record, measurements };
}
