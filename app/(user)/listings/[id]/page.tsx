// app/listings/[id]/page.tsx
"use client";

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/app/services/api';
import {
  FiHeart,
  FiShare2,
  FiEye,
  FiClock,
  FiMapPin,
  FiStar,
  FiCheck,
  FiMessageCircle,
  FiAlertCircle,
  FiCalendar,
  FiPackage,
  FiTruck,
  FiShield,
  FiChevronLeft,
  FiChevronRight,
  FiUsers,
  FiTrendingUp,
  FiDollarSign
} from 'react-icons/fi';
import { RiAuctionLine } from 'react-icons/ri';
import { MdVerifiedUser, MdLocalShipping, MdPayment } from 'react-icons/md';

interface Seller {
  id: string;
  username: string;
  first_name: string;
  last_name: string;
  email: string;
  avatar_url: string | null;
  rating: number | null;
  city: string | null;
  suburb: string | null;
  phone_number: string;
  verified_status: 'pending' | 'verified' | 'rejected';
  user_type: 'individual' | 'business';
  business_name: string | null;
  created_at: string;
  last_login: string;
}

interface Listing {
  id: string;
  title: string;
  description: string;
  price_amount: number;
  price_currency: string;
  condition: 'new' | 'used' | 'refurbished';
  category: string;
  listing_type: 'auction' | 'fixed_price';
  status: 'active' | 'sold' | 'expired' | 'cancelled' | 'draft';
  view_count: number;
  created_at: string;
  updated_at: string;
  auction_end?: string;
  city: string;
  suburb: string;
  seller_id: string;
  seller: Seller;
  image_urls: string[];
}

interface Auction {
  id: string;
  listing_id: string;
  auction_end: string;
  starting_price: number;
  current_bid: number;
  bid_count: number;
  winning_bidder_id: string | null;
  highest_bidder_id: string | null;
  highest_bid: number;
  minimum_increment: number;
  reserve_price: number | null;
  status: 'active' | 'ended' | 'upcoming';
  created_at: string;
  updated_at: string;
  time_remaining: number;
  ending_soon: boolean;
  is_expired: boolean;
  minutes_remaining: number;
  hours_remaining: number;
  days_remaining: number;
}

interface Bid {
  id: string;
  auction_id: string;
  bidder_id: string;
  bid_amount: number;
  bid_currency: string;
  bid_time: string;
  is_winning: boolean;
  status: 'active' | 'retracted' | 'won';
  bidder: {
    id: string;
    username: string;
    avatar_url: string | null;
  };
}

interface ListingWithAuction extends Listing {
  auction?: Auction;
  bids?: Bid[];
}

interface SimilarListing {
  id: string;
  title: string;
  price_amount: number;
  price_currency: string;
  condition: string;
  category: string;
  city: string;
  suburb: string;
  seller: {
    username: string;
    verified_status: string;
  };
  image_urls: string[];
}

