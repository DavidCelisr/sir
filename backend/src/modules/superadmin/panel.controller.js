import * as service from './panel.service.js';

// GET /api/superadmin/panel
export async function ver(req, res) {
  res.json(await service.obtenerPanel());
}
