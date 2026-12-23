import PeeringRoute from '../models/PeeringRoute.js';
import { resetRoutesToDefaults } from '../models/seedDefaults.js';
import { generateUniqueId } from '../utils/uniqueId.js';
import { validateRouteInput } from '../utils/validators.js';

async function getSortedRoutes() {
  const docs = await PeeringRoute.find().sort({ order: 1, createdAt: 1 });
  return docs.map((doc) => doc.toJSON());
}

export async function listRoutes(_req, res, next) {
  try {
    const routes = await getSortedRoutes();
    res.status(200).json({ routes });
  } catch (err) {
    next(err);
  }
}

export async function createRoute(req, res, next) {
  try {
    const validated = validateRouteInput(req.body);
    if (!validated.ok) {
      res.status(400).json({ ok: false, error: validated.error });
      return;
    }

    const id = await generateUniqueId(PeeringRoute, validated.data.city, 'route');
    const lastDoc = await PeeringRoute.findOne().sort({ order: -1 }).select('order');
    const order = lastDoc ? lastDoc.order + 1 : 0;

    const createdDoc = await PeeringRoute.create({
      id,
      ...validated.data,
      order,
    });

    const routes = await getSortedRoutes();
    res.status(201).json({
      ok: true,
      route: createdDoc.toJSON(),
      routes,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateRoute(req, res, next) {
  try {
    const existing = await PeeringRoute.findOne({ id: req.params.id });
    if (!existing) {
      res.status(404).json({ ok: false, error: 'Nepal peering route not found.' });
      return;
    }

    const validated = validateRouteInput(req.body, existing);
    if (!validated.ok) {
      res.status(400).json({ ok: false, error: validated.error });
      return;
    }

    Object.assign(existing, validated.data);
    await existing.save();

    const routes = await getSortedRoutes();
    res.status(200).json({
      ok: true,
      route: existing.toJSON(),
      routes,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteRoute(req, res, next) {
  try {
    const total = await PeeringRoute.countDocuments();
    if (total <= 1) {
      res.status(400).json({
        ok: false,
        error: 'Keep at least one Nepal route row.',
      });
      return;
    }

    const deleted = await PeeringRoute.findOneAndDelete({ id: req.params.id });
    if (!deleted) {
      res.status(404).json({ ok: false, error: 'Nepal peering route not found.' });
      return;
    }

    const routes = await getSortedRoutes();
    res.status(200).json({
      ok: true,
      deletedId: deleted.id,
      routes,
    });
  } catch (err) {
    next(err);
  }
}

export async function resetRoutes(_req, res, next) {
  try {
    const docs = await resetRoutesToDefaults();
    res.status(200).json({
      ok: true,
      routes: docs.map((doc) => doc.toJSON()),
    });
  } catch (err) {
    next(err);
  }
}
