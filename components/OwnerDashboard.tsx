'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { ordersAPI, paymentsAPI, reportsAPI, flavoursAPI } from '@/lib/api';
import { format } from 'date-fns';
import { useSocket } from '@/hooks/useSocket';

interface OrderItem {
  flavourId: string;
  flavourName: string;
  quantity: number;
  pricePerCrate: number;
  totalBottles: number;
}

interface Order {
  _id: string;
  shopkeeperId: string | { name: string; shopName?: string };
  shopkeeperName: string;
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
  notes?: string;
  createdAt: string;
}

interface Payment {
  _id: string;
  orderId: string;
  shopkeeperId: string | { name: string };
  shopkeeperName: string;
  amount: number;
  paymentDate: string;
  paymentMethod: string;
}

export default function OwnerDashboard() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'orders' | 'payments' | 'reports'>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [showOrderModal, setShowOrderModal] = useState(false);
  const [salesReport, setSalesReport] = useState<any>(null);
  const [dateRange, setDateRange] = useState({ startDate: '', endDate: '' });
  const [dailyDate, setDailyDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [dailyReport, setDailyReport] = useState<any>(null);

  // Order management form
  const [orderStatus, setOrderStatus] = useState('');
  const [assignedDeliveryDate, setAssignedDeliveryDate] = useState('');
  const [assignedDeliveryTime, setAssignedDeliveryTime] = useState('');
  const [orderNotes, setOrderNotes] = useState('');

  useEffect(() => {
    loadData();
  }, [activeTab]);

  // Real-time updates
  useSocket('order:created', (order: Order) => {
    setOrders(prev => [order, ...prev]);
  });

  useSocket('order:updated', (order: Order) => {
    setOrders(prev => prev.map(o => o._id === order._id ? order : o));
  });

  useSocket('payment:created', ({ payment, order }: { payment: Payment; order: Order }) => {
    setPayments(prev => [payment, ...prev]);
    setOrders(prev => prev.map(o => o._id === order._id ? order : o));
  });

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      if (activeTab === 'orders') {
        const ordersRes = await ordersAPI.getAll();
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

  const handleOrderAction = (order: Order, action: 'accept' | 'reject') => {
    setSelectedOrder(order);
    setOrderStatus(action === 'accept' ? 'accepted' : 'rejected');
    setAssignedDeliveryDate('');
    setAssignedDeliveryTime('');
    setOrderNotes('');
    setShowOrderModal(true);
  };

  const handleUpdateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;

    setLoading(true);
    setError('');
    try {
      const updateData: any = { status: orderStatus };
      if (assignedDeliveryDate) updateData.assignedDeliveryDate = assignedDeliveryDate;
      if (assignedDeliveryTime) updateData.assignedDeliveryTime = assignedDeliveryTime;
      if (orderNotes) updateData.notes = orderNotes;

      const result = await ordersAPI.updateStatus(selectedOrder._id, updateData);
      if (result.data) {
        setShowOrderModal(false);
        setSelectedOrder(null);
        loadData();
      } else {
        setError(result.error || 'Failed to update order');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to update order');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (orderId: string, status: string) => {
    setLoading(true);
    try {
      const result = await ordersAPI.updateStatus(orderId, { status });
      if (result.data) {
        loadData();
      } else {
        setError(result.error || 'Failed to update status');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to update status');
    } finally {
      setLoading(false);
    }
  };

  const handleDateRangeReport = async () => {
    if (!dateRange.startDate || !dateRange.endDate) {
      setError('Please select both start and end dates');
      return;
    }
    setLoading(true);
    try {
      const result = await reportsAPI.getSales(dateRange.startDate, dateRange.endDate);
      if (result.data) setSalesReport(result.data);
    } catch (err: any) {
      setError(err.message || 'Failed to load report');
    } finally {
      setLoading(false);
    }
  };

  const handleDailyReport = async () => {
    setLoading(true);
    try {
      const result = await reportsAPI.getDaily(dailyDate);
      if (result.data) setDailyReport(result.data);
    } catch (err: any) {
      setError(err.message || 'Failed to load daily report');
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

  const getShopkeeperName = (order: Order) => {
    if (typeof order.shopkeeperId === 'object' && order.shopkeeperId.name) {
      return order.shopkeeperId.name;
    }
    return order.shopkeeperName;
  };

  // Calculate payment ledger totals
  const totalIncome = orders.reduce((sum, o) => sum + o.totalAmount, 0);
  const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);
  const totalPending = orders.reduce((sum, o) => sum + (o.pendingAmount || 0), 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Owner Dashboard</h1>
        <p className="mt-2 text-gray-600">Manage orders, payments, and sales</p>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200 mb-6">
        <nav className="-mb-px flex space-x-8">
          {(['orders', 'payments', 'reports'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === tab
                  ? 'border-primary text-primary'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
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
          <h2 className="text-2xl font-semibold mb-4">All Orders</h2>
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
                        Shopkeeper: {getShopkeeperName(order)}
                      </p>
                      <p className="text-sm text-gray-500">
                        Placed: {format(new Date(order.createdAt), 'MMM dd, yyyy HH:mm')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getStatusColor(order.status)}`}>
                        {order.status}
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                    <div>
                      <p className="text-sm text-gray-500">Total Crates</p>
                      <p className="text-lg font-semibold">{order.totalCrates}</p>
                      <p className="text-xs text-gray-400">({order.totalBottles} bottles)</p>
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
                      {order.pendingAmount > 0 && (
                        <p className="text-xs text-red-600">Pending: ₹{order.pendingAmount.toFixed(2)}</p>
                      )}
                    </div>
                    <div>
                      <p className="text-sm text-gray-500">Preferred Delivery</p>
                      <p className="text-sm font-semibold">
                        {format(new Date(order.preferredDeliveryDate), 'MMM dd, yyyy')}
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
                    <div className="mb-4 text-sm text-gray-600">
                      <strong>Assigned Delivery:</strong> {format(new Date(order.assignedDeliveryDate), 'MMM dd, yyyy')}
                      {order.assignedDeliveryTime && ` at ${order.assignedDeliveryTime}`}
                    </div>
                  )}
                  {order.notes && (
                    <div className="mb-4 text-sm text-gray-600">
                      <strong>Notes:</strong> {order.notes}
                    </div>
                  )}
                  <div className="flex gap-2 flex-wrap">
                    {order.status === 'pending' && (
                      <>
                        <button
                          onClick={() => handleOrderAction(order, 'accept')}
                          className="px-4 py-2 bg-green-500 text-white rounded-md hover:bg-green-600 text-sm"
                        >
                          Accept
                        </button>
                        <button
                          onClick={() => handleOrderAction(order, 'reject')}
                          className="px-4 py-2 bg-red-500 text-white rounded-md hover:bg-red-600 text-sm"
                        >
                          Reject
                        </button>
                      </>
                    )}
                    {order.status === 'accepted' && (
                      <button
                        onClick={() => {
                          setSelectedOrder(order);
                          setOrderStatus('assigned');
                          setAssignedDeliveryDate(order.assignedDeliveryDate ? format(new Date(order.assignedDeliveryDate), 'yyyy-MM-dd') : '');
                          setAssignedDeliveryTime(order.assignedDeliveryTime || '');
                          setOrderNotes(order.notes || '');
                          setShowOrderModal(true);
                        }}
                        className="px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600 text-sm"
                      >
                        Assign Delivery
                      </button>
                    )}
                    {order.status === 'assigned' && (
                      <button
                        onClick={() => handleUpdateStatus(order._id, 'in-transit')}
                        className="px-4 py-2 bg-indigo-500 text-white rounded-md hover:bg-indigo-600 text-sm"
                      >
                        Mark In Transit
                      </button>
                    )}
                    {order.status === 'in-transit' && (
                      <button
                        onClick={() => handleUpdateStatus(order._id, 'delivered')}
                        className="px-4 py-2 bg-green-500 text-white rounded-md hover:bg-green-600 text-sm"
                      >
                        Mark Delivered
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Payments Tab */}
      {activeTab === 'payments' && (
        <div>
          <h2 className="text-2xl font-semibold mb-4">Payment Ledger</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="bg-white rounded-lg shadow p-6">
              <p className="text-sm text-gray-500 mb-1">Total Income</p>
              <p className="text-2xl font-bold">₹{totalIncome.toFixed(2)}</p>
            </div>
            <div className="bg-white rounded-lg shadow p-6">
              <p className="text-sm text-gray-500 mb-1">Total Paid</p>
              <p className="text-2xl font-bold text-green-600">₹{totalPaid.toFixed(2)}</p>
            </div>
            <div className="bg-white rounded-lg shadow p-6">
              <p className="text-sm text-gray-500 mb-1">Outstanding</p>
              <p className="text-2xl font-bold text-red-600">₹{totalPending.toFixed(2)}</p>
            </div>
          </div>
          {loading ? (
            <div className="text-center py-8">Loading...</div>
          ) : (
            <div className="space-y-4">
              {/* Orders with payment status */}
              <div>
                <h3 className="text-lg font-semibold mb-4">Orders Payment Status</h3>
                <div className="bg-white rounded-lg shadow overflow-hidden">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Order ID</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Shopkeeper</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Total Amount</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Paid</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Pending</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {orders.map((order) => (
                        <tr key={order._id}>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            #{order._id.slice(-6)}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {getShopkeeperName(order)}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold">
                            ₹{order.totalAmount.toFixed(2)}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-green-600">
                            ₹{(order.paidAmount || 0).toFixed(2)}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-red-600">
                            ₹{(order.pendingAmount || 0).toFixed(2)}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className={`px-2 py-1 rounded-full text-xs font-semibold ${
                              order.paymentStatus === 'paid' ? 'bg-green-100 text-green-800' :
                              order.paymentStatus === 'partial' ? 'bg-yellow-100 text-yellow-800' :
                              'bg-red-100 text-red-800'
                            }`}>
                              {order.paymentStatus}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Payment History */}
              <div>
                <h3 className="text-lg font-semibold mb-4">Payment History</h3>
                {payments.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">No payments recorded</div>
                ) : (
                  <div className="bg-white rounded-lg shadow overflow-hidden">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Shopkeeper</th>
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
                              {typeof payment.shopkeeperId === 'object' ? payment.shopkeeperId.name : payment.shopkeeperName}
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
            </div>
          )}
        </div>
      )}

      {/* Reports Tab */}
      {activeTab === 'reports' && (
        <div>
          <h2 className="text-2xl font-semibold mb-4">Sales Reports</h2>
          
          {/* Overall Summary */}
          <div className="mb-6">
            <h3 className="text-lg font-semibold mb-4">Overall Summary</h3>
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
                  <p className="text-sm text-gray-500 mb-1">Outstanding Payments</p>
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

          {/* Date Range Report */}
          <div className="mb-6 bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-semibold mb-4">Date Range Report</h3>
            <div className="flex gap-4 mb-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Start Date</label>
                <input
                  type="date"
                  value={dateRange.startDate}
                  onChange={(e) => setDateRange({ ...dateRange, startDate: e.target.value })}
                  className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">End Date</label>
                <input
                  type="date"
                  value={dateRange.endDate}
                  onChange={(e) => setDateRange({ ...dateRange, endDate: e.target.value })}
                  className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary focus:border-primary"
                />
              </div>
              <div className="flex items-end">
                <button
                  onClick={handleDateRangeReport}
                  className="px-4 py-2 bg-primary text-white rounded-md hover:bg-primary-dark"
                >
                  Generate Report
                </button>
              </div>
            </div>
          </div>

          {/* Daily Report */}
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-semibold mb-4">Daily Report</h3>
            <div className="flex gap-4 mb-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
                <input
                  type="date"
                  value={dailyDate}
                  onChange={(e) => setDailyDate(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary focus:border-primary"
                />
              </div>
              <div className="flex items-end">
                <button
                  onClick={handleDailyReport}
                  className="px-4 py-2 bg-primary text-white rounded-md hover:bg-primary-dark"
                >
                  Generate Daily Report
                </button>
              </div>
            </div>
            {dailyReport && (
              <div className="mt-4">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
                  <div className="bg-gray-50 rounded-lg p-4">
                    <p className="text-sm text-gray-500 mb-1">Crates Delivered</p>
                    <p className="text-xl font-bold">{dailyReport.totalCrates || 0}</p>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-4">
                    <p className="text-sm text-gray-500 mb-1">Total Income</p>
                    <p className="text-xl font-bold">₹{(dailyReport.totalIncome || 0).toFixed(2)}</p>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-4">
                    <p className="text-sm text-gray-500 mb-1">Orders</p>
                    <p className="text-xl font-bold">{dailyReport.orderCount || 0}</p>
                  </div>
                </div>
                {dailyReport.orders && dailyReport.orders.length > 0 && (
                  <div>
                    <h4 className="font-semibold mb-2">Orders for {format(new Date(dailyDate), 'MMM dd, yyyy')}</h4>
                    <div className="space-y-2">
                      {dailyReport.orders.map((order: Order) => (
                        <div key={order._id} className="border rounded p-3 text-sm">
                          <strong>#{order._id.slice(-6)}</strong> - {getShopkeeperName(order)} - 
                          {order.totalCrates} crates - ₹{order.totalAmount.toFixed(2)}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Order Modal */}
      {showOrderModal && selectedOrder && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl p-6 max-w-md w-full mx-4">
            <h3 className="text-xl font-semibold mb-4">Update Order</h3>
            <form onSubmit={handleUpdateOrder}>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                <select
                  value={orderStatus}
                  onChange={(e) => setOrderStatus(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary focus:border-primary"
                  required
                >
                  <option value="accepted">Accepted</option>
                  <option value="rejected">Rejected</option>
                  <option value="assigned">Assigned</option>
                  <option value="in-transit">In Transit</option>
                  <option value="delivered">Delivered</option>
                </select>
              </div>
              {orderStatus === 'assigned' && (
                <>
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Delivery Date</label>
                    <input
                      type="date"
                      value={assignedDeliveryDate}
                      onChange={(e) => setAssignedDeliveryDate(e.target.value)}
                      min={format(new Date(), 'yyyy-MM-dd')}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary focus:border-primary"
                    />
                  </div>
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Delivery Time</label>
                    <input
                      type="time"
                      value={assignedDeliveryTime}
                      onChange={(e) => setAssignedDeliveryTime(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary focus:border-primary"
                    />
                  </div>
                </>
              )}
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">Notes (Optional)</label>
                <textarea
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary focus:border-primary"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 px-4 py-2 bg-primary text-white rounded-md hover:bg-primary-dark disabled:opacity-50"
                >
                  {loading ? 'Updating...' : 'Update Order'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowOrderModal(false);
                    setSelectedOrder(null);
                  }}
                  className="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
