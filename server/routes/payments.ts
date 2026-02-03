import express, { Response } from 'express';
import Payment from '../models/Payment';
import Order from '../models/Order';
import { AuthRequest } from '../middleware/auth';

const router = express.Router();

// Get payments
router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    let payments;
    if (req.userRole === 'owner') {
      payments = await Payment.find().sort({ paymentDate: -1 }).populate('orderId shopkeeperId');
    } else {
      payments = await Payment.find({ shopkeeperId: req.userId })
        .sort({ paymentDate: -1 })
        .populate('orderId');
    }
    res.json({ payments });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Create payment
router.post('/', async (req: AuthRequest, res: Response) => {
  try {
    const { orderId, amount, paymentDate, paymentMethod, notes } = req.body;

    if (!orderId || !amount || !paymentDate || !paymentMethod) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    if (req.userRole === 'shopkeeper' && order.shopkeeperId.toString() !== req.userId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const user = await require('mongoose').model('User').findById(
      req.userRole === 'owner' ? order.shopkeeperId : req.userId
    );

    const payment = new Payment({
      orderId,
      shopkeeperId: order.shopkeeperId,
      shopkeeperName: user?.name || order.shopkeeperName,
      amount: parseFloat(amount),
      paymentDate: new Date(paymentDate),
      paymentMethod,
      notes,
    });

    await payment.save();

    // Update order payment status
    order.paidAmount = (order.paidAmount || 0) + parseFloat(amount);
    order.pendingAmount = order.totalAmount - order.paidAmount;

    if (order.pendingAmount <= 0) {
      order.paymentStatus = 'paid';
      order.pendingAmount = 0;
    } else if (order.paidAmount > 0) {
      order.paymentStatus = 'partial';
    }

    await order.save();

    // Emit socket event for real-time update
    const io = req.app.get('io');
    if (io) {
      io.emit('payment:created', { payment, order });
      io.to(`shopkeeper:${order.shopkeeperId}`).emit('payment:created', { payment, order });
    }

    res.status(201).json({ payment, order });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
