const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

export interface ApiResponse<T> {
  data?: T;
  error?: string;
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  try {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    
    const response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
        ...options.headers,
      },
    });

    const data = await response.json();

    if (!response.ok) {
      return { error: data.error || 'An error occurred' };
    }

    return { data };
  } catch (error: any) {
    return { error: error.message || 'Network error' };
  }
}

// Auth API
export const authAPI = {
  login: async (email: string, password: string) => {
    return request<{ token: string; user: any }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },
  register: async (userData: any) => {
    return request<{ token: string; user: any }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData),
    });
  },
  getMe: async () => {
    return request<{ user: any }>('/api/auth/me');
  },
};

// Flavours API
export const flavoursAPI = {
  getAll: async () => {
    return request<{ flavours: any[] }>('/api/flavours');
  },
  getById: async (id: string) => {
    return request<{ flavour: any }>(`/api/flavours/${id}`);
  },
  create: async (flavourData: any) => {
    return request<{ flavour: any }>('/api/flavours', {
      method: 'POST',
      body: JSON.stringify(flavourData),
    });
  },
  update: async (id: string, flavourData: any) => {
    return request<{ flavour: any }>(`/api/flavours/${id}`, {
      method: 'PUT',
      body: JSON.stringify(flavourData),
    });
  },
};

// Orders API
export const ordersAPI = {
  getAll: async () => {
    return request<{ orders: any[] }>('/api/orders');
  },
  getById: async (id: string) => {
    return request<{ order: any }>(`/api/orders/${id}`);
  },
  create: async (orderData: any) => {
    return request<{ order: any }>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(orderData),
    });
  },
  updateStatus: async (id: string, statusData: any) => {
    return request<{ order: any }>(`/api/orders/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify(statusData),
    });
  },
};

// Payments API
export const paymentsAPI = {
  getAll: async () => {
    return request<{ payments: any[] }>('/api/payments');
  },
  create: async (paymentData: any) => {
    return request<{ payment: any; order: any }>('/api/payments', {
      method: 'POST',
      body: JSON.stringify(paymentData),
    });
  },
};

// Reports API
export const reportsAPI = {
  getSales: async (startDate?: string, endDate?: string) => {
    const params = new URLSearchParams();
    if (startDate) params.append('startDate', startDate);
    if (endDate) params.append('endDate', endDate);
    return request<{
      totalCrates: number;
      totalBottles: number;
      totalIncome: number;
      totalPaid: number;
      outstandingPayments: number;
      orderCount: number;
    }>(`/api/reports/sales?${params.toString()}`);
  },
  getDaily: async (date: string) => {
    return request<{
      date: string;
      totalCrates: number;
      totalBottles: number;
      totalIncome: number;
      totalPaid: number;
      outstandingPayments: number;
      orderCount: number;
      orders: any[];
    }>(`/api/reports/daily?date=${date}`);
  },
};
