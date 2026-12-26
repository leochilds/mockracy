// Invented names built from syllables, so they belong to no particular culture.
const START = ['Ka', 'Ma', 'To', 'Ru', 'Se', 'Ha', 'No', 'Bi', 'Da', 'Lu', 'Ye', 'Or', 'Ti', 'Ash', 'Ko', 'Mi', 'Ba', 'Ne', 'Ul', 'Za', 'Fe', 'Go', 'Sha', 'Ve'];
const MID = ['', '', 'ra', 'li', 'no', 'sha', 'ke', 'mu', 'ta', 'ri'];
const END_F = ['na', 'la', 'ri', 'sa', 'ya', 'mi', 'ne', 'shi'];
const END_M = ['k', 'r', 'n', 'm', 'g', 'th', 'do', 'ru'];

export function makeName(sex: 'f' | 'm', pick: <T>(items: readonly T[]) => T): string {
  return pick(START) + pick(MID) + pick(sex === 'f' ? END_F : END_M);
}
