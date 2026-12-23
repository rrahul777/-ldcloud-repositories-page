import Repository from '../models/Repository.js';
import { resetRepositoriesToDefaults } from '../models/seedDefaults.js';
import { generateUniqueId } from '../utils/uniqueId.js';
import { validateRepositoryInput } from '../utils/validators.js';

async function getSortedRepositories() {
  const docs = await Repository.find().sort({ order: 1, createdAt: 1 });
  return docs.map((doc) => doc.toJSON());
}

export async function listRepositories(_req, res, next) {
  try {
    const repositories = await getSortedRepositories();
    res.status(200).json({ repositories });
  } catch (err) {
    next(err);
  }
}

export async function createRepository(req, res, next) {
  try {
    const validated = validateRepositoryInput(req.body);
    if (!validated.ok) {
      res.status(400).json({ ok: false, error: validated.error });
      return;
    }

    const id = await generateUniqueId(Repository, validated.data.name, 'custom-repo');
    const lastDoc = await Repository.findOne().sort({ order: -1 }).select('order');
    const order = lastDoc ? lastDoc.order + 1 : 0;

    const createdDoc = await Repository.create({
      id,
      ...validated.data,
      order,
    });

    const repositories = await getSortedRepositories();
    res.status(201).json({
      ok: true,
      repository: createdDoc.toJSON(),
      repositories,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateRepository(req, res, next) {
  try {
    const existing = await Repository.findOne({ id: req.params.id });
    if (!existing) {
      res.status(404).json({ ok: false, error: 'Repository not found.' });
      return;
    }

    const validated = validateRepositoryInput(req.body, existing);
    if (!validated.ok) {
      res.status(400).json({ ok: false, error: validated.error });
      return;
    }

    Object.assign(existing, validated.data);
    await existing.save();

    const repositories = await getSortedRepositories();
    res.status(200).json({
      ok: true,
      repository: existing.toJSON(),
      repositories,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteRepository(req, res, next) {
  try {
    const deleted = await Repository.findOneAndDelete({ id: req.params.id });
    if (!deleted) {
      res.status(404).json({ ok: false, error: 'Repository not found.' });
      return;
    }

    const repositories = await getSortedRepositories();
    res.status(200).json({
      ok: true,
      deletedId: deleted.id,
      repositories,
    });
  } catch (err) {
    next(err);
  }
}

export async function resetRepositories(_req, res, next) {
  try {
    const docs = await resetRepositoriesToDefaults();
    res.status(200).json({
      ok: true,
      repositories: docs.map((doc) => doc.toJSON()),
    });
  } catch (err) {
    next(err);
  }
}
