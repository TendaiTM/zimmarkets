// app/listings/page.tsx
"use client";

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useSearchParams, useRouter } from 'next/navigation';
import { FiSearch, FiFilter, FiDollarSign, FiClock, FiMapPin, FiUser, FiChevronDown, FiChevronUp, FiX, FiRefreshCw } from 'react-icons/fi';
import { MdVerifiedUser, MdGavel } from 'react-icons/md';
import { api } from '@/app/services/api';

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
  auction?: {
    id: string;
    listing_id: string;
    auction_end: string;
    starting_price: number;
    current_bid: number;
    winning_bidder_id?: string;
    bid_count: number;
    status: string;
    created_at: string;
    updated_at: string;
  } | null;
}

// Available categories from your system
const CATEGORIES = [
  'Electronics',
  'Vehicles',
  'Home & Garden',
  'Services',
  'Apparell',
  'House Items'  
];

const CONDITIONS = ['new', 'like_new', 'good', 'fair', 'poor'];
const LISTING_TYPES = ['fixed_price', 'auction'];

export default function ListingsPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  
  // State for listings and pagination
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalListings, setTotalListings] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const itemsPerPage = 12;
  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') || '');
  const [category, setCategory] = useState(searchParams.get('category') || '');
  const [minPrice, setMinPrice] = useState<number | ''>(searchParams.get('minPrice') ? Number(searchParams.get('minPrice')) : '');
  const [maxPrice, setMaxPrice] = useState<number | ''>(searchParams.get('maxPrice') ? Number(searchParams.get('maxPrice')) : '');
  const [condition, setCondition] = useState(searchParams.get('condition') || '');
  const [listingType, setListingType] = useState(searchParams.get('listing_type') || '');
  const [showFilters, setShowFilters] = useState(false);

  // Helper function to get the primary image URL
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
    const formatted = condition.replace('_', ' ');
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  };

  // Format listing type to be more readable
  const formatListingType = (listingType: string) => {
    if (!listingType) return 'Fixed Price';
    if (listingType === 'fixed_price') return 'Fixed Price';
    if (listingType === 'auction') return 'Auction';
    return listingType.replace('_', ' ');
  };

  // Calculate time remaining for auctions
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

  // Fetch listings with filters
  const fetchListings = async (page = 1) => {
    try {
      setLoading(true);
      
      // Build query params
      const params: any = {
        //page: page,
        //limit: itemsPerPage
      };
      
      if (searchQuery) params.search = searchQuery;
      if (category) params.category = category;
      if (minPrice !== '') params.minPrice = minPrice;
      if (maxPrice !== '') params.maxPrice = maxPrice;
      if (condition) params.condition = condition;
      if (listingType) params.listing_type = listingType;
      
      console.log('Fetching listings with params:', params);

      const response = await api.getListings(params);
      
      if (response.data) {
        setListings(response.data);
        setTotalListings(response.total);
        setCurrentPage(page);
        setTotalPages(Math.ceil(response.total / itemsPerPage));
      }
    } catch (error) {
      console.error('Error fetching listings:', error);
      setListings([]);
      setTotalListings(0);
    } finally {
      setLoading(false);
    }
  };

  // Update URL with filters
  const updateURL = () => {
    const params = new URLSearchParams();
    
    if (searchQuery) params.set('search', searchQuery);
    if (category) params.set('category', category);
    if (minPrice !== '') params.set('minPrice', minPrice.toString());
    if (maxPrice !== '') params.set('maxPrice', maxPrice.toString());
    if (condition) params.set('condition', condition);
    if (listingType) params.set('listing_type', listingType);
    if (currentPage > 1) params.set('page', currentPage.toString());

    if (currentPage > 1) {
        params.set('page', '1');
    }
    
    const queryString = params.toString();
    router.push(`/listings${queryString ? `?${queryString}` : ''}`);
  };

  const applyFilters = () => {
    updateURL();
    fetchListings(1); 
    setShowFilters(false);
  };

  const clearFilters = () => {
    setSearchQuery('');
    setCategory('');
    setMinPrice('');
    setMaxPrice('');
    setCondition('');
    setListingType('');
    
    router.push('/listings');
    
    setTimeout(() => fetchListings(1), 0);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    applyFilters();
  };

  useEffect(() => {
    fetchListings(1);
  }, []); 

  // Update filters from URL params on mount
  useEffect(() => {
    const search = searchParams.get('search')
    const categoryParam = searchParams.get('category');
    const minPriceParam = searchParams.get('minPrice');
    const maxPriceParam = searchParams.get('maxPrice');
    const conditionParam = searchParams.get('condition');
    const listingTypeParam = searchParams.get('listing_type');
    const pageParam = searchParams.get('page');
    
    if (search !== null) setSearchQuery(search);
    if (categoryParam !== null) setCategory(categoryParam);
    if (minPriceParam !== null) setMinPrice(Number(minPriceParam));
    if (maxPriceParam !== null) setMaxPrice(Number(maxPriceParam));
    if (conditionParam !== null) setCondition(conditionParam);
    if (listingTypeParam !== null) setListingType(listingTypeParam);
    if (pageParam !== null) fetchListings(Number(pageParam));
  }, [searchParams]);

  // Pagination handlers
  const goToPage = (page: number) => {
    if (page >= 1 && page <= totalPages) {
      fetchListings(page);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Format price for display
  const formatPrice = (amount: number, currency: string) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(amount);
  };

  return (
    <div className="min-h-screen bg-linear-to-b from-gray-50 to-white dark:from-gray-900 dark:to-gray-800 transition-colors duration-300 pt-16">
      {/* Header */}
      <header className="bg-white dark:bg-gray-900 shadow-sm border-b border-gray-200 dark:border-gray-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
                Browse Listings
              </h1>
              <p className="text-gray-600 dark:text-gray-400 mt-2">
                {loading ? 'Loading...' : `${totalListings.toLocaleString()} items found`}
              </p>
            </div>
            
            {/* Search Bar */}
            <form onSubmit={handleSearch} className="w-full lg:w-auto">
              <div className="flex gap-2">
                <div className="flex-1 lg:flex-none lg:w-96 relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <FiSearch className="h-5 w-5 text-gray-400 dark:text-gray-500" />
                  </div>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search for items (e.g., iPhone, Toyota, House)..."
                    className="w-full pl-10 pr-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                  />
                </div>
                <button
                  type="submit"
                  className="bg-blue-600 hover:bg-blue-700 dark:bg-blue-700 dark:hover:bg-blue-600 text-white px-6 py-3 rounded-lg font-medium transition-colors flex items-center"
                >
                  <FiSearch className="w-5 h-5 mr-2" />
                  Search
                </button>
              </div>
            </form>
          </div>
          
          {/* Filter Controls */}
          <div className="mt-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div className="flex items-center gap-4">
                <button
                  onClick={() => setShowFilters(!showFilters)}
                  className="flex items-center gap-2 px-4 py-2 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg transition-colors"
                >
                  <FiFilter className="w-5 h-5" />
                  Filters
                  {showFilters ? (
                    <FiChevronUp className="w-4 h-4" />
                  ) : (
                    <FiChevronDown className="w-4 h-4" />
                  )}
                </button>
                
                {/* Active filters badge */}
                {(category || condition || listingType || minPrice !== '' || maxPrice !== '') && (
                  <button
                    onClick={clearFilters}
                    className="flex items-center gap-2 px-4 py-2 bg-red-100 dark:bg-red-900/30 hover:bg-red-200 dark:hover:bg-red-900/50 text-red-700 dark:text-red-400 rounded-lg transition-colors"
                  >
                    <FiX className="w-4 h-4" />
                    Clear Filters
                  </button>
                )}
              </div>
              
              {/* Results info */}
              <div className="text-sm text-gray-600 dark:text-gray-400">
                Page {currentPage} of {totalPages}
              </div>
            </div>
            
            {/* Expanded Filters */}
            {showFilters && (
              <div className="mt-4 p-6 bg-gray-50 dark:bg-gray-800/50 rounded-lg border border-gray-200 dark:border-gray-700">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {/* Category Filter */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Category
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 rounded-lg px-3 py-2 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">All Categories</option>
                      {CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                  
                  {/* Condition Filter */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Condition
                    </label>
                    <select
                      value={condition}
                      onChange={(e) => setCondition(e.target.value)}
                      className="w-full bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 rounded-lg px-3 py-2 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">Any Condition</option>
                      {CONDITIONS.map((cond) => (
                        <option key={cond} value={cond}>{formatCondition(cond)}</option>
                      ))}
                    </select>
                  </div>
                  
                  {/* Listing Type Filter */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Listing Type
                    </label>
                    <select
                      value={listingType}
                      onChange={(e) => setListingType(e.target.value)}
                      className="w-full bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 rounded-lg px-3 py-2 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">All Types</option>
                      {LISTING_TYPES.map((type) => (
                        <option key={type} value={type}>{formatListingType(type)}</option>
                      ))}
                    </select>
                  </div>
                  
                  {/* Price Range */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Price Range
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        value={minPrice}
                        onChange={(e) => setMinPrice(e.target.value === '' ? '' : Number(e.target.value))}
                        placeholder="Min"
                        className="flex-1 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 rounded-lg px-3 py-2 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      <span className="self-center text-gray-500">to</span>
                      <input
                        type="number"
                        value={maxPrice}
                        onChange={(e) => setMaxPrice(e.target.value === '' ? '' : Number(e.target.value))}
                        placeholder="Max"
                        className="flex-1 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 rounded-lg px-3 py-2 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>
                </div>
                
                {/* Apply Filters Button */}
                <div className="mt-6 flex justify-end">
                  <button
                    onClick={applyFilters}
                    className="px-6 py-2 bg-blue-600 hover:bg-blue-700 dark:bg-blue-700 dark:hover:bg-blue-600 text-white font-medium rounded-lg transition-colors"
                  >
                    Apply Filters
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {loading ? (
          // Loading Skeleton
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-4 animate-pulse">
                <div className="bg-gray-200 dark:bg-gray-700 h-48 rounded-md mb-4"></div>
                <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded mb-2"></div>
                <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-3/4 mb-4"></div>
                <div className="flex justify-between">
                  <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded w-1/3"></div>
                  <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded w-1/4"></div>
                </div>
              </div>
            ))}
          </div>
        ) : listings.length > 0 ? (
          <>
            {/* Listings Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {listings.map((listing) => {
                const primaryImage = getPrimaryImage(listing);
                const timeRemaining = calculateTimeRemaining(listing.auction_end);
                const sellerName = getSellerName(listing);
                const location = getLocation(listing);
                const isAuction = listing.listing_type === 'auction' || listing.auction_end !== null;
                
                return (
                  <Link
                    key={listing.id}
                    href={`/listings/${listing.id}`}
                    className="group bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 hover:shadow-md dark:hover:shadow-gray-900/50 transition-all duration-200 overflow-hidden flex flex-col h-full"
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
                            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 25vw"
                          />
                        </div>
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-gray-100 dark:bg-gray-900">
                          <div className="text-center">
                            <div className="w-12 h-12 bg-gray-300 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-2">
                              <FiSearch className="w-6 h-6 text-gray-500 dark:text-gray-400" />
                            </div>
                            <p className="text-sm text-gray-500 dark:text-gray-400">No image</p>
                          </div>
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
                    <div className="p-4 flex-1 flex flex-col">
                      <h3 className="font-semibold text-gray-900 dark:text-white mb-2 line-clamp-2 h-12">
                        {listing.title}
                      </h3>
                      
                      <div className="flex items-center text-gray-600 dark:text-gray-400 text-sm mb-3">
                        <span className="px-2 py-1 bg-gray-100 dark:bg-gray-700 rounded text-xs">
                          {listing.category}
                        </span>
                      </div>
                      
                      {/* Price/Current Bid */}
                      <div className="mt-auto">
                        <div className="flex justify-between items-center mb-3">
                          <div>
                            <span className="text-sm text-gray-600 dark:text-gray-400">
                              {isAuction ? 'Current Bid' : 'Price'}
                            </span>
                            <div className="flex items-center">
                              <span className="text-lg font-bold text-gray-900 dark:text-white">
                                {formatPrice(listing.price_amount, listing.price_currency)}
                              </span>
                            </div>
                          </div>
                          
                          {/* Time remaining for auctions */}
                          {isAuction && timeRemaining && (
                            <div className="text-right">
                              <span className="text-sm text-gray-600 dark:text-gray-400">Ends in</span>
                              <div className="flex items-center text-red-600 dark:text-red-400 font-medium">
                                <FiClock className="w-4 h-4 mr-1" />
                                {timeRemaining}
                              </div>
                            </div>
                          )}
                        </div>
                        
                        {/* Seller/Location info */}
                        <div className="flex justify-between items-center pt-3 border-t border-gray-100 dark:border-gray-700">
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
                            <span className="text-sm text-gray-600 dark:text-gray-400 ml-2 truncate max-w-20">
                              {sellerName}
                            </span>
                            {listing.seller?.verified_status === 'verified' && (
                              <MdVerifiedUser className="w-4 h-4 text-blue-600 dark:text-blue-400 ml-1 shrink-0" />
                            )}
                          </div>
                          <div className="flex items-center text-xs text-gray-500 dark:text-gray-400">
                            <FiMapPin className="w-3 h-3 mr-1" />
                            <span className="truncate max-w-20">
                              {listing.city}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
            
            {/* Pagination */}
            {totalPages > 1 && (
              <div className="mt-12 flex justify-center">
                <nav className="flex items-center gap-2" aria-label="Pagination">
                  <button
                    onClick={() => goToPage(currentPage - 1)}
                    disabled={currentPage === 1}
                    className={`px-4 py-2 rounded-lg border ${
                      currentPage === 1
                        ? 'border-gray-300 dark:border-gray-700 text-gray-400 dark:text-gray-600 cursor-not-allowed'
                        : 'border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'
                    }`}
                  >
                    Previous
                  </button>
                  
                  {/* Page numbers */}
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    let pageNum;
                    if (totalPages <= 5) {
                      pageNum = i + 1;
                    } else if (currentPage <= 3) {
                      pageNum = i + 1;
                    } else if (currentPage >= totalPages - 2) {
                      pageNum = totalPages - 4 + i;
                    } else {
                      pageNum = currentPage - 2 + i;
                    }
                    
                    return (
                      <button
                        key={pageNum}
                        onClick={() => goToPage(pageNum)}
                        className={`px-4 py-2 rounded-lg border ${
                          currentPage === pageNum
                            ? 'bg-blue-600 dark:bg-blue-700 border-blue-600 dark:border-blue-700 text-white'
                            : 'border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'
                        }`}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                  
                  <button
                    onClick={() => goToPage(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    className={`px-4 py-2 rounded-lg border ${
                      currentPage === totalPages
                        ? 'border-gray-300 dark:border-gray-700 text-gray-400 dark:text-gray-600 cursor-not-allowed'
                        : 'border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'
                    }`}
                  >
                    Next
                  </button>
                </nav>
              </div>
            )}
          </>
        ) : (
          // No listings found
          <div className="text-center py-16">
            <div className="w-24 h-24 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mx-auto mb-6">
              <FiSearch className="w-12 h-12 text-gray-400 dark:text-gray-600" />
            </div>
            <h3 className="text-2xl font-medium text-gray-900 dark:text-white mb-3">
              No listings found
            </h3>
            <p className="text-gray-600 dark:text-gray-400 mb-8 max-w-md mx-auto">
              {searchQuery || category || condition || listingType || minPrice !== '' || maxPrice !== ''
                ? 'Try adjusting your search filters to find more items.'
                : 'There are currently no items listed. Be the first to list an item!'}
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <button
                onClick={clearFilters}
                className="px-6 py-3 bg-blue-600 dark:bg-blue-700 text-white rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors"
              >
                Clear All Filters
              </button>
              <Link
                href="/create-listing"
                className="px-6 py-3 border-2 border-blue-600 dark:border-blue-500 text-blue-600 dark:text-blue-400 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-900/30 transition-colors"
              >
                List an Item
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}