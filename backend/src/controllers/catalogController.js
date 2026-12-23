import { getMongoState } from '../config/db.js';
import FacilityFact from '../models/FacilityFact.js';
import PeeringRoute from '../models/PeeringRoute.js';
import Repository from '../models/Repository.js';
import StatCard from '../models/StatCard.js';

export function getHealth(_req, res) {
  const database = getMongoState();
  const isConnected = database.readyState === 1;

  res.status(isConnected ? 200 : 503).json({
    ok: isConnected,
    status: isConnected ? 'ok' : 'degraded',
    database,
    timestamp: new Date().toISOString(),
  });
}

export async function getCatalog(_req, res, next) {
  try {
    const [repositories, stats, routes, facts] = await Promise.all([
      Repository.find().sort({ order: 1, createdAt: 1 }),
      StatCard.find().sort({ order: 1, createdAt: 1 }),
      PeeringRoute.find().sort({ order: 1, createdAt: 1 }),
      FacilityFact.find().sort({ order: 1, createdAt: 1 }),
    ]);

    const timestamps = [...repositories, ...stats, ...routes, ...facts]
      .map((doc) => (doc.updatedAt ? new Date(doc.updatedAt).getTime() : 0))
      .filter((ms) => Number.isFinite(ms) && ms > 0);

    const updatedAt =
      timestamps.length > 0
        ? new Date(Math.max(...timestamps)).toISOString()
        : new Date().toISOString();

    res.status(200).json({
      repositories: repositories.map((doc) => doc.toJSON()),
      stats: stats.map((doc) => doc.toJSON()),
      routes: routes.map((doc) => doc.toJSON()),
      facts: facts.map((doc) => doc.toJSON()),
      updatedAt,
    });
  } catch (err) {
    next(err);
  }
}
