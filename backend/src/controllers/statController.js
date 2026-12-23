import StatCard from '../models/StatCard.js';
import { resetStatsToDefaults } from '../models/seedDefaults.js';
import { generateUniqueId } from '../utils/uniqueId.js';
import { validateStatInput } from '../utils/validators.js';

async function getSortedStats() {
  const docs = await StatCard.find().sort({ order: 1, createdAt: 1 });
  return docs.map((doc) => doc.toJSON());
}

export async function listStats(_req, res, next) {
  try {
    const stats = await getSortedStats();
    res.status(200).json({ stats });
  } catch (err) {
    next(err);
  }
}

export async function createStat(req, res, next) {
  try {
    const validated = validateStatInput(req.body);
    if (!validated.ok) {
      res.status(400).json({ ok: false, error: validated.error });
      return;
    }

    const id = await generateUniqueId(StatCard, validated.data.label, 'stat');
    const lastDoc = await StatCard.findOne().sort({ order: -1 }).select('order');
    const order = lastDoc ? lastDoc.order + 1 : 0;

    const createdDoc = await StatCard.create({
      id,
      ...validated.data,
      order,
    });

    const stats = await getSortedStats();
    res.status(201).json({
      ok: true,
      stat: createdDoc.toJSON(),
      stats,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateStat(req, res, next) {
  try {
    const existing = await StatCard.findOne({ id: req.params.id });
    if (!existing) {
      res.status(404).json({ ok: false, error: 'Summary stat card not found.' });
      return;
    }

    const validated = validateStatInput(req.body, existing);
    if (!validated.ok) {
      res.status(400).json({ ok: false, error: validated.error });
      return;
    }

    Object.assign(existing, validated.data);
    await existing.save();

    const stats = await getSortedStats();
    res.status(200).json({
      ok: true,
      stat: existing.toJSON(),
      stats,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteStat(req, res, next) {
  try {
    const total = await StatCard.countDocuments();
    if (total <= 1) {
      res.status(400).json({
        ok: false,
        error: 'Keep at least one summary metric card.',
      });
      return;
    }

    const deleted = await StatCard.findOneAndDelete({ id: req.params.id });
    if (!deleted) {
      res.status(404).json({ ok: false, error: 'Summary stat card not found.' });
      return;
    }

    const stats = await getSortedStats();
    res.status(200).json({
      ok: true,
      deletedId: deleted.id,
      stats,
    });
  } catch (err) {
    next(err);
  }
}

export async function resetStats(_req, res, next) {
  try {
    const docs = await resetStatsToDefaults();
    res.status(200).json({
      ok: true,
      stats: docs.map((doc) => doc.toJSON()),
    });
  } catch (err) {
    next(err);
  }
}
