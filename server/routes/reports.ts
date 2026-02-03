import express, { Response } from 'express';
import Order from '../models/Order';
import Payment from '../models/Payment';
import { AuthRequest } from '../middleware/auth';

const router = express.Router();

// Get sales report
router.get('/sales', async (req: AuthRequest, res: Response) => {
  try {
    const { startDate, endDate } = req.query;

    let query: any = {};
    if (req.userRole === 'shopkeeper') {
      query.shopkeeperId = req.userId;
    }

    if (startDate && endDate) {
      query.createdAt = {
        $gte: new Date(startDate as string),
        $lte: new Date(endDate as string),
      };
    }

    const orders = await Order.find(query);
    const deliveredOrders = orders.filter((o) => o.status === 'delivered');

    const totalCrates = deliveredOrders.reduce((sum, o) => sum + o.totalCrates, 0);
    const totalBottles = deliveredOrders.reduce((sum, o) => sum + o.totalBottles, 0);
    const totalIncome = deliveredOrders.reduce((sum, o) => sum + o.totalAmount, 0);
    const totalPaid = deliveredOrders.reduce((sum, o) => sum + (o.paidAmount || 0), 0);
    const outstandingPayments = deliveredOrders.reduce((sum, o) => sum + (o.pendingAmount || 0), 0);

    res.json({
      totalCrates,
      totalBottles,
      totalIncome,
      totalPaid,
      outstandingPayments,
      orderCount: deliveredOrders.length,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get daily sales
router.get('/daily', async (req: AuthRequest, res: Response) => {
  try {
    const { date } = req.query;
    if (!date) {
      return res.status(400).json({ error: 'Date required' });
    }

    const startDate = new Date(date as string);
    startDate.setHours(0, 0, 0, 0);
    const endDate = new Date(date as string);
    endDate.setHours(23, 59, 59, 999);

    let query: any = {
      createdAt: { $gte: startDate, $lte: endDate },
    };

    if (req.userRole === 'shopkeeper') {
      query.shopkeeperId = req.userId;
    }

    const orders = await Order.find(query);
    const deliveredOrders = orders.filter((o) => o.status === 'delivered');

    const totalCrates = deliveredOrders.reduce((sum, o) => sum + o.totalCrates, 0);
    const totalBottles = deliveredOrders.reduce((sum, o) => sum + o.totalBottles, 0);
    const totalIncome = deliveredOrders.reduce((sum, o) => sum + o.totalAmount, 0);
    const totalPaid = deliveredOrders.reduce((sum, o) => sum + (o.paidAmount || 0), 0);
    const outstandingPayments = deliveredOrders.reduce((sum, o) => sum + (o.pendingAmount || 0), 0);

    res.json({
      date,
      totalCrates,
      totalBottles,
      totalIncome,
      totalPaid,
      outstandingPayments,
      orderCount: deliveredOrders.length,
      orders: deliveredOrders,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
