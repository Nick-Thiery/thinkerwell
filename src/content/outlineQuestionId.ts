// World Geography's and Southeast Asian History's original four units each retain
// their URLs. Their question order and content changed, so a saved choice from the
// old check must never score a new skill, or show under a new question.
const revised = new Set([
  'explaining-places', 'land-water-climate', 'population-movement-cities', 'resources-global-connections',
  'trade-and-power', 'war-and-independence', 'evidence-and-connections', 'memory-and-shared-histories',
]);

export function outlineQuestionId(section: string, index: number): string {
  const prefix = revised.has(section) ? section + '-v2' : section;
  return prefix + '-' + String(index + 1).padStart(2, '0');
}
