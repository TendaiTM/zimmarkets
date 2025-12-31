// app/listings/create/page.tsx
"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/app/services/api';
import Link from 'next/link';
import { 
  FiPlus, FiUpload, FiX, FiCamera, FiDollarSign, 
  FiClock, FiMapPin, FiTag, FiInfo 
} from 'react-icons/fi';
import { RiAuctionLine } from 'react-icons/ri';
import { MdOutlineDescription } from 'react-icons/md';

interface ListingFormData {
  title: string;
  description: string;
  category: string;
  condition: string;
  price_amount: number;
  price_currency: string;
  listing_type: string;
  auction_end: string;
  city: string;
  suburb: string;
  image_urls: string[];
}

interface Category {
  id: string;
  name: string;
}

export default function CreateListingPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [step, setStep] = useState(1);
  const [categories, setCategories] = useState<any[]>([]);

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: '',
    condition: 'new',
    price_amount: 0,
    price_currency: 'USD',
    listing_type: 'fixed_price',
    auction_end: '',
    city: '',
    suburb: '',
    image_urls: [] as string[],
  });

  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.push('/signin?redirect=/listings/create');
    }
  }, [authLoading, isAuthenticated, router]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
      setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const newFiles = [...imageFiles, ...files];
    
    // Limit to 10 images
    if (newFiles.length > 10) {
      setError('Maximum 10 images allowed');
      return;
    }
    
    setImageFiles(newFiles);
    
    // Create previews
    const newPreviews = files.map(file => URL.createObjectURL(file));
    setImagePreviews(prev => [...prev, ...newPreviews]);
  };

  const removeImage = (index: number) => {
    if (imagePreviews[index]) {
      URL.revokeObjectURL(imagePreviews[index]);
    }
    
    setImageFiles(prev => prev.filter((_, i) => i !== index));
    setImagePreviews(prev => prev.filter((_, i) => i !== index));
  };

  const validateForm = () => {
    if (!formData.title.trim()) {
      setError('Title is required');
      return false;
    }
    if (!formData.category) {
      setError('Category is required');
      return false;
    }
    if (formData.price_amount <= 0) {
      setError('Valid price is required');
      return false;
    }
    if (formData.listing_type === 'auction' && !formData.auction_end) {
      setError('Auction end date is required for auctions');
      return false;
    }
    if (imageFiles.length === 0) {
      setError('At least one image is required');
      return false;
    }
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!validateForm()) {
      return;
    }

    setIsLoading(true);

    try {
        const formDataToSend = new FormData();
      
        formDataToSend.append('title', formData.title);
        formDataToSend.append('description', formData.description);
        formDataToSend.append('category', formData.category);
        formDataToSend.append('condition', formData.condition);
        formDataToSend.append('price_amount', formData.price_amount.toString());
        formDataToSend.append('price_currency', formData.price_currency);
        formDataToSend.append('listing_type', formData.listing_type);
        formDataToSend.append('city', formData.city);
        formDataToSend.append('suburb', formData.suburb);

    if (formData.listing_type === 'auction' && formData.auction_end) {
        formDataToSend.append('auction_end', formData.auction_end);
      }
    
      
      // ✅ CRITICAL: Append image files with field name "images"
      // This must match the @UseInterceptors(FilesInterceptor('images', 10)) in backend
      imageFiles.forEach((file) => {
        formDataToSend.append('images', file);
      });
      const response = await api.createListing(formDataToSend);
      
      setSuccess('Listing created successfully! Redirecting...');
      
      // Clean up image preview URLs
      imagePreviews.forEach(preview => URL.revokeObjectURL(preview));
      
      // Redirect to the new listing page after 2 seconds
      setTimeout(() => {
        router.push(`/listings/${response.id}`);
      }, 2000);

    } catch (err: any) {
      console.error('Failed to create listing:', err);
      setError(err.message || 'Failed to create listing. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const nextStep = () => {
    if (step === 1) {
      if (!formData.title || !formData.category) {
        setError('Please fill in all required fields');
        return;
      }
      setStep(2);
      setError('');
    } else if (step === 2) {
      if (imageFiles.length === 0) {
        setError('Please upload at least one image');
        return;
      }
      setStep(3);
      setError('');
    }
  };

  const prevStep = () => {
    setStep(step - 1);
    setError('');
  };

  useEffect(() => {
    return () => {
      imagePreviews.forEach(preview => {
        if (preview.startsWith('blob:')) {
          URL.revokeObjectURL(preview);
        }
      });
    };
  }, [imagePreviews]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8 text-black">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <nav className="flex items-center text-sm text-gray-600 mb-4">
            <Link href="/dashboard" className="hover:text-blue-600">
              Dashboard
            </Link>
            <span className="mx-2">›</span>
            <span className="text-gray-900 font-medium">Create Listing</span>
          </nav>
          
          <div className="flex items-center justify-between">
            <h1 className="text-3xl font-bold text-gray-900">Create New Listing</h1>
            <div className="text-sm text-gray-600">
              Step {step} of 3
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mb-8">
          <div className="flex items-center">
            {[1, 2, 3].map((stepNum) => (
              <div key={stepNum} className="flex items-center">
                <div
                  className={`h-8 w-8 rounded-full flex items-center justify-center text-sm font-medium ${
                    step >= stepNum
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-200 text-gray-500'
                  }`}
                >
                  {stepNum}
                </div>
                {stepNum < 3 && (
                  <div
                    className={`h-1 w-20 ${
                      step > stepNum ? 'bg-blue-600' : 'bg-gray-200'
                    }`}
                  />
                )}
              </div>
            ))}
          </div>
          <div className="flex justify-between mt-2 text-sm text-gray-500">
            <span>Basic Info</span>
            <span>Photos</span>
            <span>Pricing</span>
          </div>
        </div>

        {/* Error & Success Messages */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
            <div className="flex">
              <div className="shrink-0">
                <FiX className="h-5 w-5 text-red-400" />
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
                <FiInfo className="h-5 w-5 text-green-400" />
              </div>
              <div className="ml-3">
                <p className="text-sm text-green-700">{success}</p>
              </div>
            </div>
          </div>
        )}

        {/* ================ CRITICAL CHANGE: Removed encType from form ================ */}
        <form onSubmit={handleSubmit}>
          {/* Step 1: Basic Information */}
          {step === 1 && (
            <div className="bg-white rounded-lg shadow p-6 mb-6 animate-fade-in">
              <h2 className="text-xl font-semibold text-gray-900 mb-6">Item Information</h2>
              
              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Title *
                  </label>
                  <input
                    type="text"
                    name="title"
                    value={formData.title}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                    placeholder="What are you selling?"
                    maxLength={100}
                  />
                  <p className="mt-1 text-sm text-gray-500">
                    Be specific: Include brand, model, size, color, etc.
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Category *
                  </label>
                  <select
                    name="category"
                    value={formData.category}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="">Select a category</option>
                    <option value="Electronics">Electronics</option>
                    <option value="Vehicles">Vehicles</option>
                    <option value="HouseHoldItems">House Hold Items</option>
                    <option value="Clothing">Apparell</option>
                    <option value="HomeAndGaarden">Home and Garden</option>
                    <option value="services">Services</option>
                    {categories.map(category => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Condition *
                  </label>
                  <div className="grid grid-cols-3 gap-3">
                    {['new', 'used', 'refurbished'].map(condition => (
                      <label
                        key={condition}
                        className={`relative border rounded-lg p-4 cursor-pointer ${
                          formData.condition === condition
                            ? 'border-blue-500 bg-blue-50'
                            : 'border-gray-300'
                        }`}
                      >
                        <input
                          type="radio"
                          name="condition"
                          value={condition}
                          checked={formData.condition === condition}
                          onChange={handleInputChange}
                          className="sr-only"
                        />
                        <div className="text-center">
                          <div className="font-medium capitalize">{condition}</div>
                          <div className="text-sm text-gray-500 mt-1">
                            {condition === 'new' && 'Brand new, never used'}
                            {condition === 'used' && 'Previously owned'}
                            {condition === 'refurbished' && 'Professionally restored'}
                          </div>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Description
                  </label>
                  <textarea
                    name="description"
                    value={formData.description}
                    onChange={handleInputChange}
                    rows={6}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Describe your item in detail. Include specifications, features, and any flaws."
                  />
                  <p className="mt-1 text-sm text-gray-500">
                    Include key details that buyers need to know.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Photos */}
          {step === 2 && (
            <div className="bg-white rounded-lg shadow p-6 mb-6 animate-fade-in">
              <h2 className="text-xl font-semibold text-gray-900 mb-6">Photos</h2>
              
              <div className="space-y-6">
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
                  <FiCamera className="mx-auto h-12 w-12 text-gray-400" />
                  <div className="mt-4">
                    <label className="cursor-pointer inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700">
                      <FiUpload className="mr-2 h-5 w-5" />
                      Upload Photos
                      <input
                        type="file"
                        multiple
                        accept="image/*"
                        onChange={handleImageUpload}
                        className="sr-only"
                      />
                    </label>
                    <p className="mt-2 text-sm text-gray-600">
                      Up to 10 photos. Drag and drop or click to browse.
                    </p>
                    {isLoading && (
                      <p className="mt-2 text-sm text-blue-600">
                        Uploading images... Please wait.
                      </p>
                    )}
                  </div>
                </div>

                {imagePreviews.length > 0 && (
                  <div>
                    <h3 className="text-sm font-medium text-gray-700 mb-3">
                      Uploaded Photos ({imagePreviews.length}/10)
                    </h3>
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                      {imagePreviews.map((preview, index) => (
                        <div key={index} className="relative group">
                          <img
                            src={preview}
                            alt={`Preview ${index + 1}`}
                            className="h-32 w-full object-cover rounded-lg"
                          />
                          <button
                            type="button"
                            onClick={() => removeImage(index)}
                            className="absolute top-2 right-2 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <FiX className="h-4 w-4" />
                          </button>
                          {index === 0 && (
                            <span className="absolute bottom-2 left-2 bg-blue-500 text-white text-xs px-2 py-1 rounded">
                              Primary
                            </span>
                          )}
                        </div>
                      ))}
                      {imagePreviews.length < 10 && (
                        <label className="h-32 border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-blue-500">
                          <FiPlus className="h-8 w-8 text-gray-400" />
                          <span className="mt-2 text-sm text-gray-600">Add more</span>
                          <input
                            type="file"
                            multiple
                            accept="image/*"
                            onChange={handleImageUpload}
                            className="sr-only"
                          />
                        </label>
                      )}
                    </div>
                  </div>
                )}

                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                  <h4 className="text-sm font-medium text-yellow-800 mb-2">📸 Photo Tips</h4>
                  <ul className="text-sm text-yellow-700 space-y-1">
                    <li>• Use natural light for better quality</li>
                    <li>• Take photos from multiple angles</li>
                    <li>• Show any flaws or defects clearly</li>
                    <li>• Include a photo with a size reference</li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Pricing & Details */}
          {step === 3 && (
            <div className="bg-white rounded-lg shadow p-6 mb-6 animate-fade-in">
              <h2 className="text-xl font-semibold text-gray-900 mb-6">Pricing & Details</h2>
              
              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Listing Type *
                  </label>
                  <div className="grid grid-cols-2 gap-4">
                    <label
                      className={`relative border rounded-lg p-4 cursor-pointer ${
                        formData.listing_type === 'fixed_price'
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-gray-300'
                      }`}
                    >
                      <input
                        type="radio"
                        name="listing_type"
                        value="fixed_price"
                        checked={formData.listing_type === 'fixed_price'}
                        onChange={handleInputChange}
                        className="sr-only"
                      />
                      <div className="text-center">
                        <FiDollarSign className="mx-auto h-6 w-6 mb-2" />
                        <div className="font-medium">Fixed Price</div>
                        <div className="text-sm text-gray-500 mt-1">Set your price</div>
                      </div>
                    </label>

                    <label
                      className={`relative border rounded-lg p-4 cursor-pointer ${
                        formData.listing_type === 'auction'
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-gray-300'
                      }`}
                    >
                      <input
                        type="radio"
                        name="listing_type"
                        value="auction"
                        checked={formData.listing_type === 'auction'}
                        onChange={handleInputChange}
                        className="sr-only"
                      />
                      <div className="text-center">
                        <RiAuctionLine className="mx-auto h-6 w-6 mb-2" />
                        <div className="font-medium">Auction</div>
                        <div className="text-sm text-gray-500 mt-1">Start the bidding</div>
                      </div>
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Price *
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <span className="text-gray-500 sm:text-sm">$</span>
                      </div>
                      <input
                        type="number"
                        name="price_amount"
                        value={formData.price_amount}
                        onChange={handleInputChange}
                        min="0"
                        step="0.01"
                        className="pl-7 w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                        placeholder="0.00"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Currency *
                    </label>
                    <select
                      name="price_currency"
                      value={formData.price_currency}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                    >
                      <option value="USD">USD ($)</option>
                      <option value="ZWL">ZWL (Z$)</option>
                    </select>
                  </div>
                </div>

                {formData.listing_type === 'auction' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Auction End Date *
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <FiClock className="h-5 w-5 text-gray-400" />
                      </div>
                      <input
                        type="datetime-local"
                        name="auction_end"
                        value={formData.auction_end}
                        onChange={handleInputChange}
                        min={new Date().toISOString().slice(0, 16)}
                        className="pl-10 w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                      />
                    </div>
                    <p className="mt-1 text-sm text-gray-500">
                      Auctions run for a minimum of 1 day and maximum of 30 days
                    </p>
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    <FiMapPin className="inline mr-2 h-4 w-4" />
                    City
                  </label>
                  <input
                    type="text"
                    name="city"
                    value={formData.city}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                    placeholder="e.g. Gweru"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    <FiMapPin className="inline mr-2 h-4 w-4" />
                    Suburb
                  </label>
                  <input
                    type="text"
                    name="suburb"
                    value={formData.suburb}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                    placeholder="e.g., Mkoba"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Navigation Buttons */}
          <div className="flex justify-between">
            <div>
              {step > 1 && (
                <button
                  type="button"
                  onClick={prevStep}
                  className="px-6 py-3 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
                >
                  ← Back
                </button>
              )}
            </div>

            <div className="space-x-3">
              <Link
                href="/dashboard"
                className="px-6 py-3 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
              >
                Cancel
              </Link>
              
              {step < 3 ? (
                <button
                  type="button"
                  onClick={nextStep}
                  className="px-6 py-3 border border-transparent rounded-lg text-sm font-medium text-white bg-blue-600 hover:bg-blue-700"
                >
                  Continue →
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={isLoading}
                  className="px-6 py-3 border border-transparent rounded-lg text-sm font-medium text-white bg-green-600 hover:bg-green-700 disabled:opacity-50"
                >
                  {isLoading ? (
                    <>
                      <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Creating Listing...
                    </>
                  ) : (
                    'Publish Listing'
                  )}
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
