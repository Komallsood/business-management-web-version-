'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { flavoursAPI, ordersAPI, paymentsAPI, reportsAPI } from '@/lib/api';
import { format } from 'date-fns';
import { useSocket } from '@/hooks/useSocket';

interface Flavour {
  _id: string;
  name: string;
  pricePerCrate: number;
  bottlesPerCrate: number;
  isAvailable: boolean;
}

interface OrderItem {
  flavourId: string;
  flavourName: string;
  quantity: number;
  pricePerCrate: number;
  totalBottles: number;
}

interface Order {
  _id: string;
  items: OrderItem[];
  totalCrates: number;
  totalBottles: number;
  totalAmount: number;
  preferredDeliveryDate: string;
  assignedDeliveryDate?: string;
  assignedDeliveryTime?: string;
  status: 'pending' | 'accepted' | 'rejected' | 'assigned' | 'in-transit' | 'delivered';
  paymentStatus: 'pending' | 'partial' | 'paid';
  paidAmount: number;
  pendingAmount: number;
  createdAt: string;
}

interface Payment {
  _id: string;
  orderId: string;
  amount: number;
  paymentDate: string;
  paymentMethod: string;
}

export default function ShopkeeperDashboard() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'orders' | 'place-order' | 'payments' | 'reports'>('orders');
  const [flavours, setFlavours] = useState<Flavour[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Place order form state
  const [orderItems, setOrderItems] = useState<{ flavourId: string; quantity: number }[]>([]);
  const [preferredDeliveryDate, setPreferredDeliveryDate] = useState('');
  const [salesReport, setSalesReport] = useState<any>(null);

  useEffect(() => {
    loadData();
  }, [activeTab]);

  // Load flavours when switching to place-order tab
  useEffect(() => {
    if (activeTab === 'place-order' && flavours.length === 0) {
      loadData();
    }
  }, [activeTab]);

  // Real-time updates
  useSocket('order:updated', (order: Order) => {
    setOrders(prev => prev.map(o => o._id === order._id ? order : o));
  });

  useSocket('payment:created', ({ order }: { order: Order }) => {
    setOrders(prev => prev.map(o => o._id === order._id ? order : o));
    if (activeTab === 'payments') {
      loadData();
    }
  });

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      if (activeTab === 'place-order' || activeTab === 'orders') {
        const [flavoursRes, ordersRes] = await Promise.all([
          flavoursAPI.getAll(),
          ordersAPI.getAll(),
        ]);
        if (flavoursRes.data) setFlavours(flavoursRes.data.flavours);
        if (ordersRes.data) setOrders(ordersRes.data.orders);
      } else if (activeTab === 'payments') {
        const paymentsRes = await paymentsAPI.getAll();
        if (paymentsRes.data) setPayments(paymentsRes.data.payments);
      } else if (activeTab === 'reports') {
        const reportRes = await reportsAPI.getSales();
        if (reportRes.data) setSalesReport(reportRes.data);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const handleAddItem = () => {
    setOrderItems([...orderItems, { flavourId: '', quantity: 1 }]);
  };

  const handleItemChange = (index: number, field: 'flavourId' | 'quantity', value: string | number) => {
    const updated = [...orderItems];
    if (field === 'quantity') {
      const numValue = typeof value === 'string' ? parseInt(value) || 1 : value;
      updated[index] = { ...updated[index], [field]: Math.max(1, numValue) };
    } else {
      updated[index] = { ...updated[index], [field]: value };
    }
    setOrderItems(updated);
  };

  const handleRemoveItem = (index: number) => {
    setOrderItems(orderItems.filter((_, i) => i !== index));
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (orderItems.length === 0) {
      setError('Please add at least one item');
      return;
    }
    if (!preferredDeliveryDate) {
      setError('Please select a preferred delivery date');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const result = await ordersAPI.create({
        items: orderItems.filter(item => item.flavourId && item.quantity > 0),
        preferredDeliveryDate,
      });
      if (result.data) {
        setOrderItems([]);
        setPreferredDeliveryDate('');
        setActiveTab('orders');
        loadData();
      } else {
        setError(result.error || 'Failed to place order');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to place order');
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return 'bg-yellow-100 text-yellow-800';
      case 'accepted': return 'bg-blue-100 text-blue-800';
      case 'rejected': return 'bg-red-100 text-red-800';
      case 'assigned': return 'bg-purple-100 text-purple-800';
      case 'in-transit': return 'bg-indigo-100 text-indigo-800';
      case 'delivered': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const totalAmount = orderItems.reduce((sum, item) => {
    if (!item.flavourId || !item.quantity) return sum;
    const flavour = flavours.find(f => f._id === item.flavourId);
    return sum + (flavour ? flavour.pricePerCrate * item.quantity : 0);
  }, 0);

  const totalCrates = orderItems.reduce((sum, item) => {
    if (!item.flavourId || !item.quantity) return sum;
    return sum + item.quantity;
  }, 0);

  const totalBottles = orderItems.reduce((sum, item) => {
    if (!item.flavourId || !item.quantity) return sum;
    const flavour = flavours.find(f => f._id === item.flavourId);
    return sum + (flavour ? flavour.bottlesPerCrate * item.quantity : 0);
  }, 0);

  // Calculate payment ledger totals
  const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);
  const totalPending = orders.reduce((sum, o) => sum + (o.pendingAmount || 0), 0);
  const totalDues = orders.reduce((sum, o) => sum + o.totalAmount, 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Shopkeeper Dashboard</h1>
        <p className="mt-2 text-gray-600">Welcome back, {user?.name}</p>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200 mb-6">
        <nav className="-mb-px flex space-x-8">
          {(['orders', 'place-order', 'payments', 'reports'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === tab
                  ? 'border-primary text-primary'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              {tab === 'place-order' ? 'Place Order' : tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </nav>
      </div>

      {error && (
        <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
          {error}
        </div>
      )}

      {/* Orders Tab */}
      {activeTab === 'orders' && (
        <div>
          <h2 className="text-2xl font-semibold mb-4">My Orders</h2>
          {loading ? (
            <div className="text-center py-8">Loading...</div>
          ) : orders.length === 0 ? (
            <div className="text-center py-8 text-gray-500">No orders yet</div>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => (
                <div key={order._id} className="bg-white rounded-lg shadow p-6">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h3 className="text-lg font-semibold">Order #{order._id.slice(-6)}</h3>
                      <p className="text-sm text-gray-500">
                        Placed: {format(new Date(order.createdAt), 'MMM dd, yyyy')}
                      </p>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getStatusColor(order.status)}`}>
                      {order.status}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                    <div>
                      <p className="text-sm text-gray-500">Total Crates</p>
                      <p className="text-lg font-semibold">{order.totalCrates}</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-500">Total Bottles</p>
                      <p className="text-lg font-semibold">{order.totalBottles}</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-500">Total Amount</p>
                      <p className="text-lg font-semibold">₹{order.totalAmount.toFixed(2)}</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-500">Payment Status</p>
                      <p className={`text-lg font-semibold ${
                        order.paymentStatus === 'paid' ? 'text-green-600' : 
                        order.paymentStatus === 'partial' ? 'text-yellow-600' : 'text-red-600'
                      }`}>
                        {order.paymentStatus}
                      </p>
                    </div>
                  </div>
                  <div className="mb-4">
                    <p className="text-sm font-medium mb-2">Items:</p>
                    <div className="space-y-1">
                      {order.items.map((item, idx) => (
                        <div key={idx} className="text-sm text-gray-600">
                          {item.flavourName} - {item.quantity} crates ({item.totalBottles} bottles) - ₹{item.pricePerCrate * item.quantity}
                        </div>
                      ))}
                    </div>
                  </div>
                  {order.assignedDeliveryDate && (
                    <div className="text-sm text-gray-600">
                      <strong>Delivery:</strong> {format(new Date(order.assignedDeliveryDate), 'MMM dd, yyyy')}
                      {order.assignedDeliveryTime && ` at ${order.assignedDeliveryTime}`}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Place Order Tab */}
      {activeTab === 'place-order' && (
        <div>
          <h2 className="text-2xl font-semibold mb-4">Place New Order</h2>
          {loading && flavours.length === 0 ? (
            <div className="text-center py-8">Loading flavours...</div>
          ) : flavours.length === 0 ? (
            <div className="bg-yellow-50 border border-yellow-200 text-yellow-700 px-4 py-3 rounded mb-4">
              No flavours available. Please contact the owner to add flavours.
            </div>
          ) : (
          <form onSubmit={handlePlaceOrder} className="bg-white rounded-lg shadow p-6">
            <div className="mb-6">
              <h3 className="text-lg font-semibold mb-4">Available Flavours & Prices</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                {flavours.map((flavour) => (
                  <div key={flavour._id} className="border rounded-lg p-4">
                    <h4 className="font-semibold">{flavour.name}</h4>
                    <p className="text-sm text-gray-600">₹{flavour.pricePerCrate} per crate</p>
                    <p className="text-sm text-gray-600">{flavour.bottlesPerCrate} bottles per crate</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="mb-6">
              <h3 className="text-lg font-semibold mb-4">Order Items</h3>
              {orderItems.map((item, index) => (
                <div key={index} className="flex gap-4 mb-4 items-end">
                  <div className="flex-1">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Flavour</label>
                    <select
                      value={item.flavourId}
                      onChange={(e) => handleItemChange(index, 'flavourId', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary focus:border-primary"
                      required
                    >
                      <option value="">Select flavour</option>
                      {flavours.map((f) => (
                        <option key={f._id} value={f._id}>
                          {f.name} (₹{f.pricePerCrate}/crate)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="w-32">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Quantity</label>
                    <input
                      type="number"
                      min="1"
                      value={item.quantity || ''}
                      onChange={(e) => handleItemChange(index, 'quantity', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary focus:border-primary"
                      required
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveItem(index)}
                    className="px-4 py-2 bg-red-500 text-white rounded-md hover:bg-red-600"
                  >
                    Remove
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={handleAddItem}
                className="px-4 py-2 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300"
              >
                + Add Item
              </button>
            </div>

            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Preferred Delivery Date
              </label>
              <input
                type="date"
                value={preferredDeliveryDate}
                onChange={(e) => setPreferredDeliveryDate(e.target.value)}
                min={format(new Date(), 'yyyy-MM-dd')}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary focus:border-primary"
                required
              />
            </div>

            <div className="mb-6 p-4 bg-gray-50 rounded-lg">
              <div className="flex justify-between mb-2">
                <span className="font-semibold">Total Crates:</span>
                <span className="font-semibold">{totalCrates}</span>
              </div>
              <div className="flex justify-between mb-2">
                <span className="font-semibold">Total Bottles:</span>
                <span className="font-semibold">{totalBottles}</span>
              </div>
              <div className="flex justify-between text-lg">
                <span className="font-bold">Total Amount:</span>
                <span className="font-bold text-green-600">₹{totalAmount.toFixed(2)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || orderItems.length === 0 || totalAmount === 0}
              className="w-full px-4 py-2 bg-primary text-white rounded-md hover:bg-primary-dark disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Placing Order...' : 'Place Order'}
            </button>
          </form>
          )}
        </div>
      )}

      {/* Payments Tab */}
      {activeTab === 'payments' && (
        <div>
          <h2 className="text-2xl font-semibold mb-4">Payment Ledger</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="bg-white rounded-lg shadow p-6">
              <p className="text-sm text-gray-500 mb-1">Total Dues</p>
              <p className="text-2xl font-bold">₹{totalDues.toFixed(2)}</p>
            </div>
            <div className="bg-white rounded-lg shadow p-6">
              <p className="text-sm text-gray-500 mb-1">Total Paid</p>
              <p className="text-2xl font-bold text-green-600">₹{totalPaid.toFixed(2)}</p>
            </div>
            <div className="bg-white rounded-lg shadow p-6">
              <p className="text-sm text-gray-500 mb-1">Pending Amount</p>
              <p className="text-2xl font-bold text-red-600">₹{totalPending.toFixed(2)}</p>
            </div>
          </div>
          {loading ? (
            <div className="text-center py-8">Loading...</div>
          ) : payments.length === 0 ? (
            <div className="text-center py-8 text-gray-500">No payments yet</div>
          ) : (
            <div className="bg-white rounded-lg shadow overflow-hidden">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Order ID</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Amount</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Method</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {payments.map((payment) => (
                    <tr key={payment._id}>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {format(new Date(payment.paymentDate), 'MMM dd, yyyy')}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        #{payment.orderId.slice(-6)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-green-600">
                        ₹{payment.amount.toFixed(2)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {payment.paymentMethod}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Reports Tab */}
      {activeTab === 'reports' && (
        <div>
          <h2 className="text-2xl font-semibold mb-4">Sales Summary</h2>
          {loading ? (
            <div className="text-center py-8">Loading...</div>
          ) : salesReport ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="bg-white rounded-lg shadow p-6">
                <p className="text-sm text-gray-500 mb-1">Total Crates Delivered</p>
                <p className="text-2xl font-bold">{salesReport.totalCrates || 0}</p>
              </div>
              <div className="bg-white rounded-lg shadow p-6">
                <p className="text-sm text-gray-500 mb-1">Total Bottles</p>
                <p className="text-2xl font-bold">{salesReport.totalBottles || 0}</p>
              </div>
              <div className="bg-white rounded-lg shadow p-6">
                <p className="text-sm text-gray-500 mb-1">Total Income</p>
                <p className="text-2xl font-bold">₹{(salesReport.totalIncome || 0).toFixed(2)}</p>
              </div>
              <div className="bg-white rounded-lg shadow p-6">
                <p className="text-sm text-gray-500 mb-1">Total Paid</p>
                <p className="text-2xl font-bold text-green-600">₹{(salesReport.totalPaid || 0).toFixed(2)}</p>
              </div>
              <div className="bg-white rounded-lg shadow p-6">
                <p className="text-sm text-gray-500 mb-1">Outstanding</p>
                <p className="text-2xl font-bold text-red-600">₹{(salesReport.outstandingPayments || 0).toFixed(2)}</p>
              </div>
              <div className="bg-white rounded-lg shadow p-6">
                <p className="text-sm text-gray-500 mb-1">Orders Delivered</p>
                <p className="text-2xl font-bold">{salesReport.orderCount || 0}</p>
              </div>
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500">No sales data available</div>
          )}
        </div>
      )}
    </div>
  );
}
