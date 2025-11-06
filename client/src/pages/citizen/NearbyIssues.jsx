import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import * as api from '../../api/complaints';
import { useAuth } from '../../context/AuthContext';
import { Loader2, MapPin, Search, PlusCircle, XCircle, Tag, CheckCircle, Image as ImageIcon, MessageSquare, Globe, X } from 'lucide-react';

// Mapping categories for filter options
const CATEGORIES = [
    "All", "Pothole", "Illegal Dumping/Garbage", "Water Leak/Pipe Burst", "Street Light Outage",
    "Damaged/Missing Road Signage", "Park/Playground Maintenance Issue", 
    "Malfunctioning Traffic Light", "Broken/Damaged Sidewalk/Curb", "Other Unlisted City Issue"
];

// Status options for the filter
const STATUS_OPTIONS = ["All", "In Progress", "Resolved", "Verified Complete", "Rejected"];

// DISTANCE OPTIONS (Consistent with SubmitComplaint)
const DISTANCE_OPTIONS = [
    { value: 0.05, label: '50 meters (Default)' }, // 50m
    { value: 0.1, label: '100 meters' }, // 100m
    { value: 0.2, label: '200 meters' }, // 200m
    { value: 0.5, label: '500 meters' }, // 500m
    { value: 1, label: '1000 meters (1 km)' }, // 1km
];

// Helper Component: Complaint Status Badge
const ComplaintStatusBadge = ({ status }) => {
    const statusClasses = {
        Registered: 'bg-yellow-100 text-yellow-800 border-yellow-500',
        'In Progress': 'bg-blue-100 text-blue-800 border-blue-500',
        Resolved: 'bg-green-100 text-green-800 border-green-500',
        Rejected: 'bg-red-100 text-red-800 border-red-500',
        'Verified Complete': 'bg-purple-100 text-purple-800 border-purple-500',
    };
    return (
        <span className={`px-2 py-0.5 text-xs font-semibold rounded-full border ${statusClasses[status] || 'bg-gray-100 text-gray-800 border-gray-500'}`}>
            {status}
        </span>
    );
};

// 🚨 Issue Detail Modal (Used by NearbyIssues.jsx)
const IssueDetailModal = ({ isOpen, onClose, issue }) => {
    if (!isOpen || !issue) return null;

    return (
        <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 p-4 overflow-y-auto">
            <div className="bg-white p-6 rounded-xl shadow-2xl w-full max-w-sm sm:max-w-lg my-8">
                <div className="flex justify-between items-start mb-6 border-b pb-4">
                    <h3 className="text-2xl font-bold text-gray-900 truncate pr-4">Issue Details: {issue.title}</h3>
                    <button onClick={onClose} className="p-1">
                        <X className='h-6 w-6 text-gray-400 hover:text-gray-600' />
                    </button>
                </div>

                <div className="space-y-6">
                    {/* Status and Category */}
                    <div className="flex justify-between items-center bg-gray-50 p-3 rounded-lg border">
                        <div>
                            <p className="text-sm text-gray-500">Category</p>
                            <p className="font-semibold text-gray-800 flex items-center mt-1">
                                <Tag className='h-4 w-4 mr-2 text-red-500'/> {issue.category}
                            </p>
                        </div>
                        <div className="text-right">
                            <p className="text-sm text-gray-500">Current Status</p>
                            <div className="mt-1">
                                <ComplaintStatusBadge status={issue.status} />
                            </div>
                        </div>
                    </div>

                    {/* Image Evidence */}
                    <div className='border-t pt-4'>
                        <h4 className='text-lg font-bold text-gray-700 mb-3 flex items-center'>
                            <ImageIcon className='h-5 w-5 mr-2 text-blue-600'/> Photo Evidence
                        </h4>
                        <img 
                            src={issue.image} 
                            alt={issue.title} 
                            className="w-full max-h-80 object-cover rounded-lg shadow-md border"
                            onError={(e) => { 
                                e.target.onerror = null; 
                                e.target.src = "https://placehold.co/400x200/FEE2E2/B91C1C?text=Image+Unavailable"; 
                            }}
                        />
                        <a 
                            href={issue.image} 
                            target="_blank" 
                            rel="noopener noreferrer" 
                            className="text-sm font-medium text-blue-600 hover:underline mt-2 inline-block"
                        >
                            Open full image
                        </a>
                    </div>

                    {/* Description */}
                    <div className='border-t pt-4'>
                        <h4 className='text-lg font-bold text-gray-700 mb-2 flex items-center'>
                            <MessageSquare className='h-5 w-5 mr-2 text-blue-600'/> Full Description
                        </h4>
                        <div className='p-3 bg-gray-50 rounded-lg max-h-40 overflow-y-auto border'>
                            <p className="whitespace-pre-wrap text-gray-800 text-sm">{issue.description}</p>
                        </div>
                    </div>

                    {/* Location */}
                    <div className='border-t pt-4'>
                        <h4 className='text-lg font-bold text-gray-700 mb-2 flex items-center'>
                            <MapPin className='h-5 w-5 mr-2 text-red-600'/> Location Reported
                        </h4>
                        <p className='text-sm text-gray-600'>Address/Landmark: <span className='font-medium'>{issue.location?.address || 'N/A'}</span></p>
                        <p className='text-xs text-gray-500'>
                            Coords: Lat {issue.location?.latitude?.toFixed(4)}, Lon {issue.location?.longitude?.toFixed(4)}
                        </p>
                        <p className='text-xs text-gray-400 mt-2'>Reported by: {issue.citizen?.name || 'Anonymous'}</p>
                    </div>

                </div>

                <button onClick={onClose} className="mt-6 w-full py-3 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700 transition duration-300">
                    Close Details
                </button>
            </div>
        </div>
    );
};

