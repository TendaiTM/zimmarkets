// app/dashboard/page.tsx
"use client";

import { useState, useEffect, ReactNode, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/app/services/api';
import { 
  FiPlus, FiEdit, FiEye, FiDollarSign, FiClock, FiTrendingUp, 
  FiPackage, FiCheckCircle, FiXCircle, FiRefreshCw, FiMoreVertical 
} from 'react-icons/fi';
import { MdStorefront, MdOutlineAddPhotoAlternate } from 'react-icons/md';
import { RiAuctionLine } from 'react-icons/ri';

interface Listing {
  id: string;
  title: string;
  description: string;
  price_amount: number;
  price_currency: string;
  condition: string;
  category: any;
  listing_type: 'auction' | 'fixed_price';
  status: 'draft' | 'active' | 'sold' | 'expired' | 'cancelled';
  view_count: number;
  created_at: string;
  updated_at: string;
  auction_end?: string;
  images?: any[];
  bids?: any[];
  city?: string;
  suburb?: string
}

export default function DashboardPage() {
  const { user, isAuthenticated, isLoading: authLoading, loadUserProfile } = useAuth();
  const [listings, setListings] = useState<Listing[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const getUserIdFromStorage = useCallback(() => {
    if (typeof window === 'undefined') return null;
    
    try {
      const userStr = localStorage.getItem('user');
      if (!userStr) return null;
      
      const user = JSON.parse(userStr);
      return user.id;
    } catch (error) {
      console.error('Failed to parse user from localStorage:', error);
      return null;
    }
  }, []);

  const fetchUserListings = useCallback(async () => {
    try {
      setIsLoading(true);
      setError('');
      
      // Get userId from localStorage
      const userId = getUserIdFromStorage();
      if (!userId) {
        setError('Please log in to view your listings.');
        setIsLoading(false);
        return;
      }
      
      // Fetch user's listings with the actual userId
      const response = await (api as any).request(`/listings/user/${userId}`, {
        method: 'GET',
      });
      
      // Normalize response into Listing[] - handle different API shapes
      const listingsData = Array.isArray(response) 
        ? response 
        : response?.data || response?.listings || [];
      
      setListings(listingsData);
    } catch (err: any) {
      console.error('Failed to fetch listings:', err);
      setError('Failed to load your listings. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, [getUserIdFromStorage]);

  const stats = useMemo(() => {
    return {
      total: listings.length,
      active: listings.filter(l => l.status === 'active').length,
      sold: listings.filter(l => l.status === 'sold').length,
      draft: listings.filter(l => l.status === 'draft').length,
      totalViews: listings.reduce((sum, l) => sum + (l.view_count || 0), 0),
      totalEarnings: listings
        .filter(l => l.status === 'sold')
        .reduce((sum, l) => sum + l.price_amount, 0),
    };
  }, [listings]);

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      loadUserProfile?.();
      fetchUserListings();
    }
  }, [authLoading, isAuthenticated]);

  const handleRefresh = useCallback(() => {
    fetchUserListings();
    setRefreshTrigger(prev => prev + 1); // Still track refreshes if needed
  }, [fetchUserListings]);

  const getStatusBadge = useCallback((status: string) => {
    const statusConfig: Record<string, { color: string; text: string; icon: ReactNode }> = {
      active: { 
        color: 'bg-green-100 text-green-800', 
        text: 'Active',
        icon: <FiCheckCircle className="w-4 h-4" />
      },
      draft: { 
        color: 'bg-yellow-100 text-yellow-800', 
        text: 'Draft',
        icon: <FiClock className="w-4 h-4" />
      },
      sold: { 
        color: 'bg-blue-100 text-blue-800', 
        text: 'Sold',
        icon: <FiDollarSign className="w-4 h-4" />
      },
      expired: { 
        color: 'bg-gray-100 text-gray-800', 
        text: 'Expired',
        icon: <FiClock className="w-4 h-4" />
      },
      cancelled: { 
        color: 'bg-red-100 text-red-800', 
        text: 'Cancelled',
        icon: <FiXCircle className="w-4 h-4" />
      },
    };
    
    return statusConfig[status] || { color: 'bg-gray-100 text-gray-800', text: 'Unknown', icon: null };
  }, []);

  const formatPrice = useCallback((amount: number, currency: string) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(amount);
  }, []);

  const formatDate = useCallback((dateString: string) => {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(date);
  }, []);

  const getTimeRemaining = useCallback((endDate?: string) => {
    if (!endDate) return null;
    
    const now = new Date();
    const end = new Date(endDate);
    const diffMs = end.getTime() - now.getTime();
    
    if (diffMs <= 0) return 'Ended';
    
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const diffHours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    
    if (diffDays > 0) return `${diffDays}d ${diffHours}h`;
    if (diffHours > 0) return `${diffHours}h`;
    
    const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    return `${diffMinutes}m`;
  }, []);

  if (authLoading || isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="animate-pulse">
            <div className="h-8 bg-gray-200 rounded w-1/4 mb-8"></div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
              {[1, 2, 3, 4].map(i => (
                <div key={i} className="bg-white rounded-lg shadow p-6">
                  <div className="h-4 bg-gray-200 rounded w-1/2 mb-4"></div>
                  <div className="h-8 bg-gray-200 rounded w-3/4"></div>
                </div>
              ))}
            </div>
            <div className="bg-white rounded-lg shadow p-6">
              <div className="h-4 bg-gray-200 rounded w-1/3 mb-6"></div>
              {[1, 2, 3].map(i => (
                <div key={i} className="h-32 bg-gray-200 rounded mb-4"></div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gray-50 py-12">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="bg-white rounded-lg shadow-lg p-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Please Sign In</h2>
            <p className="text-gray-600 mb-6">You need to be signed in to view your dashboard.</p>
            <Link
              href="/signin"
              className="inline-flex items-center px-6 py-3 border border-transparent text-base font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700"
            >
              Sign In
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Seller Dashboard</h1>
              <p className="text-gray-600 mt-2">
                Welcome back, {user?.username || user?.email}!
              </p>
            </div>
            <div className="mt-4 sm:mt-0">
              <Link
                href="/listings/create"
                className="inline-flex items-center px-4 py-2 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
              >
                <FiPlus className="mr-2 h-5 w-5" />
                Create New Listing
              </Link>
            </div>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="shrink-0">
                <div className="h-12 w-12 bg-blue-100 rounded-lg flex items-center justify-center">
                  <FiPackage className="h-6 w-6 text-blue-600" />
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Listings</p>
                <p className="text-2xl font-semibold text-gray-900">{stats.total}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="shrink-0">
                <div className="h-12 w-12 bg-green-100 rounded-lg flex items-center justify-center">
                  <FiCheckCircle className="h-6 w-6 text-green-600" />
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Active Listings</p>
                <p className="text-2xl font-semibold text-gray-900">{stats.active}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="shrink-0">
                <div className="h-12 w-12 bg-purple-100 rounded-lg flex items-center justify-center">
                  <FiDollarSign className="h-6 w-6 text-purple-600" />
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Earnings</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {formatPrice(stats.totalEarnings, 'USD')}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="shrink-0">
                <div className="h-12 w-12 bg-orange-100 rounded-lg flex items-center justify-center">
                  <FiEye className="h-6 w-6 text-orange-600" />
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Views</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {stats.totalViews.toLocaleString()}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="bg-white rounded-lg shadow">
          <div className="px-6 py-4 border-b border-gray-200">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold text-gray-900">My Listings</h2>
              <div className="flex space-x-2">
                <button
                  onClick={handleRefresh} // FIXED: Use handleRefresh instead of fetchUserListings directly
                  className="inline-flex items-center px-3 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
                  disabled={isLoading}
                >
                  <FiRefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
                  {isLoading ? 'Refreshing...' : 'Refresh'}
                </button>
                <select className="block w-40 pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 rounded-md sm:text-sm">
                  <option value="all">All Statuses</option>
                  <option value="active">Active</option>
                  <option value="draft">Draft</option>
                  <option value="sold">Sold</option>
                </select>
              </div>
            </div>
          </div>

          {error && (
            <div className="p-6">
              <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                <div className="flex">
                  <div className="shrink-0">
                    <FiXCircle className="h-5 w-5 text-red-400" />
                  </div>
                  <div className="ml-3">
                    <p className="text-sm text-red-700">{error}</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {listings.length === 0 ? (
            <div className="p-12 text-center">
              <div className="mx-auto w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mb-6">
                <MdStorefront className="h-12 w-12 text-gray-400" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-2">
                No Listings Yet
              </h3>
              <p className="text-gray-600 mb-6 max-w-md mx-auto">
                Start selling by creating your first listing. It only takes a few minutes!
              </p>
              <div className="space-y-3">
                <Link
                  href="/listings/create"
                  className="inline-flex items-center px-6 py-3 border border-transparent text-base font-medium rounded-lg shadow-sm text-white bg-blue-600 hover:bg-blue-700"
                >
                  <FiPlus className="mr-2 h-5 w-5" />
                  Create Your First Listing
                </Link>
                <p className="text-sm text-gray-500">
                  Or{' '}
                  <Link href="/how-to-sell" className="text-blue-600 hover:text-blue-500">
                    learn how to sell effectively
                  </Link>
                </p>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-gray-200">
              {listings.map((listing) => {
                const statusBadge = getStatusBadge(listing.status);
                const timeRemaining = listing.listing_type === 'auction' 
                  ? getTimeRemaining(listing.auction_end)
                  : null;
                
                return (
                  <div key={listing.id} className="p-6 hover:bg-gray-50 transition-colors duration-150">
                    <div className="flex flex-col md:flex-row md:items-center">
                      {/* Listing Image */}
                      <div className="shrink-0 mb-4 md:mb-0 md:mr-6">
                        <div className="w-24 h-24 bg-gray-200 rounded-lg overflow-hidden flex items-center justify-center">
                          {listing.images?.[0] ? (
                            <img
                              src={listing.images[0].image_url || listing.images[0]}
                              alt={listing.title}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                (e.target as HTMLImageElement).style.display = 'none';
                              }}
                            />
                          ) : (
                            <MdOutlineAddPhotoAlternate className="h-8 w-8 text-gray-400" />
                          )}
                        </div>
                      </div>

                      {/* Listing Details */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center space-x-2 mb-2">
                              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${statusBadge.color}`}>
                                {statusBadge.icon}
                                <span className="ml-1">{statusBadge.text}</span>
                              </span>
                              {listing.listing_type === 'auction' && (
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                                  <RiAuctionLine className="mr-1 h-3 w-3" />
                                  Auction
                                </span>
                              )}
                              {timeRemaining && (
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-orange-100 text-orange-800">
                                  <FiClock className="mr-1 h-3 w-3" />
                                  {timeRemaining}
                                </span>
                              )}
                            </div>
                            <h3 className="text-lg font-medium text-gray-900 truncate">
                              {listing.title}
                            </h3>
                            <p className="mt-1 text-sm text-gray-600 line-clamp-2">
                              {listing.description}
                            </p>
                            <div className="mt-2 flex flex-wrap gap-2">
                              <span className="text-sm font-semibold text-gray-900">
                                {formatPrice(listing.price_amount, listing.price_currency)}
                              </span>
                              <span className="text-sm text-gray-500">
                                • {listing.condition === 'new' ? 'New' : 'Used'}
                              </span>
                              <span className="text-sm text-gray-500">
                                • {listing.view_count || 0} views
                              </span>
                              <span className="text-sm text-gray-500">
                                • Created {formatDate(listing.created_at)}
                              </span>
                            </div>
                          </div>

                          {/* Action Menu */}
                          <div className="ml-4 shrink-0">
                            <div className="flex items-center space-x-2">
                              <Link
                                href={`/listings/${listing.id}`}
                                className="inline-flex items-center px-3 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
                              >
                                <FiEye className="h-4 w-4 mr-2" />
                                View
                              </Link>
                              <Link
                                href={`/listings/${listing.id}/edit`}
                                className="inline-flex items-center px-3 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
                              >
                                <FiEdit className="h-4 w-4 mr-2" />
                                Edit
                              </Link>
                              <div className="relative">
                                <button className="p-2 text-gray-400 hover:text-gray-500">
                                  <FiMoreVertical className="h-5 w-5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {listings.length > 0 && (
            <div className="px-6 py-4 border-t border-gray-200">
              <div className="flex items-center justify-between">
                <p className="text-sm text-gray-700">
                  Showing <span className="font-medium">{listings.length}</span> listings
                </p>
                <div className="flex space-x-2">
                  <button className="px-3 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50">
                    Previous
                  </button>
                  <button className="px-3 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50">
                    Next
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Quick Tips Section */}
        {listings.length === 0 && (
          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-linear-to-r from-blue-50 to-blue-100 rounded-lg p-6">
              <h4 className="font-semibold text-blue-800 mb-2">📸 Take Great Photos</h4>
              <p className="text-blue-700 text-sm">
                Clear, well-lit photos can increase your chances of selling by 40%.
              </p>
            </div>
            <div className="bg-linear-to-r from-green-50 to-green-100 rounded-lg p-6">
              <h4 className="font-semibold text-green-800 mb-2">💰 Price Smartly</h4>
              <p className="text-green-700 text-sm">
                Research similar items to set a competitive price that attracts buyers.
              </p>
            </div>
            <div className="bg-linear-to-r from-purple-50 to-purple-100 rounded-lg p-6">
              <h4 className="font-semibold text-purple-800 mb-2">📝 Write Clear Descriptions</h4>
              <p className="text-purple-700 text-sm">
                Include key details, specifications, and be honest about the condition.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}