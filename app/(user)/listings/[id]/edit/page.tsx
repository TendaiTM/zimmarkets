// app/listings/[id]/edit/page.tsx
"use client";

import { useState, useEffect, useRef, ChangeEvent } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/app/services/api';
import Link from 'next/link';
import Image from 'next/image';
import { FiArrowLeft, FiSave, FiTrash2, FiPlus, FiX } from 'react-icons/fi';

// Updated interface to include imagesToDelete
interface UpdateListingPayload {
  title: string;
  description: string;
  price_amount: number;
  price_currency?: string;
  condition: 'new' | 'used' | 'refurbished';
  category: string;
  image_urls?: string[];
  imagesToDelete?: string[]; // Added this
  city?: string | null;
  suburb?: string | null;
  auction_end?: string | null;
  status: 'active' | 'draft' | 'sold' | 'cancelled';
  listing_type: 'fixed_price' | 'auction';
}

interface ListingImage {
  id: string;
  image_url: string;
  is_primary: boolean;
  alt_text?: string;
}

interface ListingData {
  id: string;
  title: string;
  description: string;
  price_amount: number;
  price_currency: string;
  condition: string;
  category: any;
  listing_type: 'auction' | 'fixed_price';
  status: 'active' | 'sold' | 'expired' | 'cancelled' | 'draft';
  view_count: number;
  created_at: string;
  updated_at: string;
  auction_end?: string;
  city?: string;
  suburb?: string;
  seller: {
    id: string;
    username: string;
    avatar_url?: string;
    rating?: number;
    verified_status?: string;
    member_since?: string;
  };
  images: ListingImage[];
}

interface FormState extends Omit<UpdateListingPayload, 'price_amount' | 'image_urls' | 'imagesToDelete'> {
  price_amount: string;
}