export default function ListingDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();
  
  const listingId = params.id as string;
  const [listing, setListing] = useState<ListingWithAuction | null>(null);
  const [similarListings, setSimilarListings] = useState<SimilarListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingSimilar, setLoadingSimilar] = useState(false);
  const [error, setError] = useState('');
  const [selectedImage, setSelectedImage] = useState(0);
  const [bidAmount, setBidAmount] = useState('');
  const [isBidding, setIsBidding] = useState(false);
  const [isWatching, setIsWatching] = useState(false);
  const [showAllBids, setShowAllBids] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState<string>('');
  const [bidHistory, setBidHistory] = useState<Bid[]>([]);

  const formatTimeRemaining = (auction: Auction): string => {
    if (auction.days_remaining > 0) {
      return `${auction.days_remaining}d ${auction.hours_remaining}h ${auction.minutes_remaining}m`;
    } else if (auction.hours_remaining > 0) {
      return `${auction.hours_remaining}h ${auction.minutes_remaining}m`;
    } else {
      return `${auction.minutes_remaining}m`;
    }
  };

  const calculateTimeRemaining = (auctionEnd: string): string => {
    const now = new Date();
    const end = new Date(auctionEnd);
    const diffMs = end.getTime() - now.getTime();
    
    if (diffMs <= 0) {
      return 'Ended';
    }
    
    const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diffMs % (1000 * 60)) / 1000);
    
    if (days > 0) {
      return `${days}d ${hours}h ${minutes}m`;
    } else if (hours > 0) {
      return `${hours}h ${minutes}m ${seconds}s`;
    } else {
      return `${minutes}m ${seconds}s`;
    }
  };

  const calculateMinimumIncrement = (currentBid: number): number => {
    return Math.max(currentBid * 0.05, 1);
  };

  const currentBid = listing?.auction?.current_bid || 0;
  const startingPrice = listing?.auction?.starting_price || 0;
  const effectiveCurrentBid = currentBid > 0 ? currentBid : startingPrice;

  // Calculate minimum bid for validation
  const calculateMinimumBid = (): number => {
    if (!listing?.auction) return 0;
    const minIncrement = calculateMinimumIncrement(effectiveCurrentBid);
    return effectiveCurrentBid + minIncrement;
  };

  const minBidAmount = calculateMinimumBid();

  const fetchSimilarListings = useCallback(async (category: string, excludeId: string) => {
    if (!category) return;
    
    try {
      setLoadingSimilar(true);
      const response = await api.getAuctions({
        category: category,
        limit: 4,
        status: 'active'
      });
      
      if (response && Array.isArray(response.auctions)) {
        // Map auctions to similar listings format
        const filteredListings = response.auctions
          .filter((auction: any) => auction.listing.id !== excludeId)
          .map((auction: any) => ({
            id: auction.listing.id,
            title: auction.listing.title,
            price_amount: auction.current_bid || auction.starting_price,
            price_currency: auction.listing.price_currency || 'USD',
            condition: auction.listing.condition,
            category: auction.listing.category,
            city: auction.listing.city,
            suburb: auction.listing.suburb,
            seller: {
              username: auction.listing.seller.username,
              verified_status: auction.listing.seller.verified_status
            },
            image_urls: auction.listing.image_urls || []
          }));
        
        setSimilarListings(filteredListings.slice(0, 4));
      }
    } catch (err) {
      console.error('Failed to fetch similar listings:', err);
    } finally {
      setLoadingSimilar(false);
    }
  }, []);

  const fetchListing = async () => {
    try {
      setLoading(true);
      setError('');
      
      // First, get the auction details
      const auctionResponse = await api.getAuctions({});
      
      // Find the specific auction by listing ID
      const auctionData = auctionResponse.auctions?.find(
        (auction: any) => auction.listing.id === listingId
      );

      if (auctionData) {
        // Format the data to match our interface
        const formattedListing: ListingWithAuction = {
          id: auctionData.listing.id,
          title: auctionData.listing.title,
          description: auctionData.listing.description,
          price_amount: auctionData.listing.price_amount,
          price_currency: auctionData.listing.price_currency,
          condition: auctionData.listing.condition,
          category: auctionData.listing.category,
          listing_type: 'auction',
          status: auctionData.status === 'active' ? 'active' : 'expired',
          view_count: auctionData.listing.view_count || 0,
          created_at: auctionData.listing.created_at,
          updated_at: auctionData.listing.updated_at,
          auction_end: auctionData.auction_end,
          city: auctionData.listing.city,
          suburb: auctionData.listing.suburb,
          seller_id: auctionData.listing.seller_id,
          seller: auctionData.listing.seller,
          image_urls: auctionData.listing.image_urls || [],
          auction: {
            id: auctionData.id,
            listing_id: auctionData.listing_id,
            auction_end: auctionData.auction_end,
            starting_price: auctionData.starting_price,
            current_bid: auctionData.current_bid,
            bid_count: auctionData.bid_count,
            winning_bidder_id: auctionData.winning_bidder_id,
            highest_bidder_id: auctionData.highest_bidder_id,
            highest_bid: auctionData.highest_bid,
            minimum_increment: auctionData.minimum_increment,
            reserve_price: auctionData.reserve_price,
            status: auctionData.status,
            created_at: auctionData.created_at,
            updated_at: auctionData.updated_at,
            time_remaining: auctionData.time_remaining,
            ending_soon: auctionData.ending_soon,
            is_expired: auctionData.is_expired,
            minutes_remaining: auctionData.minutes_remaining,
            hours_remaining: auctionData.hours_remaining,
            days_remaining: auctionData.days_remaining
          }
        };

        setListing(formattedListing);

        // Fetch similar listings
        fetchSimilarListings(auctionData.listing.category, listingId);
      } else {
        // If not found in auctions, try to fetch as regular listing
        try {
          const listingResponse = await api.getListing(listingId);
          setListing(listingResponse);
          if (listingResponse.category) {
            fetchSimilarListings(listingResponse.category, listingId);
          }
        } catch (listingErr) {
          setError('Listing not found');
        }
      }
    } catch (err: any) {
      console.error('Failed to fetch listing:', err);
      setError(err.message || 'Failed to load listing. It may have been removed.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchListing();
  }, [listingId]);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    
    const updateTimeRemaining = () => {
      if (listing?.auction?.auction_end) {
        const timeRemainingStr = calculateTimeRemaining(listing.auction.auction_end);
        setTimeRemaining(timeRemainingStr);
        
        // Update auction status if ended
        if (timeRemainingStr === 'Ended' && listing.auction.status === 'active') {
          setListing(prev => {
            if (!prev || !prev.auction) return prev;
            return {
              ...prev,
              auction: {
                ...prev.auction,
                status: 'ended',
                is_expired: true
              },
              status: 'expired'
            };
          });
        }
      }
    };
    
    if (listing?.listing_type === 'auction' && listing.auction?.auction_end) {
      updateTimeRemaining();
      timer = setInterval(updateTimeRemaining, 1000);
    }
    
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [listing]);

  const handlePlaceBid = async () => {
    if (!isAuthenticated) {
      router.push(`/signin?redirect=/listings/${listingId}`);
      return;
    }

    if (!listing?.auction) {
      setError('This is not an auction listing');
      return;
    }

    const bid_amount = parseFloat(bidAmount);
    if (isNaN(bid_amount) || bid_amount <= 0 ) {
      setError('Please enter a valid bid amount');
      return;
    }

    const currentBid = listing.auction.current_bid > 0 
      ? listing.auction.current_bid 
      : listing.auction.starting_price;
    const minIncrement = Math.max(currentBid * 0.05, 1);
    const minBid = currentBid + minIncrement;

    if (bid_amount < minBid) {
      setError(`Bid must be at least $${minBid.toFixed(2)}`);
      return;
    }

    if (listing.auction.reserve_price && bid_amount < listing.auction.reserve_price) {
    setError(`Bid is below reserve price of ${formatPrice(listing.auction.reserve_price, listing.price_currency)}`);
    return;
  }

    setIsBidding(true);
    setError('');

    try {
      await api.placeBid(listing.auction.id, bid_amount, 'USD');
      
      // Refresh listing data
      await fetchListing();
      setBidAmount('');
      
      // Show success message
      alert('Bid placed successfully!');
    } catch (err: any) {
      setError(err.message || 'Failed to place bid. Please try again.');
    } finally {
      setIsBidding(false);
    }
  };

  const handleBuyNow = () => {
    if (!isAuthenticated) {
      router.push(`/signin?redirect=/listings/${listingId}`);
      return;
    }
    
    // Navigate to checkout page
    router.push(`/checkout?listingId=${listingId}`);
  };

  const formatPrice = (amount: number, currency: string) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(amount);
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  };

  const formatCondition = (condition: string) => {
    const conditions: Record<string, string> = {
      new: 'New',
      used: 'Used',
      refurbished: 'Refurbished',
    };
    return conditions[condition] || condition;
  };

  const getConditionColor = (condition: string) => {
    const colors: Record<string, string> = {
      new: 'bg-green-100 text-green-800',
      used: 'bg-blue-100 text-blue-800',
      refurbished: 'bg-purple-100 text-purple-800',
    };
    return colors[condition] || 'bg-gray-100 text-gray-800';
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: listing?.title,
        text: `Check out this item on ZimMarket: ${listing?.title}`,
        url: window.location.href,
      });
    } else {
      navigator.clipboard.writeText(window.location.href);
      alert('Link copied to clipboard!');
    }
  };

  const handleReport = () => {
    router.push(`/report?listingId=${listingId}`);
  };

  const nextImage = () => {
    if (listing?.image_urls) {
      setSelectedImage((prev) => (prev + 1) % listing.image_urls.length);
    }
  };

  const prevImage = () => {
    if (listing?.image_urls) {
      setSelectedImage((prev) => (prev - 1 + listing.image_urls.length) % listing.image_urls.length);
    }
  };

  const getPrimaryImage = (listingItem: SimilarListing) => {
    return listingItem.image_urls?.[0] || null;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="animate-pulse">
            <div className="h-8 bg-gray-200 rounded w-1/3 mb-4"></div>
            <div className="flex flex-col lg:flex-row gap-8">
              <div className="lg:w-2/3">
                <div className="bg-gray-200 h-96 rounded-lg mb-4"></div>
                <div className="flex space-x-2 mb-8">
                  {[1, 2, 3, 4].map(i => (
                    <div key={i} className="h-20 w-20 bg-gray-200 rounded"></div>
                  ))}
                </div>
                <div className="h-4 bg-gray-200 rounded w-1/2 mb-2"></div>
                <div className="h-4 bg-gray-200 rounded w-full mb-2"></div>
                <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
              </div>
              <div className="lg:w-1/3">
                <div className="bg-gray-200 h-96 rounded-lg"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error && !listing) {
    return (
      <div className="min-h-screen bg-gray-50 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <FiAlertCircle className="mx-auto h-12 w-12 text-red-400" />
            <h2 className="mt-4 text-2xl font-bold text-gray-900">Listing Not Found</h2>
            <p className="mt-2 text-gray-600">{error}</p>
            <div className="mt-6">
              <Link
                href="/"
                className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700"
              >
                Browse Other Listings
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!listing) return null;

  const isOwner = user?.id === listing.seller.id;
  const isAuction = listing.listing_type === 'auction';
  const isActive = listing.status === 'active';
  const isSold = listing.status === 'sold';
  const isExpired = listing.status === 'expired';

  const currentPrice = isAuction && listing.auction
    ? (listing.auction.current_bid > 0 ? listing.auction.current_bid : listing.auction.starting_price)
    : listing.price_amount;

  const bidCount = listing.auction?.bid_count || 0;

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb Navigation */}
        <nav className="mb-6">
          <ol className="flex items-center space-x-2 text-sm text-gray-600">
            <li>
              <Link href="/" className="hover:text-blue-600">
                Home
              </Link>
            </li>
            <li>
              <span>›</span>
            </li>
            <li>
              <Link href="/auctions" className="hover:text-blue-600">
                Auctions
              </Link>
            </li>
            <li>
              <span>›</span>
            </li>
            <li className="text-gray-900 font-medium truncate" title={listing.title}>
              {listing.title.length > 30 ? `${listing.title.substring(0, 30)}...` : listing.title}
            </li>
          </ol>
        </nav>

        {/* Main Content */}
        <div className="flex flex-col lg:flex-row gap-8">
          {/* Left Column - Images & Description */}
          <div className="lg:w-2/3">
            {/* Image Gallery */}
            <div className="bg-white rounded-lg shadow-sm p-4 mb-6">
              <div className="relative">
                {/* Main Image */}
                <div className="relative h-96 bg-gray-100 rounded-lg overflow-hidden">
                  {listing.image_urls?.length > 0 ? (
                    <>
                      <img
                        src={listing.image_urls[selectedImage]}
                        alt={listing.title}
                        className="w-full h-full object-contain"
                      />
                      {/* Navigation Arrows */}
                      {listing.image_urls.length > 1 && (
                        <>
                          <button
                            onClick={prevImage}
                            className="absolute left-4 top-1/2 transform -translate-y-1/2 bg-white/80 hover:bg-white rounded-full p-2 shadow-lg"
                          >
                            <FiChevronLeft className="h-6 w-6" />
                          </button>
                          <button
                            onClick={nextImage}
                            className="absolute right-4 top-1/2 transform -translate-y-1/2 bg-white/80 hover:bg-white rounded-full p-2 shadow-lg"
                          >
                            <FiChevronRight className="h-6 w-6" />
                          </button>
                        </>
                      )}
                    </>
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <div className="text-center">
                        <FiPackage className="mx-auto h-16 w-16 text-gray-400" />
                        <p className="mt-2 text-gray-500">No images available</p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Image Thumbnails */}
                {listing.image_urls && listing.image_urls.length > 1 && (
                  <div className="mt-4 flex space-x-2 overflow-x-auto pb-2">
                    {listing.image_urls.map((url, index) => (
                      <button
                        key={index}
                        onClick={() => setSelectedImage(index)}
                        className={`shrink-0 w-20 h-20 rounded-lg overflow-hidden border-2 ${
                          selectedImage === index
                            ? 'border-blue-500'
                            : 'border-transparent'
                        }`}
                      >
                        <img
                          src={url}
                          alt={`${listing.title} - ${index + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Image Count & Views */}
              <div className="flex justify-between items-center mt-4 text-sm text-gray-500">
                <div className="flex items-center">
                  <FiEye className="mr-1 h-4 w-4" />
                  <span>{listing.view_count?.toLocaleString() || 0} views</span>
                </div>
                <div className="flex items-center space-x-4">
                  <button
                    onClick={() => setIsWatching(!isWatching)}
                    className={`flex items-center ${isWatching ? 'text-red-600' : 'text-gray-500'}`}
                  >
                    <FiHeart className={`mr-1 h-5 w-5 ${isWatching ? 'fill-current' : ''}`} />
                    {isWatching ? 'Watching' : 'Watch'}
                  </button>
                  <button onClick={handleShare} className="flex items-center text-gray-500">
                    <FiShare2 className="mr-1 h-5 w-5" />
                    Share
                  </button>
                </div>
              </div>
            </div>

            {/* Listing Details */}
            <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
              <h1 className="text-2xl lg:text-3xl font-bold text-gray-900 mb-4">
                {listing.title}
              </h1>

              {/* Auction Timer (Only for auctions) */}
              {isAuction && listing.auction && (
                <div className="mb-6 p-4 bg-linear-to-r from-blue-50 to-purple-50 rounded-lg border border-blue-200">
                  <div className="flex flex-col md:flex-row md:items-center justify-between">
                    <div>
                      <div className="flex items-center text-lg font-semibold text-gray-900 mb-1">
                        <FiClock className="mr-2 h-5 w-5 text-blue-600" />
                        Time Remaining
                      </div>
                      <div className="text-2xl font-bold text-blue-700">
                        {listing.auction.status === 'ended' ? 'Auction Ended' : timeRemaining}
                      </div>
                      <div className="text-sm text-gray-600 mt-1">
                        Ends: {formatDate(listing.auction.auction_end)}
                      </div>
                    </div>
                    
                    <div className="mt-4 md:mt-0 grid grid-cols-2 md:grid-cols-3 gap-4">
                      <div className="text-center">
                        <div className="text-sm text-gray-600">Current Bid</div>
                        <div className="text-xl font-bold text-green-600">
                          {formatPrice(listing.auction.current_bid > 0 ? listing.auction.current_bid : listing.auction.starting_price, listing.price_currency)}
                        </div>
                      </div>
                      <div className="text-center">
                        <div className="text-sm text-gray-600">Bids</div>
                        <div className="text-xl font-bold text-purple-600 flex items-center justify-center">
                          <FiUsers className="mr-1 h-5 w-5" />
                          {bidCount}
                        </div>
                      </div>
                      <div className="text-center">
                        <div className="text-sm text-gray-600">Starting Price</div>
                        <div className="text-xl font-bold text-gray-700">
                          {formatPrice(listing.auction.starting_price, listing.price_currency)}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Badges */}
              <div className="flex flex-wrap gap-2 mb-6">
                <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${getConditionColor(listing.condition)}`}>
                  {formatCondition(listing.condition)}
                </span>
                {isAuction && (
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-purple-100 text-purple-800">
                    <RiAuctionLine className="mr-1 h-4 w-4" />
                    Auction
                  </span>
                )}
                {listing.status === 'sold' && (
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-red-100 text-red-800">
                    Sold
                  </span>
                )}
                {listing.status === 'expired' && (
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-gray-100 text-gray-800">
                    Expired
                  </span>
                )}
              </div>

              {/* Description */}
              <div className="prose max-w-none mb-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-3">Description</h3>
                <p className="text-gray-700 whitespace-pre-line">{listing.description}</p>
              </div>

              {/* Specifications */}
              <div className="border-t border-gray-200 pt-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Specifications</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex justify-between py-2 border-b border-gray-100">
                    <span className="text-gray-600">Category</span>
                    <span className="font-medium">{listing.category || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-gray-100">
                    <span className="text-gray-600">Condition</span>
                    <span className="font-medium">{formatCondition(listing.condition)}</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-gray-100">
                    <span className="text-gray-600">Listing Type</span>
                    <span className="font-medium">{isAuction ? 'Auction' : 'Fixed Price'}</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-gray-100">
                    <span className="text-gray-600">Listed On</span>
                    <span className="font-medium">{formatDate(listing.created_at)}</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-gray-100">
                    <span className="text-gray-600">City</span>
                    <span className="font-medium">{listing.city}</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-gray-100">
                    <span className="text-gray-600">Suburb</span>
                    <span className="font-medium">{listing.suburb}</span>
                  </div>
                  {isAuction && listing.auction && (
                    <>
                      <div className="flex justify-between py-2 border-b border-gray-100">
                        <span className="text-gray-600">Minimum Increment</span>
                        <span className="font-medium">
                          {formatPrice(listing.auction.minimum_increment, listing.price_currency)}
                        </span>
                      </div>
                      {listing.auction.reserve_price && (
                        <div className="flex justify-between py-2 border-b border-gray-100">
                          <span className="text-gray-600">Reserve Price</span>
                          <span className="font-medium">
                            {formatPrice(listing.auction.reserve_price, listing.price_currency)}
                          </span>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Bid History (For Auctions) */}
            {isAuction && bidHistory.length > 0 && (
              <div className="bg-white rounded-lg shadow-sm p-6">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-semibold text-gray-900">Bid History</h3>
                  <button
                    onClick={() => setShowAllBids(!showAllBids)}
                    className="text-sm text-blue-600 hover:text-blue-500"
                  >
                    {showAllBids ? 'Show Less' : `Show All (${bidHistory.length})`}
                  </button>
                </div>
                <div className="space-y-3">
                  {(showAllBids ? bidHistory : bidHistory.slice(0, 5)).map((bid, index) => (
                    <div
                      key={bid.id}
                      className={`flex justify-between items-center py-3 px-4 rounded-lg ${
                        bid.is_winning
                          ? 'bg-green-50 border border-green-200'
                          : index === 0
                          ? 'bg-blue-50'
                          : 'bg-gray-50'
                      }`}
                    >
                      <div className="flex items-center">
                        <div className="h-8 w-8 rounded-full bg-gray-200 overflow-hidden mr-3">
                          {bid.bidder.avatar_url ? (
                            <img
                              src={bid.bidder.avatar_url}
                              alt={bid.bidder.username}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="h-full w-full bg-blue-100 flex items-center justify-center">
                              <span className="text-sm font-bold text-blue-600">
                                {bid.bidder.username?.charAt(0).toUpperCase() || 'B'}
                              </span>
                            </div>
                          )}
                        </div>
                        <div>
                          <div className="font-medium text-gray-900">
                            {bid.bidder.username}
                          </div>
                          <div className="text-sm text-gray-500">
                            {formatDate(bid.bid_time)}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-lg font-bold text-gray-900">
                          {formatPrice(bid.bid_amount, bid.bid_currency)}
                        </div>
                        {bid.is_winning && (
                          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                            <FiCheck className="mr-1 h-3 w-3" />
                            Winning
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Safety Tips */}
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mt-6">
              <div className="flex">
                <FiAlertCircle className="h-5 w-5 text-yellow-400 shrink-0" />
                <div className="ml-3">
                  <h4 className="text-sm font-medium text-yellow-800">Safety Tips</h4>
                  <ul className="mt-2 text-sm text-yellow-700 space-y-1">
                    <li>• Meet in public places during daylight hours</li>
                    <li>• Never pay before inspecting the item</li>
                    <li>• Use secure payment methods like ZimMarket's escrow service</li>
                    <li>• Report suspicious listings or users</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column - Pricing & Actions */}
          <div className="lg:w-1/3">
            {/* Price & Action Card */}
            <div className="sticky top-4">
              <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
                {/* Price Display */}
                <div className="mb-6">
                  {isSold ? (
                    <div className="text-center">
                      <div className="text-2xl font-bold text-red-600 mb-2">SOLD</div>
                      <div className="text-gray-600">This item has been sold</div>
                    </div>
                  ) : isExpired ? (
                    <div className="text-center">
                      <div className="text-2xl font-bold text-gray-600 mb-2">EXPIRED</div>
                      <div className="text-gray-600">This listing has expired</div>
                    </div>
                  ) : (
                    <>
                      <div className="text-3xl font-bold text-gray-900 mb-2">
                        {formatPrice(currentPrice, listing.price_currency)}
                      </div>
                      {isAuction && listing.auction && (
                        <>
                          <div className="flex items-center text-sm text-gray-600 mb-4">
                            <FiUsers className="mr-2 h-4 w-4" />
                            <span>{bidCount} bids</span>
                            <span className="mx-2">•</span>
                            <FiClock className="mr-1 h-4 w-4" />
                            <span className={timeRemaining === 'Ended' ? 'text-red-600' : 'text-gray-900 font-medium'}>
                              {timeRemaining}
                            </span>
                          </div>
                          {listing.auction.reserve_price && (
                            <div className="mb-4 p-3 bg-gray-50 rounded-lg">
                              <div className="text-sm text-gray-600">
                                Reserve price: {formatPrice(listing.auction.reserve_price, listing.price_currency)}
                              </div>
                              <div className="text-xs text-gray-500 mt-1">
                                This item won't sell unless the reserve price is met
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </>
                  )}
                </div>

                {/* Action Buttons */}
                {isActive && (
                  <div className="space-y-3">
                    {isAuction && listing.auction ? (
                      <>
                        {/* Bid Input */}
                        {!isOwner && listing.auction.status === 'active' && (
                          <>
                            <div className="mb-4">
                              <label className="block text-sm font-medium text-gray-700 mb-2">
                                Enter your bid
                              </label>
                              <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                  <span className="text-gray-500">$</span>
                                </div>
                                <input
                                  type="number"
                                  value={bidAmount}
                                  onChange={(e) => {
                                    setBidAmount(e.target.value);
                                    setError('');
                                  }}
                                  min={minBidAmount}
                                  step="0.01"
                                  placeholder={`Minimum: ${formatPrice(minBidAmount, listing.price_currency)}`}
                                  className="pl-7 w-full px-3 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                />
                              </div>
                              {error && (
                                <p className="mt-2 text-sm text-red-600">{error}</p>
                              )}
                            </div>
                            <button
                              onClick={handlePlaceBid}
                              disabled={isBidding || !bidAmount || listing.auction.status !== 'active'}
                              className="w-full py-3 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-purple-600 hover:bg-purple-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-purple-500 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              {isBidding ? (
                                <>
                                  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                  </svg>
                                  Placing Bid...
                                </>
                              ) : (
                                `Place Bid`
                              )}
                            </button>
                          </>
                        )}

                        {/* Buy Now Button (if fixed price) */}
                        {!isAuction && !isOwner && (
                          <button
                            onClick={handleBuyNow}
                            className="w-full py-3 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500"
                          >
                            Buy Now
                          </button>
                        )}
                      </>
                    ) : (
                      // Fixed Price Actions
                      <>
                        {!isOwner && (
                          <button
                            onClick={handleBuyNow}
                            className="w-full py-3 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500"
                          >
                            Buy Now
                          </button>
                        )}
                      </>
                    )}

                    {/* Make Offer Button */}
                    {!isOwner && !isAuction && (
                      <button className="w-full py-3 px-4 border border-gray-300 rounded-lg shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50">
                        Make Offer
                      </button>
                    )}

                    {/* Owner Actions */}
                    {isOwner && (
                      <div className="space-y-3">
                        <Link
                          href={`/listings/${listingId}/edit`}
                          className="block w-full py-3 px-4 border border-blue-300 text-center rounded-lg shadow-sm text-sm font-medium text-blue-700 bg-blue-50 hover:bg-blue-100"
                        >
                          Edit Listing
                        </Link>
                        {isAuction && (
                          <button className="w-full py-3 px-4 border border-purple-300 rounded-lg shadow-sm text-sm font-medium text-purple-700 bg-purple-50 hover:bg-purple-100">
                            End Auction Early
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Report Button */}
                {!isOwner && (
                  <button
                    onClick={handleReport}
                    className="mt-4 w-full py-2 px-4 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
                  >
                    Report Listing
                  </button>
                )}
              </div>

              {/* Seller Info Card */}
              <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Seller Information</h3>
                <div className="flex items-start space-x-4">
                  <div className="shrink-0">
                    <div className="h-16 w-16 bg-gray-200 rounded-full overflow-hidden">
                      {listing.seller.avatar_url ? (
                        <img
                          src={listing.seller.avatar_url}
                          alt={listing.seller.username}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="h-full w-full bg-blue-100 flex items-center justify-center">
                          <span className="text-2xl font-bold text-blue-600">
                            {listing.seller.username?.charAt(0).toUpperCase() || 'S'}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center">
                      <h4 className="text-lg font-medium text-gray-900 truncate">
                        {listing.seller.username}
                      </h4>
                      {listing.seller.verified_status === 'verified' && (
                        <MdVerifiedUser className="ml-2 h-5 w-5 text-green-500" />
                      )}
                    </div>
                    <p className="text-sm text-gray-600">
                      {listing.seller.first_name} {listing.seller.last_name}
                    </p>
                    {listing.seller.rating && (
                      <div className="flex items-center mt-1">
                        <div className="flex items-center">
                          {[...Array(5)].map((_, i) => (
                            <FiStar
                              key={i}
                              className={`h-4 w-4 ${
                                i < Math.floor(listing.seller.rating || 0)
                                  ? 'text-yellow-400 fill-current'
                                  : 'text-gray-300'
                              }`}
                            />
                          ))}
                        </div>
                        <span className="ml-2 text-sm text-gray-600">
                          {listing.seller.rating?.toFixed(1)} rating
                        </span>
                      </div>
                    )}
                    <p className="text-sm text-gray-500 mt-1">
                      Member since {new Date(listing.seller.created_at).getFullYear()}
                    </p>
                    <div className="flex items-center mt-2">
                      <FiMapPin className="h-4 w-4 text-gray-400 mr-1" />
                      <span className="text-sm text-gray-600">
                        {listing.seller.city || 'Location not specified'}
                      </span>
                    </div>
                    <div className="mt-4 space-y-2">
                      <button className="w-full py-2 px-4 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50">
                        <FiMessageCircle className="inline mr-2 h-4 w-4" />
                        Message Seller
                      </button>
                      <Link
                        href={`/user/${listing.seller.id}`}
                        className="block w-full py-2 px-4 border border-blue-300 text-center rounded-lg text-sm font-medium text-blue-700 bg-blue-50 hover:bg-blue-100"
                      >
                        View Profile
                      </Link>
                    </div>
                  </div>
                </div>
              </div>

              {/* Payment & Shipping Info */}
              <div className="bg-white rounded-lg shadow-sm p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Payment & Shipping</h3>
                <div className="space-y-4">
                  <div className="flex items-start">
                    <MdPayment className="h-5 w-5 text-gray-400 mt-0.5 mr-3" />
                    <div>
                      <h4 className="text-sm font-medium text-gray-900">Secure Payments</h4>
                      <p className="text-sm text-gray-600 mt-1">
                        Pay with EcoCash, OneMoney, Telecash, or bank transfer. All payments are protected.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start">
                    <MdLocalShipping className="h-5 w-5 text-gray-400 mt-0.5 mr-3" />
                    <div>
                      <h4 className="text-sm font-medium text-gray-900">Shipping Options</h4>
                      <p className="text-sm text-gray-600 mt-1">
                        Delivery available nationwide. Contact seller for shipping costs and arrangements.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start">
                    <FiShield className="h-5 w-5 text-gray-400 mt-0.5 mr-3" />
                    <div>
                      <h4 className="text-sm font-medium text-gray-900">Buyer Protection</h4>
                      <p className="text-sm text-gray-600 mt-1">
                        Your payment is protected. Get a refund if the item doesn't match the description.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Similar Listings Section */}
        <div className="mt-12">
          <h2 className="text-2xl font-bold text-gray-900 mb-6">Similar Listings</h2>
          {loadingSimilar ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="bg-white rounded-lg shadow-sm p-4 animate-pulse">
                  <div className="h-48 bg-gray-200 rounded-lg mb-4"></div>
                  <div className="h-4 bg-gray-200 rounded mb-2"></div>
                  <div className="h-4 bg-gray-200 rounded w-3/4 mb-4"></div>
                  <div className="flex justify-between">
                    <div className="h-6 bg-gray-200 rounded w-1/3"></div>
                  </div>
                </div>
              ))}
            </div>
          ) : similarListings.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {similarListings.map((item) => {
                const primaryImage = getPrimaryImage(item);
                const formattedCondition = formatCondition(item.condition);
                
                return (
                  <Link
                    key={item.id}
                    href={`/listings/${item.id}`}
                    className="group bg-white rounded-lg shadow-sm border border-gray-200 hover:shadow-md transition-shadow duration-200 overflow-hidden flex flex-col h-full"
                  >
                    {/* Listing Image */}
                    <div className="relative h-48 bg-gray-100 overflow-hidden">
                      {primaryImage ? (
                        <img
                          src={primaryImage}
                          alt={item.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-gray-100">
                          <div className="text-center">
                            <FiPackage className="mx-auto h-12 w-12 text-gray-400" />
                            <p className="mt-2 text-sm text-gray-500">No image</p>
                          </div>
                        </div>
                      )}
                      
                      {/* Condition badge */}
                      {item.condition && (
                        <div className="absolute top-3 right-3 bg-white/90 backdrop-blur-sm text-gray-700 px-2 py-1 rounded-full text-xs font-medium">
                          {formattedCondition}
                        </div>
                      )}
                    </div>
                    
                    {/* Listing Details */}
                    <div className="p-4 flex-1 flex flex-col">
                      <h3 className="font-medium text-gray-900 mb-2 line-clamp-2 h-12">
                        {item.title}
                      </h3>
                      
                      <div className="flex items-center text-gray-600 text-sm mb-3">
                        <span className="px-2 py-1 bg-gray-100 rounded text-xs">
                          {item.category}
                        </span>
                      </div>
                      
                      {/* Price */}
                      <div className="mt-auto">
                        <div className="flex justify-between items-center mb-3">
                          <div>
                            <span className="text-sm text-gray-600">Price</span>
                            <div className="flex items-center">
                              <span className="text-lg font-bold text-gray-900">
                                {formatPrice(item.price_amount, item.price_currency)}
                              </span>
                            </div>
                          </div>
                        </div>
                        
                        {/* Seller/Location info */}
                        <div className="flex justify-between items-center pt-3 border-t border-gray-100">
                          <div className="flex items-center">
                            <span className="text-sm text-gray-600 truncate max-w-20">
                              {item.seller.username}
                            </span>
                            {item.seller.verified_status === 'verified' && (
                              <MdVerifiedUser className="w-4 h-4 text-blue-600 ml-1 shrink-0" />
                            )}
                          </div>
                          <div className="flex items-center text-xs text-gray-500">
                            <FiMapPin className="w-3 h-3 mr-1" />
                            <span className="truncate max-w-20">
                              {item.city}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-gray-600">No similar listings found in this category.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}