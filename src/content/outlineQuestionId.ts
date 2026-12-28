// The original four units retain their URLs. Their question order and content
// changed, so a saved choice from the old check must never score a new skill.
const revised = new Set(['explaining-places', 'land-water-climate', 'population-movement-cities', 'resources-global-connections']);

export function outlineQuestionId(section: string, index: number): string {
  const prefix = revised.has(section) ? section + '-v2' : section;
  return prefix + '-' + String(index + 1).padStart(2, '0');
}
