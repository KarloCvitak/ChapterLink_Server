import { Router, Request, Response, NextFunction } from 'express';
import { Status } from '../models';
import { verifyToken } from '../middlewares/verifyToken';

const router = Router();
router.use(verifyToken);

router.get('/', async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const statuses = await Status.findAll();
    res.json({ status: 'OK', statuses });
  } catch (e: unknown) {
    next(e);
  }
});

router.post('/', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const { status_name } = req.body as { status_name: string };

  if (!status_name) {
    res.status(400).json({ status: 'Error', message: 'status_name is required.' });
    return;
  }

  try {
    const newStatus = await Status.create({ status_name });
    res.status(201).json({ status: 'OK', newStatus });
  } catch (e: unknown) {
    next(e);
  }
});

router.get('/:id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const statusRecord = await Status.findByPk(req.params['id']);
    if (!statusRecord) {
      res.status(404).json({ status: 'Error', message: 'Status not found.' });
      return;
    }
    res.json({ status: 'OK', statusRecord });
  } catch (e: unknown) {
    next(e);
  }
});

router.put('/:id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const { status_name } = req.body as { status_name?: string };
  if (!status_name) {
    res.status(400).json({ status: 'Error', message: 'status_name is required.' });
    return;
  }

  try {
    const [updated] = await Status.update({ status_name }, { where: { status_id: Number(req.params['id']) } });
    if (!updated) {
      res.status(404).json({ status: 'Error', message: 'Status not found.' });
      return;
    }
    const statusRecord = await Status.findByPk(req.params['id']);
    res.json({ status: 'OK', statusRecord });
  } catch (e: unknown) {
    next(e);
  }
});

router.delete('/:id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const deleted = await Status.destroy({ where: { status_id: Number(req.params['id']) } });
    if (deleted) {
      res.json({ status: 'OK' });
    } else {
      res.status(404).json({ status: 'Error', message: 'Status not found.' });
    }
  } catch (e: unknown) {
    next(e);
  }
});

export default router;
