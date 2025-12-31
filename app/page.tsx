// app/page.tsx
"use client";

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useAuth } from '@/context/AuthContext';
import { FiSearch, FiTrendingUp, FiShield, FiClock, FiDollarSign, FiSmartphone, FiTruck, FiMapPin, FiUser, FiSun, FiMoon } from 'react-icons/fi';
import { MdPayment, MdVerifiedUser, MdGavel } from 'react-icons/md';
import { api } from './services/api';
import Navbar from '@/components/Navbar';

// Define TypeScript interface for listing data
interface Listing {
  id: string;
  seller_id: string;
  title: string;
  description: string;
  condition: string;
  price_amount: number;
  price_currency: string;
  listing_type: string;
  status: string;
  view_count: number;
  auction_end: string | null;
  created_at: string;
  updated_at: string;
  category: string;
  image_urls: string[];
  city: string;
  suburb: string;
  seller: {
    id: string;
    bio: string | null;
    city: string | null;
    email: string;
    rating: number | null;
    suburb: string | null;
    username: string;
    last_name: string;
    user_type: string;
    avatar_url: string | null;
    created_at: string;
    first_name: string;
    last_login: string;
    nationalId: string;
    updated_at: string;
    website_url: string | null;
    phone_number: string;
    business_name: string | null;
    verified_status: string;
  };
  images: Array<{
    id: string;
    image_url: string;
    is_primary: boolean;
    alt_text: string;
  }>;
}

