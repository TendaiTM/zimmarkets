import { stringify } from "querystring";

// app/services/api.ts
const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'https://zimmarkets.vercel.app/api/v1';

// Types
export interface User {
  id: string;
  email: string;
  username: string;
  first_name?: string;
  last_name?: string;
  phone_number?: string;
  user_type: 'individual' | 'business' | 'admin';
  verified_status: 'pending' | 'verified' | 'rejected';
  avatar_url?: string;
  bio?: string;
  city?: string;
  suburb?: string;
  website_url?: string;
  nationalId?: string,
  business_name?: string,
  created_at: string;
  updated_at: string;
  last_login?: string;
}

export interface Session {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  expires_in?: number;
}

export interface AuthResponse {
  user: User;
  session: Session;
  token?: string;
  message?: string;
}

export interface SignupData {
  email: string;
  password: string;
  username: string;
  phone_number: string;
  user_type?: string;
  first_name?: string;
  last_name?: string;
  nationalId?: string;
  business_name?: string;
  bio?: string;
}

export interface LoginData {
  email: string;
  password: string;
}

export interface ApiError {
  message: string;
  statusCode: number;
  error?: string;
}

// Chat Types
export interface ChatUser {
  id: string;
  name: string;
  avatar: string;
  online: boolean;
}

export interface ChatMessage {
  id: string;
  content: string;
  sender: {
    id: string;
    username: string;
    full_name: string;
    avatar_url: string;
  };
  created_at: string;
  read_by: string[];
}

export interface Conversation {
  id: string;
  other_user: ChatUser;
  last_message: {
    content: string;
    created_at: string;
    sender: ChatUser;
  } | null;
  unread_count: number;
  updated_at: string;
}

export interface MessagesList {
  messages: ChatMessage[];
  has_more: boolean;
}

export interface StartConversationRequest {
  receiver_id: string;
  message?: string;
}

export interface SendMessageRequest {
  conversation_id: string;
  content: string;
}

export interface MarkAsReadRequest {
  conversation_id: string;
}

export interface ConversationCreatedResponse {
  id: string;
  message: ChatMessage;
  participants: string[];
  created_at: string;
  updated_at: string;
}

export interface WebSocketTokenResponse {
  token: string;
  expires_in: number;
  socket_url: string;
}

// API Service Class
class ApiService {
  private async request<T>(
    endpoint: string,
    options: RequestInit = {},
    requiresAuth = false
  ): Promise<T> {
    const headers = new Headers(options.headers);
    
    if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
      headers.set('Content-Type', 'application/json');
    }

    if (requiresAuth) {
      const session = this.getSession();
      if (session?.access_token) {
        headers.set('Authorization', `Bearer ${session.access_token}`);
      } else {
        throw new Error('No access token available');
      }
    }

    const url = `${API_BASE_URL}${endpoint}`;
    
    try {
      const response = await fetch(url, {
        ...options,
        headers,
      });

      let data;
      const contentType = response.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        data = await response.json();
      } else {
        const text = await response.text();
        data = { message: text };
      }

      if (!response.ok) {
        const error: ApiError = {
          message: data.message || 'An error occurred',
          statusCode: response.status,
          error: data.error,
        };
        throw error;
      }

