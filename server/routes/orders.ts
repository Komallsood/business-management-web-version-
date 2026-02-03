import express, { Response } from 'express';
import Order from '../models/Order';
import Flavour from '../models/Flavour';
import User from '../models/User';
import { AuthRequest } from '../middleware/auth';

const router = express.Router();

// Get orders (shopkeeper sees their own, owner sees all)
router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    let orders;
    if (req.userRole === 'owner') {
      orders = await Order.find().sort({ createdAt: -1 }).populate('shopkeeperId', 'name shopName');
    } else {
      orders = await Order.find({ shopkeeperId: req.userId }).sort({ createdAt: -1 });
    }
    res.json({ orders });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get single order
router.get('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const order = await Order.findById(req.params.id).populate('shopkeeperId', 'name shopName');
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    if (req.userRole === 'shopkeeper' && order.shopkeeperId.toString() !== req.userId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    res.json({ order });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Create order (shopkeeper only)
router.post('/', async (req: AuthRequest, res: Response) => {
  try {
    if (req.userRole !== 'shopkeeper') {
      return res.status(403).json({ error: 'Shopkeeper access required' });
    }

    const { items, preferredDeliveryDate } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Items required' });
    }

    if (!preferredDeliveryDate) {
      return res.status(400).json({ error: 'Preferred delivery date required' });
    }

    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    let totalCrates = 0;
    let totalBottles = 0;
    let totalAmount = 0;
    const orderItems = [];

    for (const item of items) {
      const flavour = await Flavour.findById(item.flavourId);
      if (!flavour || !flavour.isAvailable) {
        return res.status(400).json({ error: `Flavour ${item.flavourId} not found or unavailable` });
      }

      const quantity = parseInt(item.quantity);
      const bottles = quantity * flavour.bottlesPerCrate;
      const amount = quantity * flavour.pricePerCrate;

      totalCrates += quantity;
      totalBottles += bottles;
      totalAmount += amount;

      orderItems.push({
        flavourId: flavour._id,
        flavourName: flavour.name,
        quantity,
        pricePerCrate: flavour.pricePerCrate,
        totalBottles: bottles,
      });
    }

    const order = new Order({
      shopkeeperId: req.userId,
      shopkeeperName: user.name,
      items: orderItems,
      totalCrates,
      totalBottles,
      totalAmount,
      preferredDeliveryDate: new Date(preferredDeliveryDate),
      pendingAmount: totalAmount,
    });

    await order.save();
    
    // Emit socket event for real-time update
    const io = req.app.get('io');
    if (io) {
      const populatedOrder = await Order.findById(order._id).populate('shopkeeperId', 'name shopName');
      io.emit('order:created', populatedOrder || order);
    }
    
    res.status(201).json({ order });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Update order status (owner only)
router.put('/:id/status', async (req: AuthRequest, res: Response) => {
  try {
    if (req.userRole !== 'owner') {
      return res.status(403).json({ error: 'Owner access required' });
    }

    const { status, assignedDeliveryDate, assignedDeliveryTime, notes } = req.body;
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    order.status = status || order.status;
    if (assignedDeliveryDate) order.assignedDeliveryDate = new Date(assignedDeliveryDate);
    if (assignedDeliveryTime) order.assignedDeliveryTime = assignedDeliveryTime;
    if (notes !== undefined) order.notes = notes;

    await order.save();
    
    // Emit socket event for real-time update
    const io = req.app.get('io');
    if (io) {
      const populatedOrder = await Order.findById(order._id).populate('shopkeeperId', 'name shopName');
      io.emit('order:updated', populatedOrder || order);
    }
    
    res.json({ order });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
