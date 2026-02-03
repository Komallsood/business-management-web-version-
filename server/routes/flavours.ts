import express, { Response } from 'express';
import Flavour from '../models/Flavour';
import { AuthRequest } from '../middleware/auth';

const router = express.Router();

// Get all flavours
router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const flavours = await Flavour.find({ isAvailable: true }).sort({ name: 1 });
    res.json({ flavours });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get single flavour
router.get('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const flavour = await Flavour.findById(req.params.id);
    if (!flavour) {
      return res.status(404).json({ error: 'Flavour not found' });
    }
    res.json({ flavour });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Create flavour (owner only)
router.post('/', async (req: AuthRequest, res: Response) => {
  try {
    if (req.userRole !== 'owner') {
      return res.status(403).json({ error: 'Owner access required' });
    }

    const { name, pricePerCrate, bottlesPerCrate, isAvailable } = req.body;
    const flavour = new Flavour({
      name,
      pricePerCrate,
      bottlesPerCrate: bottlesPerCrate || 12,
      isAvailable: isAvailable !== undefined ? isAvailable : true,
    });

    await flavour.save();
    res.status(201).json({ flavour });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Update flavour (owner only)
router.put('/:id', async (req: AuthRequest, res: Response) => {
  try {
    if (req.userRole !== 'owner') {
      return res.status(403).json({ error: 'Owner access required' });
    }

    const flavour = await Flavour.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
    });
    if (!flavour) {
      return res.status(404).json({ error: 'Flavour not found' });
    }
    res.json({ flavour });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