      return data;
    } catch (error: any) {
      console.error(`API request failed [${endpoint}]:`, error);
      
      // Handle specific error cases
      if (error.statusCode === 401) {
        try {
          const refreshed = await this.refreshToken();
          if (refreshed) {
            return this.request<T>(endpoint, options, requiresAuth);
          }
        } catch (refreshError) {
          this.clearAuth();
          window.location.href = '/signin';
        }
      }
      
      throw error;
    }
  }

  // Auth methods
  async signup(data: SignupData): Promise<AuthResponse> {
    return this.request<AuthResponse>('/auth/signup', {
      method: 'POST',
      body: JSON.stringify({
        email: data.email,
        password: data.password,
        username: data.username,
        phone_number: data.phone_number,
        user_type: data.user_type || 'individual',
        first_name: data.first_name,
        last_name: data.last_name,
        nationalId: data.nationalId,
        business_name: data.business_name,
        bio: data.bio,
      }),
    });
  }

  async signin(credentials: LoginData): Promise<AuthResponse> {
    return this.request<AuthResponse>('/auth/signin', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
  }

  async signout(): Promise<{ success: boolean; message: string }> {
    try {
      return await this.request<{ success: boolean; message: string }>('/auth/signout', {
        method: 'POST',
      }, true);
    } finally {
      this.clearAuth();
    }
  }

  async getProfile(): Promise<User> {
    return this.request<User>('/auth/profile', {
      method: 'GET',
    }, true);
  }

  async refreshToken(): Promise<boolean> {
    const session = this.getSession();
    if (!session?.refresh_token) {
      return false;
    }

    try {
      const response = await this.request<AuthResponse>('/auth/refresh', {
        method: 'POST',
        body: JSON.stringify({ refresh_token: session.refresh_token }),
      });

      this.setSession(response.session);
      this.setUser(response.user);
      return true;
    } catch {
      return false;
    }
  }

  async updateProfile(data: Partial<User>): Promise<User> {
    return this.request<User>('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(data),
    }, true);
  }

  // Utility methods for local storage
  private getSession(): Session | null {
    if (typeof window === 'undefined') return null;
    const session = localStorage.getItem('session');
    return session ? JSON.parse(session) : null;
  }

  private setSession(session: Session): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem('session', JSON.stringify(session));
  }

  private setUser(user: User): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem('user', JSON.stringify(user));
  }

  private clearAuth(): void {
    if (typeof window === 'undefined') return;
    localStorage.removeItem('session');
    localStorage.removeItem('user');
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('custom_token');
  }

  // Check if token is expired
  isTokenExpired(): boolean {
    const session = this.getSession();
    if (!session) return true;
    
    const now = Math.floor(Date.now() / 1000);
    const buffer = 300; // 5 minutes buffer
    return now >= session.expires_at - buffer;
  }

  // Listings methods
  async getListings(params?: {
    search?: string;
    page?: number;
    limit?: number;
    category?: string;
    city?: string;
    suburb?: string;
    minPrice?: number;
    maxPrice?: number;
    condition?: string;
    listing_type?: string;
  }) {
    const cleanParams: Record<string, string> = {};
    
    if (params?.search) cleanParams['search'] = params.search;
    if (params?.page) cleanParams['page'] = params.page.toString();
    if (params?.limit) cleanParams['limit'] = params.limit.toString();
    if (params?.category) cleanParams['category'] = params.category;
    if (params?.city) cleanParams['city'] = params.city;
    if (params?.suburb) cleanParams['suburb'] = params.suburb;
    if (params?.minPrice !== undefined) cleanParams['minPrice'] = params.minPrice.toString();
    if (params?.maxPrice !== undefined) cleanParams['maxPrice'] = params.maxPrice.toString();
    if (params?.condition) cleanParams['condition'] = params.condition;
    if (params?.listing_type) cleanParams['listing_type'] = params.listing_type;
    
    const queryParams = new URLSearchParams(cleanParams);
    const queryString = queryParams.toString();
    const endpoint = `/listings${queryString ? `?${queryString}` : ''}`;
    
    return this.request<{ data: any[]; total: number }>(endpoint, {
      method: 'GET',
    });
  }

  async getListing(id: string) {
    return this.request<any>(`/listings/${id}`, {
      method: 'GET',
    });
  }

  async updateListing(id: string, data: any) {
    return this.request<any>(`/listings/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }, true
    )
  }

  async deleteListing(id: string) {
    return this.request<any>(`/listings/${id}`, {
      method: 'DELETE',
    })
  }

  async getMyListings(): Promise<any[]> {
  // Get userId from localStorage
  let userId: string | null = null;
  
  if (typeof window !== 'undefined') {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      try {
        const user = JSON.parse(userStr);
        userId = user.id;
      } catch (error) {
        console.error('Failed to parse user from localStorage:', error);
      }
    }
  }
  
  if (!userId) {
    throw new Error('User ID not found. Please log in again.');
  }
  
  return this.request<any[]>(`/listings/user/${userId}`, {
    method: 'GET',
  }, true);
}

  async createListing(formData: FormData): Promise<any> {
    return this.request<any>('/listings', {
      method: 'POST',
      body: formData,
    }, true);
  }

  async createListingWithImages(listingData: any, imageFiles: File[]): Promise<any> {
    const formData = new FormData();
    
    // Add all text fields
    Object.keys(listingData).forEach(key => {
      if (key !== 'images') {
        formData.append(key, listingData[key]);
      }
    });
    
    // Add image files
    imageFiles.forEach((file, index) => {
      formData.append('images', file); // Must match backend's field name
    });
    
    return this.createListing(formData);
  }

  // Auctions methods
  async getAuctions(params?: {
    page?: number;
    limit?: number;
    status?: string;
    category?: string;
    search?: string;
    minPrice?: number;
    maxPrice?: number;
    endingSoon?: boolean;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) {
    const queryParams = new URLSearchParams();
    Object.entries(params || {}).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        queryParams.append(key, value.toString());
      }
    });
    
    const queryString = queryParams.toString();
    const endpoint = `/auctions${queryString ? `?${queryString}` : ''}`;
    
    return this.request<any>(endpoint, {
      method: 'GET',
    });
  }

  async placeBid(auctionId: string, bid_amount: number, currency: string = 'USD') {
    return this.request<any>(`/auctions/${auctionId}/bids`, {
      method: 'POST',
      body: JSON.stringify({ bid_amount, currency }),
    }, true);
  }
  /*---------Chats-------*/
  async startConversation(data: StartConversationRequest): Promise<ConversationCreatedResponse> {
    return this.request<ConversationCreatedResponse>('/chat/conversations/start', {
      method: 'POST',
      body: JSON.stringify(data),
    }, true);
  }

  async sendMessage(data: SendMessageRequest): Promise<ChatMessage> {
    return this.request<ChatMessage>('/chat/messages', {
      method: 'POST',
      body: JSON.stringify(data),
    }, true);
  }

  async markConversationAsRead(conversationId: string): Promise<{ success: boolean; message: string; read_at: string }> {
    return this.request<{ success: boolean; message: string; read_at: string }>(
      `/chat/conversations/${conversationId}/read`,
      {
        method: 'POST',
      },
      true
    );
  }

  async getConversations(): Promise<Conversation[]> {
    return this.request<Conversation[]>('/chat/conversations', {
      method: 'GET',
    }, true);
  }

  async getConversationMessages(
    conversationId: string,
    options?: {
      limit?: number;
      before?: string;
    }
  ): Promise<MessagesList> {
    const params = new URLSearchParams();
    if (options?.limit) params.append('limit', options.limit.toString());
    if (options?.before) params.append('before', options.before);
    
    const queryString = params.toString();
    const endpoint = `/chat/conversations/${conversationId}/messages${queryString ? `?${queryString}` : ''}`;
    
    return this.request<MessagesList>(endpoint, {
      method: 'GET',
    }, true);
  }

  async getWebSocketToken(): Promise<WebSocketTokenResponse> {
    return this.request<WebSocketTokenResponse>('/chat/auth/websocket-token', {
      method: 'POST',
    }, true);
  }

  async getConversation(conversationId: string): Promise<Conversation> {
    return this.request<Conversation>(`/chat/conversations/${conversationId}`, {
      method: 'GET',
    }, true);
  }

  async searchUsers(query: string): Promise<User[]> {
    return this.request<User[]>(`/users/search?q=${encodeURIComponent(query)}`, {
      method: 'GET',
    }, true);
  }


  /*---------Orders-------*/

  // Payment methods
  async processMobileMoney(orderId: string, paymentData: any) {
    return this.request<any>('/payments/mobile-money', {
      method: 'POST',
      body: JSON.stringify({ orderId, ...paymentData }),
    }, true);
  }

  // Categories methods
  async getCategories() {
    return this.request<any[]>('/categories', {
      method: 'GET',
    });
  }

  // Reviews methods
  async createReview(data: any) {
    return this.request<any>('/reviews', {
      method: 'POST',
      body: JSON.stringify(data),
    }, true);
  }

  async getUserReviews(userId: string) {
    return this.request<any[]>(`/reviews/user/${userId}`, {
      method: 'GET',
    });
  }

  // Orders methods
  async createOrder(data: any) {
    return this.request<any>('/orders', {
      method: 'POST',
      body: JSON.stringify(data),
    }, true);
  }

  async getMyOrders() {
    return this.request<any[]>('/orders/my-orders', {
      method: 'GET',
    }, true);
  }
}

export const api = new ApiService();