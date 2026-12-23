import FacilityFact from '../models/FacilityFact.js';
import { resetFactsToDefaults } from '../models/seedDefaults.js';
import { generateUniqueId } from '../utils/uniqueId.js';
import { validateFactInput } from '../utils/validators.js';

async function getSortedFacts() {
  const docs = await FacilityFact.find().sort({ order: 1, createdAt: 1 });
  return docs.map((doc) => doc.toJSON());
}

export async function listFacts(_req, res, next) {
  try {
    const facts = await getSortedFacts();
    res.status(200).json({ facts });
  } catch (err) {
    next(err);
  }
}

export async function createFact(req, res, next) {
  try {
    const validated = validateFactInput(req.body);
    if (!validated.ok) {
      res.status(400).json({ ok: false, error: validated.error });
      return;
    }

    const id = await generateUniqueId(FacilityFact, validated.data.label, 'spec');
    const lastDoc = await FacilityFact.findOne().sort({ order: -1 }).select('order');
    const order = lastDoc ? lastDoc.order + 1 : 0;

    const createdDoc = await FacilityFact.create({
      id,
      ...validated.data,
      order,
    });

    const facts = await getSortedFacts();
    res.status(201).json({
      ok: true,
      fact: createdDoc.toJSON(),
      facts,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateFact(req, res, next) {
  try {
    const existing = await FacilityFact.findOne({ id: req.params.id });
    if (!existing) {
      res.status(404).json({ ok: false, error: 'Facility specification not found.' });
      return;
    }

    const validated = validateFactInput(req.body, existing);
    if (!validated.ok) {
      res.status(400).json({ ok: false, error: validated.error });
      return;
    }

    Object.assign(existing, validated.data);
    await existing.save();

    const facts = await getSortedFacts();
    res.status(200).json({
      ok: true,
      fact: existing.toJSON(),
      facts,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteFact(req, res, next) {
  try {
    const total = await FacilityFact.countDocuments();
    if (total <= 1) {
      res.status(400).json({
        ok: false,
        error: 'Keep at least one facility specification card.',
      });
      return;
    }

    const deleted = await FacilityFact.findOneAndDelete({ id: req.params.id });
    if (!deleted) {
      res.status(404).json({ ok: false, error: 'Facility specification not found.' });
      return;
    }

    const facts = await getSortedFacts();
    res.status(200).json({
      ok: true,
      deletedId: deleted.id,
      facts,
    });
  } catch (err) {
    next(err);
  }
}

export async function resetFacts(_req, res, next) {
  try {
    const docs = await resetFactsToDefaults();
    res.status(200).json({
      ok: true,
      facts: docs.map((doc) => doc.toJSON()),
    });
  } catch (err) {
    next(err);
  }
}