export default function EditListingPage() {
  const params = useParams();
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const listingId = params.id as string;
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [formState, setFormState] = useState<FormState>({
    title: '',
    description: '',
    price_amount: '',
    price_currency: 'USD',
    condition: 'new',
    category: '',
    city: '',
    suburb: '',
    auction_end: '',
    status: 'active',
    listing_type: 'fixed_price',
  });

  // State for managing images
  const [existingImages, setExistingImages] = useState<ListingImage[]>([]);
  const [newImages, setNewImages] = useState<File[]>([]);
  const [newImagePreviews, setNewImagePreviews] = useState<string[]>([]);
  const [imagesToDelete, setImagesToDelete] = useState<string[]>([]); // Store image URLs to delete

  useEffect(() => {
    if (!isAuthenticated) {
      router.push(`/signin?redirect=/listings/${listingId}/edit`);
      return;
    }
    fetchListing();
  }, [listingId, isAuthenticated, router]);

  const fetchListing = async () => {
    try {
      setIsLoading(true);
      const listing = await api.getListing(listingId);

      console.log('Fetched listing data:', listing.images);

      // Set existing images
      if (listing.images && Array.isArray(listing.images)) {
        setExistingImages(listing.images as ListingImage[]);
      }

      const apiPayload: FormState = {
        title: listing.title || '',
        description: listing.description || '',
        price_amount: listing.price_amount?.toString() || '',
        price_currency: listing.price_currency || 'USD',
        condition: listing.condition || 'new',
        category: listing.category || '',
        status: listing.status || 'active',
        listing_type: listing.listing_type || 'fixed_price',
        city: listing.city || '',
        suburb: listing.suburb || '',
        auction_end: listing.auction_end 
          ? new Date(listing.auction_end).toISOString().slice(0, 16)
          : '',
      };

      setFormState(apiPayload);

    } catch (error) {
      console.error('Failed to fetch listing:', error);
      setError('Failed to load listing');
    } finally {
      setIsLoading(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormState(prev => ({ ...prev, [name]: value }));
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    
    const files = Array.from(e.target.files);
    const validImages = files.filter(file => {
      if (!file.type.startsWith('image/')) {
        alert(`File ${file.name} is not an image`);
        return false;
      }
      
      // Check file size (5MB limit)
      const maxSize = 5 * 1024 * 1024;
      if (file.size > maxSize) {
        alert(`Image ${file.name} exceeds 5MB size limit`);
        return false;
      }
      
      return true;
    });
    
    // Add new files to state
    setNewImages(prev => [...prev, ...validImages]);
    
    // Create previews for new files
    const newPreviews = validImages.map(file => URL.createObjectURL(file));
    setNewImagePreviews(prev => [...prev, ...newPreviews]);
    
    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const removeNewImage = (index: number) => {
    setNewImages(prev => prev.filter((_, i) => i !== index));
    setNewImagePreviews(prev => {
      // Revoke object URL to prevent memory leaks
      URL.revokeObjectURL(prev[index]);
      return prev.filter((_, i) => i !== index);
    });
  };

  // FIXED: Changed to use image URL instead of image ID
  const markExistingImageForDeletion = (imageUrl: string) => {
    setImagesToDelete(prev => [...prev, imageUrl]);
    setExistingImages(prev => prev.filter(img => img.image_url !== imageUrl));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!formState.title.trim()) {
      setError('Title is required');
      return;
    }

    if (!formState.price_amount || parseFloat(formState.price_amount) <= 0) {
      setError('Valid price is required');
      return;
    }

    if (!formState.category) {
      setError('Category is required');
      return;
    }

    if (formState.listing_type === 'auction' && !formState.auction_end) {
      setError('Auction end date is required for auction listings');
      return;
    }

    setIsSaving(true);

    try {
      // Prepare the update payload
      const apiPayload: UpdateListingPayload = {
        title: formState.title,
        description: formState.description,
        price_amount: parseFloat(formState.price_amount),
        price_currency: formState.price_currency,
        condition: formState.condition,
        category: formState.category,
        status: formState.status,
        listing_type: formState.listing_type,
        imagesToDelete: imagesToDelete,
        image_urls: existingImages.map(img => img.image_url),
        city: formState.city,
        suburb: formState.suburb,
        auction_end: formState.auction_end 
          ? new Date(formState.auction_end).toISOString()
          : null,
      };

      console.log('Updating listing with payload:', apiPayload);
      console.log('Images to delete:', imagesToDelete);
      console.log('Existing images after deletion:', existingImages);
      console.log('New images to upload:', newImages.length);

      // IMPORTANT: Since your API doesn't accept files in the JSON body,
      // we need to handle file uploads separately first, then update the listing
      if (newImages.length > 0) {
        // You need to implement file upload first, get the URLs, then update
        // For now, I'll show a message - you'll need to implement file upload
        setError('File upload needs to be implemented separately. Please use image URLs instead.');
        setIsSaving(false);
        return;
      }

      // Call the update API with JSON payload
      await api.updateListing(listingId, apiPayload);
      
      setSuccess('Listing updated successfully!');
      
      setTimeout(() => {
        router.push(`/listings/${listingId}`);
      }, 1500);

    } catch (err: any) {
      console.error('Failed to update listing:', err);
      setError(err.message || 'Failed to update listing');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (confirm('Are you sure you want to delete this listing? This action cannot be undone.')) {
      try {
        await api.deleteListing(listingId);
        setSuccess('Listing deleted successfully!');
        setTimeout(() => {
          router.push('/listings');
        }, 1500);
      } catch (err: any) {
        setError(err.message || 'Failed to delete listing');
      }
    }
  };

  // If you need to upload files, you should create a separate upload function
  // and update the API to support multipart/form-data
  const handleFileUpload = async (files: File[]) => {
    // This is a placeholder - you need to implement file upload
    // and get back the URLs, then add them to existingImages
    const uploadedUrls: string[] = [];
    
    // For each file, upload it and get the URL
    for (const file of files) {
      try {
        // You'll need to implement this upload function
        // const url = await uploadFile(file);
        // uploadedUrls.push(url);
      } catch (error) {
        console.error('Failed to upload file:', error);
        throw error;
      }
    }
    
    return uploadedUrls;
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <Link
              href={`/listings/${listingId}`}
              className="inline-flex items-center text-sm text-gray-600 hover:text-blue-600"
            >
              <FiArrowLeft className="mr-2 h-4 w-4" />
              Back to Listing
            </Link>
          </div>
          
          <h1 className="text-3xl font-bold text-gray-900">Edit Listing</h1>
          <p className="text-gray-600 mt-2">
            Make changes to your listing
          </p>
        </div>

        {/* Error & Success Messages */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
            <div className="flex">
              <div className="shrink-0">
                <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm text-red-700">{error}</p>
              </div>
            </div>
          </div>
        )}

        {success && (
          <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg">
            <div className="flex">
              <div className="shrink-0">
                <svg className="h-5 w-5 text-green-400" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm text-green-700">{success}</p>
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="bg-white rounded-lg shadow p-6 mb-6">
            <div className="space-y-6">
              {/* Existing Images Section */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Current Images
                </label>
                {existingImages.length === 0 ? (
                  <p className="text-gray-500 text-sm">No images uploaded yet.</p>
                ) : (
                  <div className="grid grid-cols-3 gap-4 mb-4">
                    {existingImages.map((image, index) => (
                      <div key={image.id} className="relative group">
                        <Image
                          src={image.image_url}
                          alt={image.alt_text || `Image ${index + 1}`}
                          width={200}
                          height={200}
                          className="w-full h-32 object-cover rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() => markExistingImageForDeletion(image.image_url)}
                          className="absolute top-2 right-2 bg-red-600 text-white p-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <FiX className="h-4 w-4" />
                        </button>
                        {imagesToDelete.includes(image.image_url) && (
                          <div className="absolute inset-0 bg-red-500 bg-opacity-50 flex items-center justify-center rounded-lg">
                            <span className="text-white font-medium">Will be deleted</span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                {imagesToDelete.length > 0 && (
                  <p className="text-sm text-gray-500 mt-2">
                    {imagesToDelete.length} image(s) marked for deletion. Click "Save Changes" to confirm.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Title *
                </label>
                <input
                  type="text"
                  name="title"
                  value={formState.title}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Description
                </label>
                <textarea
                  name="description"
                  value={formState.description}
                  onChange={handleInputChange}
                  rows={6}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Price *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <span className="text-gray-500 sm:text-sm">
                        {formState.price_currency === 'USD' ? '$' : formState.price_currency}
                      </span>
                    </div>
                    <input
                      type="number"
                      name="price_amount"
                      value={formState.price_amount}
                      onChange={handleInputChange}
                      min="0"
                      step="0.01"
                      className="pl-7 w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Currency
                  </label>
                  <select
                    name="price_currency"
                    value={formState.price_currency}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="USD">USD</option>
                    <option value="ZWL">ZWL</option>
                  </select>
                </div>
              </div>

              {/* Category and Condition */}
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Category *
                  </label>
                  <select
                    name="category"
                    value={formState.category}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                    required
                  >
                    <option value="">Select a category</option>
                    <option value="Electronics">Electronics</option>
                    <option value="Vehicles">Vehicles</option>
                    <option value="HouseHoldItems">House Hold Items</option>
                    <option value="Clothing">Apparell</option>
                    <option value="HomeAndGaarden">Home and Garden</option>
                    <option value="services">Services</option>
                    </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Condition
                  </label>
                  <select
                    name="condition"
                    value={formState.condition}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="new">New</option>
                    <option value="used">Used</option>
                    <option value="refurbished">Refurbished</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Listing Type
                  </label>
                  <select
                    name="listing_type"
                    value={formState.listing_type}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="fixed_price">Fixed Price</option>
                    <option value="auction">Auction</option>
                  </select>
                </div>

                {formState.listing_type === 'auction' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Auction End *
                    </label>
                    <input
                      type="datetime-local"
                      name="auction_end"
                      value={formState.auction_end || ''}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                      required={formState.listing_type === 'auction'}
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  City
                </label>
                <input
                  type='text'
                  name='city'
                  value={formState.city || ''}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Gweru"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Suburb
                </label>
                <input
                  type='suburb'
                  name='suburb'
                  value={formState.suburb || ''}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Mkoba"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Status
                </label>
                <select
                  name="status"
                  value={formState.status}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="active">Active</option>
                  <option value="draft">Draft</option>
                  <option value="sold">Sold</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
            </div>
          </div>

          <div className="flex justify-between">
            <button
              type="button"
              onClick={() => router.push(`/listings/${listingId}`)}
              className="px-6 py-3 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
            >
              Cancel
            </button>

            <div className="space-x-3">
              <button
                type="button"
                onClick={handleDelete}
                className="px-6 py-3 border border-red-300 rounded-lg text-sm font-medium text-red-700 bg-white hover:bg-red-50"
              >
                <FiTrash2 className="inline mr-2 h-4 w-4" />
                Delete Listing
              </button>

              <button
                type="submit"
                disabled={isSaving}
                className="px-6 py-3 border border-transparent rounded-lg text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50"
              >
                <FiSave className="inline mr-2 h-4 w-4" />
                {isSaving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}