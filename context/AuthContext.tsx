// app/context/AuthContext.tsx
"use client";

import { createContext, useState, useContext, useEffect, ReactNode, useCallback } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { api, User, Session, AuthResponse } from '@/app/services/api';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (data: SignupData) => Promise<void>;
  logout: () => Promise<void>;
  refreshToken: () => Promise<boolean>;
  //updateUser: (userData: Partial<User>) => Promise<void>;
  //updateProfile: (data: Partial<User>) => Promise<void>;
  loadUserProfile: () => Promise<void>;
}

interface SignupData {
  email: string;
  password: string;
  username: string;
  phone_number: string;
  user_type?: string;
  firstName?: string;
  lastName?: string;
  nationalId?: string;
  business_name?: string;
  bio?: string;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  // Load auth data on initial render
  useEffect(() => {
    const loadAuthData = async () => {
      if (typeof window === 'undefined') {
        setIsLoading(false);
        return;
      }

      try {
        const storedSession = localStorage.getItem('session');
        const storedUser = localStorage.getItem('user');
        const accessToken = localStorage.getItem('access_token');

        console.log('Stored Session:', storedSession);
        console.log('Stored User:', storedUser);
        console.log('Access Token:', accessToken);
        
        if (storedSession && storedUser) {
          const parsedSession: Session = JSON.parse(storedSession);
          const parsedUser: User = JSON.parse(storedUser);
          
          // Check if token is expired
          if (api.isTokenExpired()) {
            // Try to refresh
            const refreshed = await refreshToken();
            if (!refreshed) {
              clearStoredAuth();
            } else {
              setSession(parsedSession);
              setUser(parsedUser);
            }
          } else {
            setSession(parsedSession);
            setUser(parsedUser);
          }
        }
      } catch (error) {
        console.error('Failed to load auth data:', error);
        clearStoredAuth();
      } finally {
        setIsLoading(false);
      }
    };

    loadAuthData();
  }, []);

  // Auto-refresh token before expiration
  useEffect(() => {
    let refreshTimer: NodeJS.Timeout;

    const scheduleTokenRefresh = () => {
      if (session?.expires_at) {
        const expiresAt = session.expires_at * 1000;
        const now = Date.now();
        const timeUntilExpiry = expiresAt - now;
        const refreshTime = timeUntilExpiry - 5 * 60 * 1000; // 5 minutes before expiry

        if (refreshTime > 0) {
          refreshTimer = setTimeout(async () => {
            try {
              await refreshToken();
              scheduleTokenRefresh(); // Reschedule after successful refresh
            } catch (error) {
              console.error('Auto-refresh failed:', error);
              logout();
            }
          }, refreshTime);
        } else {
          // Token already expired or expiring soon
          refreshToken().catch(() => logout());
        }
      }
    };

    scheduleTokenRefresh();

    return () => {
      if (refreshTimer) clearTimeout(refreshTimer);
    };
  }, [session]);

  const clearStoredAuth = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('session');
      localStorage.removeItem('user');
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      localStorage.removeItem('custom_token');
    }
    setUser(null);
    setSession(null);
  };

  const storeAuthData = (newSession: Session, newUser: User) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('session', JSON.stringify(newSession));
      localStorage.setItem('user', JSON.stringify(newUser));
      localStorage.setItem('access_token', newSession.access_token);
      if (newSession.refresh_token) {
        localStorage.setItem('refresh_token', newSession.refresh_token);
      }
    }
  };

  const loadUserProfile = async () => {
    try {
      const profile = await api.getProfile();
      setUser(profile);
      localStorage.setItem('user', JSON.stringify(profile));
    } catch (error) {
      console.error('Failed to load user profile:', error);
    }
  };

  const login = async (email: string, password: string) => {
    try {
      setIsLoading(true);
      const response = await api.signin({ email, password });
      
      storeAuthData(response.session, response.user);
      setSession(response.session);
      setUser(response.user);
      
      // Load full profile
      await loadUserProfile();
      
      router.push('/dashboard');
      // Redirect based on user type
      //const redirectPath = getRedirectPath(response.user.user_type);
      //router.push(redirectPath);
    } catch (error: any) {
      console.error('Login error:', error);
      throw new Error(error.message || 'Login failed');
    } finally {
      setIsLoading(false);
    }
  };

  const signup = async (data: SignupData) => {
    try {
      setIsLoading(true);
      const response = await api.signup(data);
      
      storeAuthData(response.session, response.user);
      setSession(response.session);
      setUser(response.user);
      
      // Redirect based on user type
      if (response.user.user_type === 'business') {
        router.push('/business/onboarding');
      } else {
        router.push('/dashboard');
      }
    } catch (error: any) {
      console.error('Signup error:', error);
      throw new Error(error.message || 'Signup failed');
    } finally {
      setIsLoading(false);
    }
  };

  const refreshToken = async (): Promise<boolean> => {
    try {
      const refreshed = await api.refreshToken();
      if (refreshed) {
        const session = localStorage.getItem('session');
        const user = localStorage.getItem('user');
        if (session && user) {
          setSession(JSON.parse(session));
          setUser(JSON.parse(user));
        }
        return true;
      }
      return false;
    } catch (error) {
      console.error('Token refresh failed:', error);
      return false;
    }
  };

  const logout = async () => {
    try {
      setIsLoading(true);
      await api.signout();
    } catch (error) {
      console.warn('Logout API call failed:', error);
    } finally {
      clearStoredAuth();
      router.push('/');
      setIsLoading(false);
    }
  };

  const updateUser = (userData: Partial<User>) => {
    const updatedUser = user ? { ...user, ...userData } : userData as User;
    setUser(updatedUser);
    if (typeof window !== 'undefined') {
      localStorage.setItem('user', JSON.stringify(updatedUser));
    }
  };

  const updateProfile = async (data: Partial<User>) => {
    try {
      const updatedProfile = await api.updateProfile(data);
      updateUser(updatedProfile);
      return updatedProfile;
    } catch (error: any) {
      console.error('Update profile error:', error);
      throw new Error(error.message || 'Failed to update profile');
    }
  };

  const getRedirectPath = (userType: string): string => {
    if (userType === 'admin') return '/admin/dashboard';
    if (userType === 'business') return '/business/dashboard';
    return '/dashboard';
  };

  return (
    <AuthContext.Provider value={{ 
      user, 
      session,
      isLoading, 
      isAuthenticated: !!user && !!session,
      login,
      signup,
      logout,
      refreshToken,
      //updateUser,
      //updateProfile,
      loadUserProfile,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};