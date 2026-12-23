import { slugifyName } from './validators.js';

export async function generateUniqueId(Model, rawName, fallback = 'item') {
  const base = slugifyName(rawName, fallback);
  let candidate = base;
  let suffix = 2;

  // Loop until an unused slug id is found in the MongoDB collection
  while (await Model.exists({ id: candidate })) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }

  return candidate;
}