export default function LandingPage() {
  const [isScrolled, setIsScrolled] = useState(false);
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [latestListings, setLatestListings] = useState<Listing[]>([]);
  const [loadingListings, setLoadingListings] = useState(true);
  const [hasMore, setHasMore] = useState(true);
  
  // ========== NEW: Dark Mode State ==========
  const [isDarkMode, setIsDarkMode] = useState(false);
  // ========== END NEW ==========

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10);
    };
    window.addEventListener('scroll', handleScroll);

    fetchLatestListings();
    
    // ========== NEW: Check system/browser dark mode preference ==========
    checkDarkModePreference();
    // ========== END NEW ==========

    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // ========== NEW: Dark Mode Functions ==========
  const checkDarkModePreference = () => {
    // Check localStorage first
    const savedMode = localStorage.getItem('darkMode');
    
    if (savedMode !== null) {
      setIsDarkMode(savedMode === 'true');
      if (savedMode === 'true') {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    } else {
      // Check system preference
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      setIsDarkMode(prefersDark);
      if (prefersDark) {
        document.documentElement.classList.add('dark');
      }
    }
  };

  const toggleDarkMode = () => {
    const newMode = !isDarkMode;
    setIsDarkMode(newMode);
    localStorage.setItem('darkMode', newMode.toString());
    
    if (newMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  };
  // ========== END NEW ==========

  const fetchLatestListings = async () => {
    try {
      setLoadingListings(true);
    
      const response = await api.getListings({
        //page: 1,
        //limit: 6, 
      });
      
      if (response.data) {
        setLatestListings(response.data);
        setHasMore(response.total > 6);
      }
    } catch (error) {
      console.error('Error fetching listings:', error);
    } finally {
      setLoadingListings(false);
    }
  };

  const getPrimaryImage = (listing: Listing) => {
    const primaryImage = listing.images?.find(img => img.is_primary);
    if (primaryImage?.image_url) return primaryImage.image_url;
    if (listing.images?.[0]?.image_url) return listing.images[0].image_url;
    if (listing.image_urls?.[0]) return listing.image_urls[0];
    return null; 
  };

  // Helper function to get seller name
  const getSellerName = (listing: Listing) => {
    if (listing.seller.business_name) {
      return listing.seller.business_name;
    }
    if (listing.seller.first_name || listing.seller.last_name) {
      return `${listing.seller.first_name || ''} ${listing.seller.last_name || ''}`.trim();
    }
    return listing.seller.username || 'Anonymous';
  };

  // Helper function to get location string
  const getLocation = (listing: Listing) => {
    const parts = [];
    if (listing.suburb) parts.push(listing.suburb);
    if (listing.city) parts.push(listing.city);
    return parts.join(', ') || 'Location not specified';
  };

  // Format condition to be more readable
  const formatCondition = (condition: string) => {
    if (!condition) return 'Unknown';
    return condition.charAt(0).toUpperCase() + condition.slice(1);
  };

  const calculateTimeRemaining = (endDate: string | null) => {
    if (!endDate) return null;
    
    const now = new Date();
    const end = new Date(endDate);
    const diffMs = end.getTime() - now.getTime();
    
    if (diffMs <= 0) return 'Ended';
    
    const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    
    if (days > 0) return `${days}d ${hours}h left`;
    if (hours > 0) return `${hours}h ${minutes}m left`;
    return `${minutes}m left`;
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      window.location.href = `/listings?search=${encodeURIComponent(searchQuery)}`;
    }
  };

  const categories = [
    { name: 'Electronics', count: 1245, color: 'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400' },
    { name: 'Vehicles', count: 856, color: 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400' },
    { name: 'Property', count: 432, color: 'bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400' },
    { name: 'Fashion', count: 2789, color: 'bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400' },
    { name: 'Home & Garden', count: 1567, color: 'bg-yellow-100 text-yellow-600 dark:bg-yellow-900/30 dark:text-yellow-400' },
    { name: 'Services', count: 943, color: 'bg-indigo-100 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400' },
  ];

  return (
    <div className="min-h-screen bg-linear-to-b from-blue-50 to-white dark:from-gray-900 dark:to-gray-800 transition-colors duration-300">
      <Navbar/>

      {/* Hero Section */}
      <main className="pt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-16">
          <div className="text-center">
            <h1 className="text-5xl md:text-6xl font-bold text-gray-900 dark:text-white mb-6 transition-colors">
              Zimbabwe's{' '}
              <span className="text-blue-600 dark:text-blue-400">Largest Marketplace</span>
            </h1>
            <p className="text-xl text-gray-600 dark:text-gray-300 mb-10 max-w-3xl mx-auto transition-colors">
              Buy, sell, and auction items with secure mobile money payments. Join thousands of Zimbabweans buying and selling safely.
            </p>
            
            {/* Search Bar */}
            <form onSubmit={handleSearch} className="max-w-2xl mx-auto mb-12">
              <div className="flex gap-2">
                <div className="flex-1 relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <FiSearch className="h-5 w-5 text-gray-400 dark:text-gray-500" />
                  </div>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="What are you looking for? (e.g., iPhone, Toyota, House)"
                    className="w-full pl-10 pr-4 py-4 border border-gray-300 dark:border-gray-600 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white transition-colors"
                  />
                </div>
                <button
                  type="submit"
                  className="bg-blue-600 hover:bg-blue-700 dark:bg-blue-700 dark:hover:bg-blue-600 text-white px-8 py-4 rounded-lg font-medium text-lg transition-colors"
                >
                  Search
                </button>
              </div>
            </form>
          </div>

          {/* Latest Listings Section */}
          <section className="mt-20">
            <div className="flex justify-between items-center mb-8">
              <div>
                <h2 className="text-3xl font-bold text-gray-900 dark:text-white transition-colors">
                  Latest Items for Sale
                </h2>
                <p className="text-gray-600 dark:text-gray-300 mt-2 transition-colors">
                  Discover the newest items posted on ZimMarket
                </p>
              </div>
              <Link
                href="/listings"
                className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 font-medium flex items-center transition-colors"
              >
                View all listings
                <svg className="w-4 h-4 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </Link>
            </div>

            {loadingListings ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <div key={i} className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-4 transition-colors">
                    <div className="animate-pulse">
                      <div className="bg-gray-200 dark:bg-gray-700 h-48 rounded-md mb-4"></div>
                      <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded mb-2"></div>
                      <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-3/4 mb-4"></div>
                      <div className="flex justify-between">
                        <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded w-1/3"></div>
                        <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded w-1/4"></div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : latestListings.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {latestListings.map((listing) => {
                  const primaryImage = getPrimaryImage(listing);
                  const timeRemaining = calculateTimeRemaining(listing.auction_end);
                  const sellerName = getSellerName(listing);
                  const location = getLocation(listing);
                  const isAuction = listing.listing_type === 'auction' || listing.auction_end !== null;
                  
                  return (
                    <Link
                      key={listing.id}
                      href={`/listings/${listing.id}`}
                      className="group bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 hover:shadow-md dark:hover:shadow-gray-900/50 transition-all duration-200 overflow-hidden"
                    >
                      {/* Listing Image */}
                      <div className="relative h-48 bg-gray-100 dark:bg-gray-900 overflow-hidden">
                        {primaryImage ? (
                          <div className="relative w-full h-full">
                            <Image
                              src={primaryImage}
                              alt={listing.title}
                              fill
                              className="object-cover group-hover:scale-105 transition-transform duration-200"
                              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                              priority={false}
                            />
                          </div>
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-gray-100 dark:bg-gray-900">
                            <FiSmartphone className="w-12 h-12 text-gray-400 dark:text-gray-600" />
                          </div>
                        )}
                        
                        {/* Auction badge */}
                        {isAuction && (
                          <div className="absolute top-3 left-3 bg-red-600 dark:bg-red-700 text-white px-3 py-1 rounded-full text-xs font-medium flex items-center">
                            <MdGavel className="w-3 h-3 mr-1" />
                            Auction
                          </div>
                        )}
                        
                        {/* Condition badge */}
                        {listing.condition && (
                          <div className="absolute top-3 right-3 bg-white/90 dark:bg-gray-800/90 backdrop-blur-sm text-gray-700 dark:text-gray-300 px-3 py-1 rounded-full text-xs font-medium">
                            {formatCondition(listing.condition)}
                          </div>
                        )}
                      </div>
                      
                      {/* Listing Details */}
                      <div className="p-4">
                        <h3 className="font-semibold text-gray-900 dark:text-white mb-2 line-clamp-1 transition-colors">
                          {listing.title}
                        </h3>
                        
                        <div className="flex items-center text-gray-600 dark:text-gray-400 text-sm mb-3 transition-colors">
                          <FiSmartphone className="w-4 h-4 mr-1" />
                          <span>{listing.category}</span>
                        </div>
                        
                        {/* Price/Current Bid */}
                        <div className="flex justify-between items-center mb-3">
                          <div>
                            <span className="text-sm text-gray-600 dark:text-gray-400 transition-colors">
                              {isAuction ? 'Current Bid' : 'Price'}
                            </span>
                            <div className="flex items-center">
                              <FiDollarSign className="w-4 h-4 text-green-600 dark:text-green-500 mr-1" />
                              <span className="text-lg font-bold text-gray-900 dark:text-white transition-colors">
                                {listing.price_amount.toLocaleString()}
                              </span>
                              <span className="text-sm text-gray-600 dark:text-gray-400 ml-1 transition-colors">
                                {listing.price_currency}
                              </span>
                            </div>
                          </div>
                          
                          {/* Time remaining for auctions */}
                          {isAuction && timeRemaining && (
                            <div className="text-right">
                              <span className="text-sm text-gray-600 dark:text-gray-400 transition-colors">Ends in</span>
                              <div className="flex items-center text-red-600 dark:text-red-400 font-medium">
                                <FiClock className="w-4 h-4 mr-1" />
                                {timeRemaining}
                              </div>
                            </div>
                          )}
                        </div>
                        
                        {/* Seller/Location info */}
                        <div className="flex justify-between items-center pt-3 border-t border-gray-100 dark:border-gray-700 transition-colors">
                          <div className="flex items-center">
                            {listing.seller?.avatar_url ? (
                              <div className="relative w-6 h-6">
                                <Image
                                  src={listing.seller.avatar_url}
                                  alt={sellerName}
                                  fill
                                  className="rounded-full object-cover"
                                  sizes="24px"
                                />
                              </div>
                            ) : (
                              <div className="w-6 h-6 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center">
                                <span className="text-xs font-medium text-blue-600 dark:text-blue-400">
                                  {sellerName.charAt(0).toUpperCase()}
                                </span>
                              </div>
                            )}
                            <span className="text-sm text-gray-600 dark:text-gray-400 ml-2 truncate max-w-25 transition-colors">
                              {sellerName}
                            </span>
                            {listing.seller?.verified_status === 'verified' && (
                              <MdVerifiedUser className="w-4 h-4 text-blue-600 dark:text-blue-400 ml-1 shrink-0" />
                            )}
                          </div>
                          <div className="flex items-center text-xs text-gray-500 dark:text-gray-400">
                            <FiMapPin className="w-3 h-3 mr-1" />
                            <span className="truncate max-w-20">
                              {location}
                            </span>
                          </div>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-12 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 transition-colors">
                <FiSmartphone className="w-12 h-12 text-gray-400 dark:text-gray-600 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2 transition-colors">
                  No listings available
                </h3>
                <p className="text-gray-600 dark:text-gray-400 mb-6 transition-colors">
                  Be the first to list an item!
                </p>
                <Link
                  href="/create-listing"
                  className="inline-flex items-center px-6 py-3 bg-blue-600 dark:bg-blue-700 text-white rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors"
                >
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Sell an Item
                </Link>
              </div>
            )}
            
            {/* View More Button */}
            {hasMore && !loadingListings && (
              <div className="text-center mt-10">
                <Link
                  href="/listings"
                  className="inline-flex items-center justify-center px-8 py-3 border-2 border-blue-600 dark:border-blue-500 text-base font-medium rounded-lg text-blue-600 dark:text-blue-400 bg-white dark:bg-gray-800 hover:bg-blue-50 dark:hover:bg-gray-700 hover:border-blue-700 dark:hover:border-blue-400 transition-colors md:py-4 md:text-lg md:px-10"
                >
                  View More Items
                  <svg className="w-5 h-5 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                  </svg>
                </Link>
              </div>
            )}
          </section>

          {/* Categories Grid */}
          <div className="mt-16">
            <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-8 text-center transition-colors">
              Popular Categories
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              {categories.map((category) => (
                <Link
                  key={category.name}
                  href={`/categories/${category.name.toLowerCase()}`}
                  className="card-hover p-4 text-center bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 hover:shadow-md dark:hover:shadow-gray-900/50 transition-all duration-200"
                >
                  <div className={`h-12 w-12 rounded-full ${category.color} flex items-center justify-center mx-auto mb-3 transition-colors`}>
                    <span className="font-bold">{category.name.charAt(0)}</span>
                  </div>
                  <h3 className="font-semibold text-gray-900 dark:text-white transition-colors">{category.name}</h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400 transition-colors">{category.count.toLocaleString()} items</p>
                </Link>
              ))}
            </div>
          </div>

          {/* Features Section */}
          <section className="py-20">
            <div className="text-center mb-12">
              <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-4 transition-colors">
                Why Choose ZimMarket?
              </h2>
              <p className="text-xl text-gray-600 dark:text-gray-300 transition-colors">
                Safe, secure, and designed for Zimbabwe
              </p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="card p-6 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 hover:shadow-md dark:hover:shadow-gray-900/50 transition-all duration-200">
                <div className="text-blue-600 dark:text-blue-400 text-3xl mb-4 transition-colors">
                  <MdPayment />
                </div>
                <h3 className="text-xl font-semibold mb-3 text-gray-900 dark:text-white transition-colors">Mobile Money Payments</h3>
                <p className="text-gray-600 dark:text-gray-400 transition-colors">
                  Secure payments with EcoCash, OneMoney, and Telecash. Buyer and seller protection guaranteed.
                </p>
              </div>
              
              <div className="card p-6 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 hover:shadow-md dark:hover:shadow-gray-900/50 transition-all duration-200">
                <div className="text-blue-600 dark:text-blue-400 text-3xl mb-4 transition-colors">
                  <FiTrendingUp />
                </div>
                <h3 className="text-xl font-semibold mb-3 text-gray-900 dark:text-white transition-colors">Live Auctions</h3>
                <p className="text-gray-600 dark:text-gray-400 transition-colors">
                  Bid in real-time on thousands of items. Get the best deals with our transparent bidding system.
                </p>
              </div>
              
              <div className="card p-6 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 hover:shadow-md dark:hover:shadow-gray-900/50 transition-all duration-200">
                <div className="text-blue-600 dark:text-blue-400 text-3xl mb-4 transition-colors">
                  <MdVerifiedUser />
                </div>
                <h3 className="text-xl font-semibold mb-3 text-gray-900 dark:text-white transition-colors">Verified Sellers</h3>
                <p className="text-gray-600 dark:text-gray-400 transition-colors">
                  Shop with confidence from verified sellers with ratings and reviews from real customers.
                </p>
              </div>
            </div>
          </section>

          {/* CTA Section */}
          <section className="py-20 bg-linear-to-r from-blue-600 to-indigo-700 dark:from-blue-800 dark:to-indigo-900 rounded-2xl transition-colors">
            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
              <h2 className="text-3xl font-bold text-white mb-6">
                Ready to buy or sell?
              </h2>
              <p className="text-xl text-blue-100 dark:text-blue-200 mb-10 transition-colors">
                Join thousands of Zimbabweans buying and selling safely on ZimMarket.
              </p>
              {!isAuthenticated ? (
                <div className="flex flex-col sm:flex-row gap-4 justify-center">
                  <Link
                    href="/signup"
                    className="inline-flex items-center justify-center px-8 py-3 border-2 border-white text-base font-medium rounded-lg text-blue-600 dark:text-blue-700 bg-white hover:bg-blue-50 dark:hover:bg-blue-100 md:py-4 md:text-lg md:px-10 transition-colors"
                  >
                    Create Free Account
                  </Link>
                  <Link
                    href="/how-it-works"
                    className="inline-flex items-center justify-center px-8 py-3 border-2 border-white text-base font-medium rounded-lg text-white bg-transparent hover:bg-white/10 md:py-4 md:text-lg md:px-10 transition-colors"
                  >
                    Learn How It Works
                  </Link>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row gap-4 justify-center">
                  <Link
                    href="/create-listing"
                    className="inline-flex items-center justify-center px-8 py-3 border-2 border-white text-base font-medium rounded-lg text-blue-600 dark:text-blue-700 bg-white hover:bg-blue-50 dark:hover:bg-blue-100 md:py-4 md:text-lg md:px-10 transition-colors"
                  >
                    Sell an Item
                  </Link>
                  <Link
                    href="/listings"
                    className="inline-flex items-center justify-center px-8 py-3 border-2 border-white text-base font-medium rounded-lg text-white bg-transparent hover:bg-white/10 md:py-4 md:text-lg md:px-10 transition-colors"
                  >
                    Browse Listings
                  </Link>
                </div>
              )}
            </div>
          </section>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-gray-900 dark:bg-gray-950 text-white py-12 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div>
              <div className="flex items-center space-x-2 mb-4">
                <div className="h-8 w-8 bg-blue-600 dark:bg-blue-700 rounded flex items-center justify-center transition-colors">
                  <span className="text-white font-bold">ZM</span>
                </div>
                <h3 className="text-xl font-bold">ZimMarket</h3>
              </div>
              <p className="text-gray-400 dark:text-gray-300 transition-colors">
                Zimbabwe's trusted marketplace for buying, selling, and auctioning items.
              </p>
            </div>
            <div>
              <h4 className="font-semibold mb-4">Buying</h4>
              <ul className="space-y-2 text-gray-400 dark:text-gray-300 transition-colors">
                <li><Link href="/how-to-buy" className="hover:text-white dark:hover:text-gray-100 transition-colors">How to Buy</Link></li>
                <li><Link href="/payments" className="hover:text-white dark:hover:text-gray-100 transition-colors">Payment Methods</Link></li>
                <li><Link href="/buyer-protection" className="hover:text-white dark:hover:text-gray-100 transition-colors">Buyer Protection</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-4">Selling</h4>
              <ul className="space-y-2 text-gray-400 dark:text-gray-300 transition-colors">
                <li><Link href="/how-to-sell" className="hover:text-white dark:hover:text-gray-100 transition-colors">How to Sell</Link></li>
                <li><Link href="/seller-center" className="hover:text-white dark:hover:text-gray-100 transition-colors">Seller Center</Link></li>
                <li><Link href="/fees" className="hover:text-white dark:hover:text-gray-100 transition-colors">Fees & Charges</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-4">Support</h4>
              <ul className="space-y-2 text-gray-400 dark:text-gray-300 transition-colors">
                <li><Link href="/help" className="hover:text-white dark:hover:text-gray-100 transition-colors">Help Center</Link></li>
                <li><Link href="/contact" className="hover:text-white dark:hover:text-gray-100 transition-colors">Contact Us</Link></li>
                <li><Link href="/safety" className="hover:text-white dark:hover:text-gray-100 transition-colors">Safety Tips</Link></li>
              </ul>
            </div>
          </div>
          <div className="mt-8 pt-8 border-t border-gray-800 dark:border-gray-700 text-center text-gray-400 dark:text-gray-300 transition-colors">
            <p>&copy; {new Date().getFullYear()} ZimMarket. All rights reserved.</p>
            <div className="mt-4 flex justify-center space-x-6">
              <Link href="/privacy" className="hover:text-white dark:hover:text-gray-100 transition-colors">Privacy Policy</Link>
              <Link href="/terms" className="hover:text-white dark:hover:text-gray-100 transition-colors">Terms of Service</Link>
              <Link href="/cookies" className="hover:text-white dark:hover:text-gray-100 transition-colors">Cookie Policy</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}