const NearbyIssues = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    
    // Core States
    const [nearbyComplaints, setNearbyComplaints] = useState([]);
    const [location, setLocation] = useState(null); // { lat, lon }
    
    // UI/Loading States
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [locationLoading, setLocationLoading] = useState(true);

    // Filter States
    const [maxDistance, setMaxDistance] = useState(DISTANCE_OPTIONS[0].value); // Default 50m
    const [categoryFilter, setCategoryFilter] = useState('All');
    const [statusFilter, setStatusFilter] = useState('All');

    // Modal State
    const [detailModal, setDetailModal] = useState({ isOpen: false, issue: null });


    // 1. Fetch User Location (on mount)
    const fetchUserLocation = useCallback(() => {
        setLocationLoading(true);
        setError(null);
        if (!navigator.geolocation) {
            setLocationLoading(false);
            setError('Geolocation is not supported by your browser.');
            return;
        }

        navigator.geolocation.getCurrentPosition(
            (position) => {
                const newLoc = {
                    lat: position.coords.latitude,
                    lon: position.coords.longitude
                };
                setLocation(newLoc);
                setLocationLoading(false);
            },
            (err) => {
                setLocationLoading(false);
                if (err.code === 1) {
                    setError('Access to location was denied. Please allow location access to see nearby issues.');
                } else {
                    setError('Failed to fetch location. Please check your settings.');
                }
                console.error("Geolocation Error:", err);
            },
            { enableHighAccuracy: true, timeout: 5000, maximumAge: 0 }
        );
    }, []);

    // 2. Fetch Nearby Complaints (when location or filters change)
    const fetchNearbyComplaints = useCallback(async (currentLat, currentLon) => {
        if (!currentLat || !currentLon) return;

        setLoading(true);
        setError(null);
        
        try {
            const response = await api.getNearbyComplaints(
                currentLat, 
                currentLon, 
                maxDistance, 
                statusFilter === 'All' ? undefined : statusFilter, 
                categoryFilter === 'All' ? undefined : categoryFilter 
            );

            // 🚨 CRITICAL FIX: Robust filtering out of the current user's own complaints 🚨
            const filteredResults = response.complaints.filter(c => {
                // Check if citizen field is populated object (c.citizen._id) or just an ID string (c.citizen)
                const complaintOwnerId = c.citizen?._id || c.citizen;
                return complaintOwnerId?.toString() !== user?.id;
            });
            
            setNearbyComplaints(filteredResults);
        } catch (err) {
            console.error('Error fetching nearby complaints:', err);
            setError(err.response?.data?.message || 'Failed to load community issues. Check server connection.');
            setNearbyComplaints([]);
        } finally {
            setLoading(false);
        }
    }, [maxDistance, statusFilter, categoryFilter, user]);

    // Effect to run location fetching once, and to trigger complaint fetch when location is ready
    useEffect(() => {
        fetchUserLocation();
    }, [fetchUserLocation]);

    // Effect to refetch complaints whenever location or filters change
    useEffect(() => {
        if (location) {
            fetchNearbyComplaints(location.lat, location.lon);
        }
    }, [location, fetchNearbyComplaints]);


    const handleFilterChange = (filterType, value) => {
        setError(null); 

        if (filterType === 'distance') setMaxDistance(value);
        if (filterType === 'category') setCategoryFilter(value);
        if (filterType === 'status') setStatusFilter(value);
    };

    const handleReportNew = () => {
        navigate('/citizen/submit-complaint');
    };

    const handleOpenDetailModal = (issue) => {
        setDetailModal({ isOpen: true, issue });
    };

    const handleCloseDetailModal = () => {
        setDetailModal({ isOpen: false, issue: null });
    };
    
    // Render logic for a single complaint card
    const ComplaintCard = ({ complaint }) => (
        <div className="bg-white p-4 rounded-xl shadow-md border-l-4 border-red-500 space-y-2">
            <div className='flex justify-between items-start'>
                <h4 className="text-lg font-bold text-gray-900 truncate pr-2 max-w-[80%]">{complaint.title}</h4>
                <ComplaintStatusBadge status={complaint.status} />
            </div>
            <p className="text-xs text-gray-500 flex items-center">
                <Tag className='h-3 w-3 mr-1'/> {complaint.category}
            </p>
            <p className="text-sm text-gray-600 line-clamp-2">{complaint.description}</p>
            <div className='flex items-center text-xs text-gray-500'>
                <MapPin className='h-4 w-4 mr-1 text-red-500'/>
                {complaint.location?.address || `Lat: ${complaint.location?.latitude?.toFixed(4)}, Lon: ${complaint.location?.longitude?.toFixed(4)}`}
            </div>
            <p className="text-xs text-gray-400">Reported by: {complaint.citizen?.name || 'Another Citizen'}</p>

            <button
                onClick={() => handleOpenDetailModal(complaint)}
                className="mt-2 w-full flex items-center justify-center px-3 py-1.5 bg-blue-100 text-blue-700 font-semibold rounded-lg hover:bg-blue-200 transition text-sm"
            >
                <Search className='h-4 w-4 mr-2'/> View Full Issue
            </button>
        </div>
    );


    return (
        <div className="max-w-7xl mx-auto p-4 sm:p-8 my-5 sm:my-10">
            <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-900 mb-2 flex items-center">
                <Globe className='h-8 w-8 mr-3 text-red-600'/> Nearby Issue Tracker
            </h1>
            <p className="text-gray-600 mb-8">
                View open issues reported by other citizens near your current location.
            </p>

            {/* Location Status Card */}
            <div className="bg-gray-100 p-4 rounded-xl shadow-inner mb-8 border border-gray-300">
                <h3 className="text-lg font-bold text-gray-700 flex items-center mb-2">
                    <MapPin className='h-5 w-5 mr-2 text-red-600'/> Your Location
                </h3>
                {locationLoading && (
                    <p className="text-sm text-blue-600 flex items-center"><Loader2 className="animate-spin h-4 w-4 mr-2" /> Fetching precise coordinates...</p>
                )}
                {error && (
                    <p className="text-sm text-red-600 flex items-center"><XCircle className="h-4 w-4 mr-2" /> {error}</p>
                )}
                {location && (
                    <p className="text-sm text-gray-700">
                        Coordinates: Lat {location.lat.toFixed(4)}, Lon {location.lon.toFixed(4)}
                        <button onClick={fetchUserLocation} disabled={loading || locationLoading} className='ml-4 text-blue-600 hover:text-blue-800 text-xs font-medium'>
                            (Re-capture)
                        </button>
                    </p>
                )}
                {!location && !locationLoading && !error && (
                    <p className='text-sm text-gray-500'>Click 'Re-capture' to attempt fetching your location again.</p>
                )}
            </div>

            {/* Filter and Action Bar */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-4 bg-white rounded-xl shadow-lg mb-8">
                
                {/* Filters */}
                <div className='flex flex-wrap gap-3 items-center'>
                    <label className='text-sm font-medium text-gray-700'>Filter by:</label>
                    <select
                        value={maxDistance}
                        onChange={(e) => handleFilterChange('distance', Number(e.target.value))}
                        disabled={loading || locationLoading || !location}
                        className="p-2 border border-gray-300 rounded-lg text-sm bg-white"
                    >
                        {DISTANCE_OPTIONS.map(d => (
                            <option key={d.value} value={d.value}>{d.label}</option>
                        ))}
                    </select>

                    <select
                        value={categoryFilter}
                        onChange={(e) => handleFilterChange('category', e.target.value)}
                        disabled={loading || locationLoading || !location}
                        className="p-2 border border-gray-300 rounded-lg text-sm bg-white"
                    >
                        {CATEGORIES.map(cat => (
                            <option key={cat} value={cat}>{cat}</option>
                        ))}
                    </select>

                    <select
                        value={statusFilter}
                        onChange={(e) => handleFilterChange('status', e.target.value)}
                        disabled={loading || locationLoading || !location}
                        className="p-2 border border-gray-300 rounded-lg text-sm bg-white"
                    >
                        {STATUS_OPTIONS.map(s => (
                            <option key={s} value={s}>{s}</option>
                        ))}
                    </select>
                </div>

                {/* Report New Button */}
                <button
                    onClick={handleReportNew}
                    className="flex items-center justify-center lg:w-auto px-6 py-3 bg-green-600 text-white font-bold rounded-lg shadow-md hover:bg-green-700 transition duration-300 text-base flex-shrink-0 disabled:bg-gray-400"
                    disabled={loading}
                >
                    <PlusCircle className='h-5 w-5 mr-2' /> Report New Issue
                </button>
            </div>


            {/* Display Area */}
            <h3 className="text-2xl font-bold text-gray-800 mb-4 border-b pb-2">
                Nearby Issues ({nearbyComplaints.length})
            </h3>
            
            {loading && (
                <div className="text-center py-10 text-xl text-gray-700 flex items-center justify-center">
                    <Loader2 className="animate-spin h-8 w-8 text-blue-500 mr-3" /> Fetching issues in a {maxDistance}km radius...
                </div>
            )}

            {!loading && !locationLoading && location && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {nearbyComplaints.length > 0 ? (
                        nearbyComplaints.map(complaint => (
                            <ComplaintCard key={complaint._id} complaint={complaint} />
                        ))
                    ) : (
                        <div className="md:col-span-2 lg:col-span-3 p-10 text-center bg-gray-50 border border-dashed rounded-xl">
                            <CheckCircle className='h-10 w-10 text-green-500 mx-auto mb-3'/>
                            <p className="text-lg font-semibold text-gray-700">No issues found within a {maxDistance} km radius</p>
                            <p className="text-gray-500 mt-2">
                                Great news! No other citizens have reported issues matching your filter criteria near your current location. 
                            </p>
                            <button
                                onClick={handleReportNew}
                                className="mt-4 px-4 py-2 bg-red-600 text-white font-bold rounded-lg hover:bg-red-700 transition"
                            >
                                Report This Problem Yourself
                            </button>
                        </div>
                    )}
                </div>
            )}

            {/* Handle Edge Cases: No Location (Error handled by `error` state) or Auth */}
            {!user && (
                <div className="text-center py-10 bg-red-50 border border-red-300 rounded-xl">
                    <h3 className='text-xl font-bold text-red-700'>Authentication Required</h3>
                    <p className='text-gray-600'>Please log in to use the Community Issue Tracker.</p>
                </div>
            )}

            {/* Render Detail Modal */}
            <IssueDetailModal 
                isOpen={detailModal.isOpen}
                onClose={handleCloseDetailModal}
                issue={detailModal.issue}
            />
        </div>
    );
};

export default NearbyIssues;