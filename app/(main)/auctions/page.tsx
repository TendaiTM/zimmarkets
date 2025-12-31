"use client";

import { useState, useEffect, useCallback } from "react";   
import { useDebounce } from "use-debounce";
import { api } from "../../services/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from "@/components/ui/pagination";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { Loader2, Search, Filter, Clock, MapPin, User, TrendingUp, Calendar, Shield, DollarSign, Image as ImageIcon } from "lucide-react";
import Image from "next/image";

// Define TypeScript interfaces based on your API response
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
  //created_at: Date | null;
}

interface Listing {
  id: string;
  title: string;
  description: string;
  category: string;
  condition: 'new' | 'used' | 'refurbished';
  city: string;
  suburb: string;
  price_amount: number;
  price_currency: string;
  image_urls: string[];
  view_count: number;
  listing_type: 'auction' | 'fixed_price';
  seller_id: string;
  seller: Seller;
  created_at: string;
  updated_at: string;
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
  listing: Listing;
  time_remaining: number;
  ending_soon: boolean;
  is_expired: boolean;
  minutes_remaining: number;
  hours_remaining: number;
  days_remaining: number;
}

interface FilterParams {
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
}

export default function AuctionsPage() {
  // Filter state
  const [filters, setFilters] = useState<FilterParams>({
    page: 1,
    limit: 12,
    status: 'all',
    category: 'all',
    search: '',
    minPrice: undefined,
    maxPrice: undefined,
    endingSoon: false,
    sortBy: 'auction_end',
    sortOrder: 'asc'
  });

  // Auctions state
  const [auctions, setAuctions] = useState<Auction[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Bid modal state
  const [selectedAuction, setSelectedAuction] = useState<Auction | null>(null);
  const [bidAmount, setBidAmount] = useState('');
  const [placingBid, setPlacingBid] = useState(false);
  const [bidError, setBidError] = useState('');
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);

  // Debounce search input
  const [debouncedSearch] = useDebounce(filters.search, 500);

  // Format time remaining for display
  const formatTimeRemaining = (auction: Auction): string => {
    if (auction.days_remaining > 0) {
      return `${auction.days_remaining}d ${auction.hours_remaining}h`;
    } else if (auction.hours_remaining > 0) {
      return `${auction.hours_remaining}h ${auction.minutes_remaining}m`;
    } else {
      return `${auction.minutes_remaining}m`;
    }
  };

  // Format date for display
  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Fetch auctions
  const fetchAuctions = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Prepare API params, converting 'all' to undefined
      const apiParams: any = {
        ...filters,
        search: debouncedSearch || undefined,
        page: filters.page,
        limit: filters.limit,
        status: filters.status === 'all' ? undefined : filters.status,
        category: filters.category === 'all' ? undefined : filters.category,
        minPrice: filters.minPrice,
        maxPrice: filters.maxPrice,
        endingSoon: filters.endingSoon || undefined,
      };
      
      // Clean up undefined values
      Object.keys(apiParams).forEach(key => {
        if (apiParams[key] === undefined || apiParams[key] === '') {
          delete apiParams[key];
        }
      });
      
      const response = await api.getAuctions(apiParams);
      
      // Assuming response structure matches your API
      if (response && Array.isArray(response.auctions)) {
        setAuctions(response.auctions);
        setTotalPages(response.totalPages || Math.ceil(response.auctions.length) || 1);
      } else if (Array.isArray(response)) {
        // Handle case where API returns array directly
        setAuctions(response);
        setTotalPages(Math.ceil(response.length) || 1);
      } else {
        setAuctions(response?.data || []);
        setTotalPages(response?.totalPages || 1);
      }
    } catch (err) {
      setError('Failed to fetch auctions. Please try again.');
      console.error('Error fetching auctions:', err);
    } finally {
      setLoading(false);
    }
  }, [filters, debouncedSearch]);

  // Initial fetch and when filters change
  useEffect(() => {
    fetchAuctions();
  }, [fetchAuctions]);

  // Handle filter changes
  const handleFilterChange = (key: keyof FilterParams, value: any) => {
    setFilters(prev => ({
      ...prev,
      [key]: value,
      page: 1, // Reset to first page when filters change
    }));
  };

  // Handle bid submission
  const handlePlaceBid = async () => {
    if (!selectedAuction) return;
    
    const bid_amount = parseFloat(bidAmount);
    if (isNaN(bid_amount)) {
      setBidError('Please enter a valid number');
      return;
    }
    
    const currentBid = selectedAuction.current_bid > 0 
        ? selectedAuction.current_bid 
        : selectedAuction.starting_price;
  
    const minIncrement = Math.max(currentBid * 0.05, 1); // 5% or $1
    const minBid = currentBid + minIncrement;
    
    if (bid_amount < minBid) {
        setBidError(`Bid must be at least $${minBid.toFixed(2)} (minimum ${minIncrement.toFixed(2)} increment)`);
        return;
    }
    
    if (selectedAuction.reserve_price && bid_amount < selectedAuction.reserve_price) {
      setBidError(`Bid is below reserve price of $${selectedAuction.reserve_price.toFixed(2)}`);
      return;
    }
    
    try {
      setPlacingBid(true);
      setBidError('');
      
      await api.placeBid(selectedAuction.id, bid_amount, 'USD');
      
      // Refresh auctions to update current price
      await fetchAuctions();
      
      // Reset modal
      setSelectedAuction(null);
      setBidAmount('');
      setSelectedImageIndex(0);
      
      // Show success message
      // alert('Bid placed successfully!');
    } catch (err: any) {
      setBidError(err.message || 'Failed to place bid. Please try again.');
    } finally {
      setPlacingBid(false);
    }
  };

  // Reset filters
  const resetFilters = () => {
    setFilters({
      page: 1,
      limit: 12,
      status: 'all',
      category: 'all',
      search: '',
      minPrice: undefined,
      maxPrice: undefined,
      endingSoon: false,
      sortBy: 'auction_end',
      sortOrder: 'asc'
    });
  };

  // Categories from your API response
  const categories = [
    'Electronics',
    'Vehicles',
    'Property',
    'Fashion',
    'Services',
    'Art',
    'Jewelry',
    'Real Estate',
    'Collectibles',
    'Sports',
    'Other'
  ];

  return (
    <div className="min-h-screen bg-gray-50 pt-16">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">ZimMarket Auctions</h1>
          <p className="text-gray-600 mt-2">Bid on unique items from trusted sellers across Zimbabwe</p>
        </div>

        <div className="flex flex-col lg:flex-row gap-6">
          {/* Filters Sidebar */}
          <div className="lg:w-1/4">
            <Card className="sticky top-6">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Filter className="h-5 w-5" />
                  Filters & Sorting
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Search */}
                <div className="space-y-2">
                  <Label htmlFor="search">Search</Label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                    <Input
                      id="search"
                      placeholder="Search auctions..."
                      value={filters.search}
                      onChange={(e) => handleFilterChange('search', e.target.value)}
                      className="pl-10"
                    />
                  </div>
                </div>

                {/* Category */}
                <div className="space-y-2">
                  <Label htmlFor="category">Category</Label>
                  <Select
                    value={filters.category}
                    onValueChange={(value) => handleFilterChange('category', value)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="All categories" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All categories</SelectItem>
                      {categories.map((cat) => (
                        <SelectItem key={cat} value={cat.toLowerCase()}>
                          {cat}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Status */}
                <div className="space-y-2">
                  <Label htmlFor="status">Status</Label>
                  <Select
                    value={filters.status}
                    onValueChange={(value) => handleFilterChange('status', value)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="All statuses" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All statuses</SelectItem>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="upcoming">Upcoming</SelectItem>
                      <SelectItem value="ended">Ended</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Price Range */}
                <div className="space-y-2">
                  <Label>Price Range (USD)</Label>
                  <div className="flex gap-2">
                    <Input
                      placeholder="Min"
                      type="number"
                      value={filters.minPrice || ''}
                      onChange={(e) => handleFilterChange('minPrice', e.target.value ? parseFloat(e.target.value) : undefined)}
                      min="0"
                    />
                    <Input
                      placeholder="Max"
                      type="number"
                      value={filters.maxPrice || ''}
                      onChange={(e) => handleFilterChange('maxPrice', e.target.value ? parseFloat(e.target.value) : undefined)}
                      min="0"
                    />
                  </div>
                </div>

                {/* Ending Soon */}
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="endingSoon"
                    checked={filters.endingSoon}
                    onCheckedChange={(checked) => handleFilterChange('endingSoon', checked)}
                  />
                  <Label htmlFor="endingSoon" className="cursor-pointer">
                    Ending soon (24h)
                  </Label>
                </div>

                {/* Sort */}
                <div className="space-y-2">
                  <Label>Sort by</Label>
                  <Select
                    value={filters.sortBy}
                    onValueChange={(value) => handleFilterChange('sortBy', value)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Sort by" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="auction_end">End date (soonest)</SelectItem>
                      <SelectItem value="current_bid">Current bid</SelectItem>
                      <SelectItem value="starting_price">Starting price</SelectItem>
                      <SelectItem value="bid_count">Bid count</SelectItem>
                      <SelectItem value="time_remaining">Time remaining</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select
                    value={filters.sortOrder}
                    onValueChange={(value: 'asc' | 'desc') => handleFilterChange('sortOrder', value)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Order" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="asc">Ascending</SelectItem>
                      <SelectItem value="desc">Descending</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Reset Filters */}
                <Button
                  variant="outline"
                  onClick={resetFilters}
                  className="w-full mt-4"
                >
                  Reset Filters
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Main Content */}
          <div className="lg:w-3/4">
            {/* Stats Summary */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-gray-500">Active Auctions</p>
                      <p className="text-2xl font-bold">
                        {auctions.filter(a => a.status === 'active').length}
                      </p>
                    </div>
                    <TrendingUp className="h-8 w-8 text-green-500" />
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-gray-500">Total Bids</p>
                      <p className="text-2xl font-bold">
                        {auctions.reduce((sum, auction) => sum + auction.bid_count, 0)}
                      </p>
                    </div>
                    <DollarSign className="h-8 w-8 text-blue-500" />
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-gray-500">Ending Soon</p>
                      <p className="text-2xl font-bold">
                        {auctions.filter(a => a.ending_soon).length}
                      </p>
                    </div>
                    <Clock className="h-8 w-8 text-amber-500" />
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-gray-500">Categories</p>
                      <p className="text-2xl font-bold">
                        {new Set(auctions.map(a => a.listing.category)).size}
                      </p>
                    </div>
                    <ImageIcon className="h-8 w-8 text-purple-500" />
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Loading State */}
            {loading && (
              <div className="flex justify-center items-center h-64">
                <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
                <span className="ml-2 text-gray-600">Loading auctions...</span>
              </div>
            )}

            {/* Error State */}
            {error && !loading && (
              <Card className="border-red-200 bg-red-50">
                <CardContent className="pt-6">
                  <p className="text-red-600">{error}</p>
                  <Button
                    variant="outline"
                    onClick={fetchAuctions}
                    className="mt-4"
                  >
                    Try Again
                  </Button>
                </CardContent>
              </Card>
            )}

            {/* Auctions Grid */}
            {!loading && !error && (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-6">
                  {auctions.map((auction) => (
                    <AuctionCard
                      key={auction.id}
                      auction={auction}
                      onPlaceBid={() => setSelectedAuction(auction)}
                      formatTimeRemaining={formatTimeRemaining}
                      formatDate={formatDate}
                    />
                  ))}
                </div>

                {/* Empty State */}
                {auctions.length === 0 && (
                  <Card className="text-center py-12">
                    <CardContent>
                      <p className="text-gray-500 text-lg">No auctions found matching your criteria</p>
                      <Button
                        variant="outline"
                        onClick={resetFilters}
                        className="mt-4"
                      >
                        Clear filters
                      </Button>
                    </CardContent>
                  </Card>
                )}

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="mt-8">
                    <Pagination>
                      <PaginationContent>
                        <PaginationItem>
                          <PaginationPrevious
                            onClick={() => handleFilterChange('page', Math.max(1, (filters.page || 1) - 1))}
                            className={filters.page === 1 ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                          />
                        </PaginationItem>
                        
                        {[...Array(totalPages)].map((_, i) => (
                          <PaginationItem key={i}>
                            <PaginationLink
                              onClick={() => handleFilterChange('page', i + 1)}
                              isActive={filters.page === i + 1}
                              className="cursor-pointer"
                            >
                              {i + 1}
                            </PaginationLink>
                          </PaginationItem>
                        ))}
                        
                        <PaginationItem>
                          <PaginationNext
                            onClick={() => handleFilterChange('page', Math.min(totalPages, (filters.page || 1) + 1))}
                            className={filters.page === totalPages ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                          />
                        </PaginationItem>
                      </PaginationContent>
                    </Pagination>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Detailed Bid Modal */}
      <Dialog open={!!selectedAuction} onOpenChange={(open) => {
        if (!open) {
          setSelectedAuction(null);
          setSelectedImageIndex(0);
        }
      }}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          {selectedAuction && (
            <>
              <DialogHeader>
                <DialogTitle className="text-2xl">{selectedAuction.listing.title}</DialogTitle>
                <DialogDescription>
                  {selectedAuction.listing.category} • {selectedAuction.listing.condition === 'used' ? 'Used' : 'New'} • {selectedAuction.listing.city}
                </DialogDescription>
              </DialogHeader>
              
              <div className="space-y-6 py-4">
                {/* Image Gallery */}
                {selectedAuction.listing.image_urls && selectedAuction.listing.image_urls.length > 0 && (
                  <div className="space-y-4">
                    <div className="relative h-64 md:h-80 w-full rounded-lg overflow-hidden bg-gray-100">
                      <img
                        src={selectedAuction.listing.image_urls[selectedImageIndex]}
                        alt={selectedAuction.listing.title}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    {selectedAuction.listing.image_urls.length > 1 && (
                      <div className="flex gap-2 overflow-x-auto pb-2">
                        {selectedAuction.listing.image_urls.map((url, index) => (
                          <button
                            key={index}
                            onClick={() => setSelectedImageIndex(index)}
                            className={`shrink-0 w-20 h-20 rounded-md overflow-hidden border-2 ${
                              selectedImageIndex === index ? 'border-blue-500' : 'border-gray-200'
                            }`}
                          >
                            <img
                              src={url}
                              alt={`${selectedAuction.listing.title} - ${index + 1}`}
                              className="w-full h-full object-cover"
                            />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <Separator />

                {/* Auction Details Tabs */}
                <Tabs defaultValue="details">
                  <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="details">Auction Details</TabsTrigger>
                    <TabsTrigger value="seller">Seller Info</TabsTrigger>
                    <TabsTrigger value="bid">Place Bid</TabsTrigger>
                  </TabsList>
                  
                  <TabsContent value="details" className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <h4 className="font-semibold mb-2">Item Details</h4>
                        <div className="space-y-2 text-sm">
                          <div className="flex justify-between">
                            <span className="text-gray-500">Condition:</span>
                            <span className="font-medium capitalize">{selectedAuction.listing.condition}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-500">Location:</span>
                            <span className="font-medium">{selectedAuction.listing.city}, {selectedAuction.listing.suburb}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-500">Listed:</span>
                            <span className="font-medium">{formatDate(selectedAuction.listing.created_at)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-500">Views:</span>
                            <span className="font-medium">{selectedAuction.listing.view_count}</span>
                          </div>
                        </div>
                      </div>
                      
                      <div>
                        <h4 className="font-semibold mb-2">Auction Timeline</h4>
                        <div className="space-y-2 text-sm">
                          <div className="flex justify-between">
                            <span className="text-gray-500">Auction Ends:</span>
                            <span className="font-medium">{formatDate(selectedAuction.auction_end)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-500">Time Remaining:</span>
                            <span className="font-medium text-amber-600">
                              {formatTimeRemaining(selectedAuction)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-500">Starting Price:</span>
                            <span className="font-medium">${selectedAuction.starting_price.toFixed(2)}</span>
                          </div>
                          {selectedAuction.reserve_price && (
                            <div className="flex justify-between">
                              <span className="text-gray-500">Reserve Price:</span>
                              <span className="font-medium">${selectedAuction.reserve_price.toFixed(2)}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                    
                    <div>
                      <h4 className="font-semibold mb-2">Description</h4>
                      <p className="text-gray-700 whitespace-pre-line">{selectedAuction.listing.description}</p>
                    </div>
                  </TabsContent>
                  
                  <TabsContent value="seller" className="space-y-4">
                    <div className="flex items-center gap-4">
                      <Avatar className="h-16 w-16">
                        {selectedAuction.listing.seller.avatar_url ? (
                          <AvatarImage src={selectedAuction.listing.seller.avatar_url} />
                        ) : (
                          <AvatarFallback>
                            {selectedAuction.listing.seller.first_name?.[0]}{selectedAuction.listing.seller.last_name?.[0]}
                          </AvatarFallback>
                        )}
                      </Avatar>
                      <div>
                        <h4 className="font-semibold text-lg">
                          {selectedAuction.listing.seller.first_name} {selectedAuction.listing.seller.last_name}
                          {selectedAuction.listing.seller.verified_status === 'verified' && (
                            <Shield className="inline ml-2 h-4 w-4 text-green-500" />
                          )}
                        </h4>
                        <p className="text-gray-600">@{selectedAuction.listing.seller.username}</p>
                        <p className="text-sm text-gray-500">{selectedAuction.listing.seller.user_type === 'business' 
                          ? selectedAuction.listing.seller.business_name 
                          : 'Individual Seller'}</p>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <h5 className="font-medium mb-2">Contact Information</h5>
                        <div className="space-y-1 text-sm">
                          <div className="flex items-center gap-2">
                            <MapPin className="h-4 w-4 text-gray-400" />
                            <span>{selectedAuction.listing.seller.city || 'Location not specified'}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <User className="h-4 w-4 text-gray-400" />
                            <span>{selectedAuction.listing.seller.phone_number}</span>
                          </div>
                          {selectedAuction.listing.seller.rating && (
                            <div className="flex items-center gap-2">
                              <span className="text-gray-500">Rating:</span>
                              <span className="font-medium">{selectedAuction.listing.seller.rating}/5</span>
                            </div>
                          )}
                        </div>
                      </div>
                      
                      <div>
                        <h5 className="font-medium mb-2">Seller Status</h5>
                        <div className="space-y-1 text-sm">
                          <div className="flex items-center justify-between">
                            <span className="text-gray-500">Verified:</span>
                            <Badge variant={selectedAuction.listing.seller.verified_status === 'verified' ? 'default' : 'secondary'}>
                              {selectedAuction.listing.seller.verified_status}
                            </Badge>
                          </div>
                          {/*<div className="flex items-center justify-between">
                            <span className="text-gray-500">Member since:</span>
                            <span>{new Date(selectedAuction.listing.seller.created_at).getFullYear()}</span>
                          </div>*/}
                          {/*<div className="flex items-center justify-between">
                            <span className="text-gray-500">Last active:</span>
                            <span>{new Date(selectedAuction.listing.seller.last_login).toLocaleDateString()}</span>
                          </div>*/}
                        </div>
                      </div>
                    </div>
                  </TabsContent>
                  
                  <TabsContent value="bid" className="space-y-4">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <Card>
                        <CardContent className="pt-6 text-center">
                          <p className="text-sm text-gray-500">Current Bid</p>
                          <p className="text-2xl font-bold text-green-600">
                            ${selectedAuction.current_bid > 0 ? selectedAuction.current_bid.toFixed(2) : 'No bids yet'}
                          </p>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardContent className="pt-6 text-center">
                          <p className="text-sm text-gray-500">Bid Count</p>
                          <p className="text-2xl font-bold">{selectedAuction.bid_count}</p>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardContent className="pt-6 text-center">
                          <p className="text-sm text-gray-500">Minimum Increment</p>
                          <p className="text-2xl font-bold">
                            ${(() => {
                                const currentBid = selectedAuction.current_bid > 0 
                                ? selectedAuction.current_bid 
                                : selectedAuction.starting_price;
                                return Math.max(currentBid * 0.05, 1).toFixed(2);
                            })()}
                          </p>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardContent className="pt-6 text-center">
                          <p className="text-sm text-gray-500">Next Minimum</p>
                          <p className="text-2xl font-bold">
                            ${(() => {
                                const currentBid = selectedAuction.current_bid > 0 
                                    ? selectedAuction.current_bid 
                                    : selectedAuction.starting_price;
                                const minIncrement = Math.max(currentBid * 0.05, 1);
                                return (currentBid + minIncrement).toFixed(2);
                            })()}
                          </p>
                        </CardContent>
                      </Card>
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="bidAmount">Your Bid Amount (USD)</Label>
                      <Input
                        id="bidAmount"
                        type="number"
                        min={selectedAuction.current_bid > 0 
                          ? selectedAuction.current_bid + selectedAuction.minimum_increment
                          : selectedAuction.starting_price}
                        step="0.01"
                        value={bidAmount}
                        onChange={(e) => {
                          setBidAmount(e.target.value);
                          setBidError('');
                        }}
                        placeholder={`Enter at least $${(selectedAuction.current_bid > 0 
                          ? selectedAuction.current_bid + selectedAuction.minimum_increment
                          : selectedAuction.starting_price).toFixed(2)}`}
                        className="text-lg"
                      />
                      {bidError && (
                        <p className="text-sm text-red-600">{bidError}</p>
                      )}
                      {selectedAuction.reserve_price && (
                        <p className="text-sm text-gray-500 mt-1">
                          Reserve price: ${selectedAuction.reserve_price.toFixed(2)} (hidden from bidders)
                        </p>
                      )}
                    </div>
                    
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                      <h5 className="font-medium text-amber-800 mb-2">Bidding Instructions</h5>
                      <ul className="text-sm text-amber-700 space-y-1">
                        <li>• Enter your maximum bid amount</li>
                        <li>• System will automatically bid on your behalf up to your maximum</li>
                        <li>• You will be notified if you're outbid</li>
                        <li>• Winning bidder must complete payment within 24 hours</li>
                      </ul>
                    </div>
                  </TabsContent>
                </Tabs>
              </div>
              
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => {
                    setSelectedAuction(null);
                    setSelectedImageIndex(0);
                  }}
                  disabled={placingBid}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handlePlaceBid}
                  disabled={placingBid || !bidAmount}
                  className="min-w-32"
                >
                  {placingBid ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Placing Bid...
                    </>
                  ) : (
                    'Place Bid'
                  )}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// Enhanced Auction Card Component
interface AuctionCardProps {
  auction: Auction;
  onPlaceBid: () => void;
  formatTimeRemaining: (auction: Auction) => string;
  formatDate: (dateString: string) => string;
}

function AuctionCard({ auction, onPlaceBid, formatTimeRemaining, formatDate }: AuctionCardProps) {
  const statusColors = {
    active: 'bg-green-100 text-green-800 border-green-200',
    ended: 'bg-gray-100 text-gray-800 border-gray-200',
    upcoming: 'bg-blue-100 text-blue-800 border-blue-200',
  };

  const statusIcons = {
    active: <Clock className="h-3 w-3" />,
    ended: <Calendar className="h-3 w-3" />,
    upcoming: <Calendar className="h-3 w-3" />,
  };

  const conditionColors = {
    new: 'bg-blue-100 text-blue-800',
    used: 'bg-amber-100 text-amber-800',
    refurbished: 'bg-purple-100 text-purple-800',
  };

  return (
    <Card className="overflow-hidden hover:shadow-lg transition-all duration-300 hover:-translate-y-1 border">
      {/* Image Section */}
      <div className="relative h-48 bg-gray-100 overflow-hidden">
        {auction.listing.image_urls && auction.listing.image_urls.length > 0 ? (
          <img
            src={auction.listing.image_urls[0]}
            alt={auction.listing.title}
            className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gray-200">
            <ImageIcon className="h-12 w-12 text-gray-400" />
          </div>
        )}
        
        {/* Status Badge */}
        <div className="absolute top-3 left-3">
          <Badge className={`${statusColors[auction.status]} flex items-center gap-1`}>
            {statusIcons[auction.status]}
            {auction.status.charAt(0).toUpperCase() + auction.status.slice(1)}
          </Badge>
        </div>
        
        {/* Condition Badge */}
        <div className="absolute top-3 right-3">
          <Badge variant="outline" className={conditionColors[auction.listing.condition]}>
            {auction.listing.condition.charAt(0).toUpperCase() + auction.listing.condition.slice(1)}
          </Badge>
        </div>
        
        {/* Image Count Badge */}
        {auction.listing.image_urls && auction.listing.image_urls.length > 1 && (
          <div className="absolute bottom-3 right-3">
            <Badge variant="secondary" className="bg-black/70 text-white hover:bg-black/80">
              {auction.listing.image_urls.length} photos
            </Badge>
          </div>
        )}
        
        {/* Time Remaining Overlay */}
        <div className="absolute bottom-0 left-0 right-0 bg-linear-to-t from-black/70 to-transparent p-3">
          <div className="flex items-center justify-between text-white">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4" />
              <span className="font-semibold">{formatTimeRemaining(auction)}</span>
            </div>
            {auction.ending_soon && (
              <Badge className="bg-red-500 hover:bg-red-600">Ending Soon!</Badge>
            )}
          </div>
        </div>
      </div>
      
      <CardHeader className="pb-3">
        <div className="flex justify-between items-start">
          <div className="space-y-1 flex-1">
            <CardTitle className="line-clamp-1 text-lg">{auction.listing.title}</CardTitle>
            <CardDescription className="flex items-center gap-2">
              <MapPin className="h-3 w-3" />
              {auction.listing.city}, {auction.listing.suburb}
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="pb-3">
        <p className="text-gray-600 line-clamp-2 mb-4 text-sm">{auction.listing.description}</p>
        
        <div className="space-y-3">
          {/* Price and Bid Info */}
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Current Bid</p>
              <p className="text-xl font-bold text-green-600">
                ${auction.current_bid > 0 ? auction.current_bid.toFixed(2) : auction.starting_price.toFixed(2)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm text-gray-500">Starting Price</p>
              <p className="font-medium">${auction.starting_price.toFixed(2)}</p>
            </div>
          </div>
          
          {/* Bid Stats */}
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2">
              <DollarSign className="h-4 w-4 text-gray-400" />
              <span className="text-gray-600">{auction.bid_count} bids</span>
            </div>
            <div className="flex items-center gap-2">
              <User className="h-4 w-4 text-gray-400" />
              <span className="text-gray-600">{auction.listing.seller.username}</span>
              {auction.listing.seller.verified_status === 'verified' && (
                <Shield className="h-3 w-3 text-green-500" />
              )}
            </div>
          </div>
          
          {/* Category and Date */}
          <div className="flex items-center justify-between text-sm text-gray-500">
            <span className="capitalize">{auction.listing.category}</span>
            <span>Ends: {formatDate(auction.auction_end)}</span>
          </div>
        </div>
      </CardContent>
      
      <CardFooter>
        <Button
          onClick={onPlaceBid}
          className="w-full"
          disabled={auction.status !== 'active'}
          variant={auction.status === 'active' ? 'default' : 'outline'}
        >
          {auction.status === 'active' 
            ? `Place Bid (Min: $${(auction.current_bid > 0 
                ? auction.current_bid + auction.minimum_increment
                : auction.starting_price).toFixed(2)})`
            : auction.status === 'ended' 
            ? 'Auction Ended' 
            : 'Starting Soon'}
        </Button>
      </CardFooter>
    </Card>
  );
}