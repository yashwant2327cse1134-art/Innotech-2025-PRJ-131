import React, { useState, useRef, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import * as api from '../../api/complaints';    
import { useAuth } from '../../context/AuthContext';    
import { MapPin, Image as ImageIcon, Send, Loader2, Camera, X, CheckCircle, Tag, MessageSquare, Search, ChevronRight, Zap } from 'lucide-react';

// --- FETCH ENV VARIABLES ---
const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
const GEMINI_API_BASE_URL = import.meta.env.VITE_GEMINI_API_BASE_URL;
// --- END FETCH ENV VARIABLES ---


// --- GEMINI API HELPERS ---
const fileToBase64 = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
        resolve(reader.result.split(',')[1]); 
    };
    reader.onerror = (error) => reject(error);
});

const exponentialBackoffFetch = async (url, options, retries = 3) => {
    for (let i = 0; i < retries; i++) {
        try {
            const response = await fetch(url, options);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            return response;
        } catch (error) {
            if (i === retries - 1) {
                throw error;
            }
            const delay = Math.pow(2, i) * 1000;
            await new Promise(resolve => setTimeout(resolve, delay));
        }
    }
};
// --- END GEMINI API HELPERS ---


// --- HELPER COMPONENTS ---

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

                    <div className='border-t pt-4'>
                        <h4 className='text-lg font-bold text-gray-700 mb-2 flex items-center'>
                            <MessageSquare className='h-5 w-5 mr-2 text-blue-600'/> Full Description
                        </h4>
                        <div className='p-3 bg-gray-50 rounded-lg max-h-40 overflow-y-auto border'>
                            <p className="whitespace-pre-wrap text-gray-800 text-sm">{issue.description}</p>
                        </div>
                    </div>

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


const IssueCard = ({ issue, onOpenDetail }) => (
    <div className="bg-white p-4 rounded-xl shadow-lg border-l-4 border-red-500 space-y-2">
        <div className='flex justify-between items-start'>
            <h4 className="text-lg font-bold text-gray-900 truncate pr-2 max-w-[70%]">{issue.title}</h4>
            <ComplaintStatusBadge status={issue.status} />
        </div>
        <p className="text-sm text-gray-600 line-clamp-2">{issue.description}</p>
        <button
            onClick={() => onOpenDetail(issue)} 
            className="mt-2 w-full flex items-center justify-center px-3 py-1.5 bg-blue-100 text-blue-700 font-semibold rounded-lg hover:bg-blue-200 transition text-sm"
        >
            <Search className='h-4 w-4 mr-2'/> View Issue Details
        </button>
    </div>
);


// --- MAIN COMPONENT ---

const SubmitComplaint = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const fileInputRef = useRef(null);

    const [formData, setFormData] = useState({
        title: '',
        description: '',
        category: 'Pothole',
        complaintImage: null,
        latitude: null,
        longitude: null,
        address: ''
    });

    const [nearbyIssues, setNearbyIssues] = useState([]);
    const [currentLocation, setCurrentLocation] = useState(null);
    const [step, setStep] = useState(1);

    const [loading, setLoading] = useState(false);
    const [locationLoading, setLocationLoading] = useState(true);
    const [aiLoading, setAiLoading] = useState(false);
    const [error, setError] = useState(null);
    const [success, setSuccess] = useState(null);
    const [useCamera, setUseCamera] = useState(false);

    const DISTANCE_OPTIONS = [
        { value: 0.05, label: '50 meters (Default)' },
        { value: 0.1, label: '100 meters' },
        { value: 0.2, label: '200 meters' },
        { value: 0.5, label: '500 meters' },
        { value: 1, label: '1000 meters (1 km)' },
    ];
    const [searchDistance, setSearchDistance] = useState(DISTANCE_OPTIONS[0].value);
    const [categoryFilter, setCategoryFilter] = useState('All');
    
    const [detailModal, setDetailModal] = useState({ isOpen: false, issue: null });


    const CATEGORIES = [
        "Pothole", "Illegal Dumping/Garbage", "Water Leak/Pipe Burst", "Street Light Outage",
        "Damaged/Missing Road Signage", "Park/Playground Maintenance Issue",    
        "Malfunctioning Traffic Light", "General Road Hazard (Oil Spill, Debris)",
        "Fallen/Hazardous Tree or Branch", "Excessive Noise/Public Disturbance",
        "Broken/Damaged Sidewalk/Curb", "Stray/Dangerous Animals (Animal Control)",
        "Sewer/Drainage Backup", "Non-Emergency Public Safety Concern",
        "Encampment/Homelessness Concern", "Issue with Public Building/Property",
        "Other Unlisted City Issue"
    ];


    const fetchUserLocation = useCallback((forceSearch = false) => {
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
                setCurrentLocation(newLoc);
                setFormData(prev => ({  
                    ...prev,    
                    latitude: newLoc.lat,   
                    longitude: newLoc.lon   
                }));

                setLocationLoading(false);
                if (step === 1 || forceSearch) {
                    performNearbySearch(newLoc.lat, newLoc.lon, searchDistance, categoryFilter);
                }
            },
            (err) => {
                setLocationLoading(false);
                if (err.code === 1) {
                    setError('Access to location was denied. Please allow location access.');
                } else {
                    setError('Failed to fetch location. Please check your settings.');
                }
                console.error("Geolocation Error:", err);
            },
            { enableHighAccuracy: true, timeout: 5000, maximumAge: 0 }
        );
    }, [step, searchDistance, categoryFilter]);


    const performNearbySearch = useCallback(async (lat, lon, distance, category) => {
        if (!lat || !lon) {
            setError('Location not available. Please recapture your coordinates.');
            return;
        }

        setLoading(true);
        setError(null);
        setNearbyIssues([]);

        try {
            const response = await api.getNearbyComplaints(
                lat,
                lon,
                distance,
                undefined,  
                category === 'All' ? undefined : category
            );
            
            const filteredResults = response.complaints.filter(c => {
                const complaintOwnerId = c.citizen?._id || c.citizen;
                return complaintOwnerId?.toString() !== user?.id;
            });

            setNearbyIssues(filteredResults);
        } catch (err) {
            console.error('Error fetching nearby complaints:', err);
            setError(err.response?.data?.message || 'Failed to search nearby issues. Check server connection.');
        } finally {
            setLoading(false);
        }
    }, [user]);

    useEffect(() => {
        if (step === 1 && !currentLocation) {
            fetchUserLocation();
        }
    }, [fetchUserLocation, step, currentLocation]);

    const handleReSearch = () => {
        if (currentLocation) {
            performNearbySearch(currentLocation.lat, currentLocation.lon, searchDistance, categoryFilter);
        } else {
            fetchUserLocation(true);    
        }
    };

    const handleOpenDetailModal = (issue) => {
        setDetailModal({ isOpen: true, issue });
    };

    const handleCloseDetailModal = () => {
        setDetailModal({ isOpen: false, issue: null });
    };


    const CATEGORIES_LIST_FOR_PROMPT = CATEGORIES.filter(cat => cat !== 'All').join(', ');

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData({ ...formData, [name]: value });
    };

    const handleFileChange = async (e) => {
        const file = e.target.files[0];
        
        setError(null);
        
        if (file) {
            setFormData(prevData => ({ ...prevData, complaintImage: file }));
            setUseCamera(fileInputRef.current.capture === 'environment');   
            
            setAiLoading(true);
            
            try {
                if (!GEMINI_API_KEY || !GEMINI_API_BASE_URL) {
                    throw new Error("AI credentials missing. Please set VITE_GEMINI_API_KEY and VITE_GEMINI_API_BASE_URL in your .env file.");
                }

                const base64ImageData = await fileToBase64(file);
                const mimeType = file.type;

                const userPrompt = `Analyze this image of a civic complaint.
1. Identify the main issue.
2. Provide a short, actionable title (max 7 words).
3. Write a detailed description (max 100 words).
4. Choose the BEST matching category from this exact list: ${CATEGORIES_LIST_FOR_PROMPT}.

Respond ONLY with a single JSON object. Do not include any extra text, markdown, or commentary.`;
                
                const payload = {
                    contents: [{
                        role: "user",
                        parts: [
                            {
                                inlineData: {
                                    mimeType: mimeType,
                                    data: base64ImageData
                                }
                            },
                            { text: userPrompt }
                        ]
                    }],
                    generationConfig: {
                        responseMimeType: "application/json",
                        responseSchema: {
                            type: "OBJECT",
                            properties: {
                                "title": { "type": "STRING", "description": "Concise title, max 7 words" },
                                "description": { "type": "STRING", "description": "Detailed description, max 100 words" },
                                "category": { "type": "STRING", "enum": CATEGORIES.filter(c => c !== 'All'), "description": `Must be one of the valid categories.` }
                            },
                            "required": ["title", "description", "category"],
                            "propertyOrdering": ["title", "description", "category"]
                        }
                    }
                };

                const apiUrl = `${GEMINI_API_BASE_URL}:generateContent?key=${GEMINI_API_KEY}`;

                const response = await exponentialBackoffFetch(apiUrl, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });

                const result = await response.json();
                const contentText = result.candidates?.[0]?.content?.parts?.[0]?.text;
                
                if (!contentText) {
                    throw new Error("AI returned no text content or generated content was blocked.");
                }
                
                const aiResult = JSON.parse(contentText);
                
                const { title, description, category } = aiResult;
                
                setError(null); 
                
                setFormData(prevData => ({
                    ...prevData,
                    title: title || prevData.title,
                    description: description || prevData.description,
                    category: CATEGORIES.includes(category) ? category : prevData.category
                }));
            } catch (err) {
                console.error('AI Analysis Failed (Frontend Exception):', err);
                setError(err.message.includes("Failed to fetch") 
                    ? "Failed to connect to AI service. Please check your network or API key." 
                    : err.message.includes("JSON") 
                    ? "AI analysis failed: Unexpected AI response format. Please review details manually."
                    : `AI analysis failed. Please manually review the title, category, and description. (${err.message.substring(0, 50)}...)`
                );
            } finally {
                setAiLoading(false);
            }
        } else {
            setFormData({ ...formData, complaintImage: null });
        }
    };

    const removeImage = () => {
        setFormData({ ...formData, complaintImage: null, title: '', description: '', category: 'Pothole' });    
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
        setUseCamera(false);
        setAiLoading(false);    
    };

    const triggerFileSelect = (isCamera) => {
        removeImage();
        setUseCamera(isCamera);
        setTimeout(() => {
            if (fileInputRef.current) {
                fileInputRef.current.click();
            }
        }, 50);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError(null);
        setSuccess(null);
        
        if (!formData.complaintImage) {
            setError('Please upload an image or capture a photo related to the complaint.');
            return;
        }
        if (!formData.latitude || !formData.longitude) {
            setError('Please capture your location coordinates before submitting.');
            return;
        }
        if (!formData.address.trim()) {
            setError('The address/landmark detail is required.');
            return;
        }
        if (aiLoading) {
             setError('Please wait for the AI analysis to complete before submitting.');
             return;
        }


        const data = new FormData();
        for (const key in formData) {
            if (formData[key] !== null) {
                if (key === 'address') {
                    data.append(key, formData[key].trim());
                } else {
                    data.append(key, formData[key]);
                }
            }
        }

        setLoading(true);

        try {
            await api.submitComplaint(data);
            setSuccess('Complaint submitted successfully! Redirecting you to your complaints page.');

            setFormData({
                title: '', description: '', category: 'Pothole', complaintImage: null,
                latitude: null, longitude: null, address: '',
            });
            setUseCamera(false);
            removeImage();

            setTimeout(() => navigate('/citizen/my-complaints'), 2000);
        } catch (error) {
            setError(error.response?.data?.message || 'Failed to submit complaint. Check server connection and authentication.');
        } finally {
            setLoading(false);
        }
    };

    if (step === 1) {
        const canSubmit = !loading && !locationLoading && currentLocation && nearbyIssues.length === 0 && !error;

        return (
            <div className="max-w-xl lg:max-w-4xl mx-auto p-4 sm:p-8 my-5 sm:my-10 bg-white rounded-2xl shadow-xl">
                <h2 className="text-3xl font-extrabold text-gray-900 mb-6 border-b pb-3 flex items-center">
                    <Search className='h-7 w-7 mr-3 text-red-600'/> Step 1: Check Nearby Issues
                </h2 >
                <p className="text-gray-600 mb-6 text-sm">
                    Before submitting a new report, let's see if this issue has already been reported by another citizen near your location. This helps us prioritize effectively!
                </p>
                
                {error && (
                    <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-lg mb-4 text-sm" role="alert">{error}</div>
                )}
                
                <div className="bg-gray-100 p-4 rounded-xl shadow-inner mb-8 border border-gray-300">
                    <h3 className="text-lg font-bold text-gray-700 flex items-center mb-2">
                        <MapPin className='h-5 w-5 mr-2 text-red-600'/> Current Location Status:
                    </h3>
                    {locationLoading && (
                        <p className="text-sm text-blue-600 flex items-center"><Loader2 className="animate-spin h-4 w-4 mr-2" /> Fetching precise coordinates...</p>
                    )}
                    {currentLocation && (
                        <p className="text-sm text-gray-700">
                            Lat: {currentLocation.lat.toFixed(4)}, Lon: {currentLocation.lon.toFixed(4)}
                            <button 
                                onClick={() => fetchUserLocation(true)} 
                                className='ml-4 text-blue-600 hover:text-blue-800 text-xs font-medium'
                                disabled={loading || locationLoading}   
                            >
                                (Re-capture location)
                            </button>
                        </p>
                    )}
                    {!currentLocation && !locationLoading && !error && (
                        <p className='text-sm text-gray-500'>Click 'Re-capture' above to attempt fetching your location.</p>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-3 p-4 bg-white rounded-xl shadow-lg border mb-8">
                    
                    <label className='text-sm font-medium text-gray-700'>Search Radius:</label>
                    <select
                        value={searchDistance}
                        onChange={(e) => setSearchDistance(Number(e.target.value))}
                        disabled={loading || locationLoading || !currentLocation}
                        className="p-2 border border-gray-300 rounded-lg text-sm bg-white"
                    >
                        {DISTANCE_OPTIONS.map(d => (
                            <option key={d.value} value={d.value}>{d.label}</option>
                        ))}
                    </select>

                    <label className='text-sm font-medium text-gray-700'>Filter by Category:</label>
                    <select
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value)}
                        disabled={loading || locationLoading || !currentLocation}
                        className="p-2 border border-gray-300 rounded-lg text-sm bg-white"
                    >
                        <option value="All">All Categories</option>
                        {CATEGORIES.map(cat => (
                            <option key={cat} value={cat}>{cat}</option>
                             ))}
                        </select>
                    
                    <button
                        onClick={handleReSearch}
                        disabled={loading || locationLoading || !currentLocation}
                        className="flex items-center px-4 py-2 bg-blue-600 text-white font-bold rounded-lg shadow-md hover:bg-blue-700 transition duration-300 text-sm disabled:bg-gray-400"
                    >
                        <Search className='h-4 w-4 mr-2'/> Re-Search
                    </button>
                </div>

                <h3 className="text-2xl font-bold text-gray-800 mb-4 border-b pb-2">
                    Found {nearbyIssues.length} Active Issues Nearby
                </h3>

                {loading ? (
                    <div className="text-center py-10 text-lg text-gray-700 flex items-center justify-center">
                        <Loader2 className="animate-spin h-6 w-6 text-blue-500 mr-3" /> Searching for issues...
                    </div>
                ) : (
                    <div className="space-y-6">
                        {nearbyIssues.length > 0 ? (
                            <>
                                <p className='text-base text-red-600 font-semibold flex items-center'>
                                    <Zap className='h-5 w-5 mr-2'/> Please review these existing issues before submitting a duplicate:
                                </p>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {nearbyIssues.map(issue => (
                                        <IssueCard key={issue._id} issue={issue} onOpenDetail={handleOpenDetailModal} />
                                    ))}
                                </div>
                                <div className="flex flex-col sm:flex-row gap-4 mt-6">
                                    <button
                                        onClick={() => {    
                                            setStep(2); 
                                            setFormData(prev => ({  
                                                ...prev,    
                                                latitude: currentLocation.lat,  
                                                longitude: currentLocation.lon,
                                            }));
                                        }}
                                        className="w-full sm:w-1/2 py-3 bg-red-600 text-white font-bold rounded-lg hover:bg-red-700 transition duration-300 flex items-center justify-center text-lg"
                                    >
                                        <Send className='h-6 w-6 mr-3' /> Submit New Complaint 
                                    </button>
                                    <button
                                        onClick={() => navigate('/citizen/dashboard')}
                                        className="w-full sm:w-1/2 py-3 bg-gray-200 text-gray-700 font-bold rounded-lg hover:bg-gray-300 transition duration-300 flex items-center justify-center text-lg"
                                    >
                                        <ChevronRight className='h-6 w-6 mr-3' /> Go to Dashboard
                                    </button>
                                </div>
                            </>
                        ) : (
                            <div className="p-10 text-center bg-green-50 border border-green-300 rounded-xl">
                                <CheckCircle className='h-10 w-10 text-green-600 mx-auto mb-3'/>
                                <p className="text-lg font-semibold text-gray-700">No matching open issues found!</p>
                                <p className="text-gray-600 mt-2">
                                    You are clear to proceed with a new complaint submission.
                                </p>
                                <button
                                    onClick={() => {    
                                        setStep(2); 
                                        setFormData(prev => ({  
                                            ...prev,    
                                            latitude: currentLocation.lat,  
                                            longitude: currentLocation.lon,
                                        }));
                                    }}
                                    disabled={!currentLocation}
                                    className="mt-4 px-6 py-3 bg-green-600 text-white font-bold rounded-lg hover:bg-green-700 transition flex items-center justify-center mx-auto text-base"
                                >
                                    <Send className='h-5 w-5 mr-3'/> Proceed to New Complaint (Step 2)
                                </button>
                            </div>
                        )}
                    </div>
                )}
                
                <IssueDetailModal   
                    isOpen={detailModal.isOpen}
                    onClose={handleCloseDetailModal}
                    issue={detailModal.issue}
                />
            </div>
        );
    }


    return (
        <div className="max-w-xl lg:max-w-4xl mx-auto p-4 sm:p-8 my-5 sm:my-10 bg-white rounded-2xl shadow-xl">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900 mb-6 border-b pb-3 flex items-center">
                <Send className='h-7 w-7 mr-3 text-green-600'/> Step 2: Submit Complaint Details
            </h2>
            <p className="text-center text-gray-600 mb-6 text-sm">Upload the Image first to get the auto-generated description. </p>

            {aiLoading && (
                <div className="bg-blue-100 border border-blue-400 text-blue-700 px-4 py-3 rounded-lg mb-4 text-sm flex items-center">
                    <Loader2 className="animate-spin h-4 w-4 mr-2" />
                    Analyzing image and generating description... Please wait.
                </div>
            )}

            {error && (
                <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-lg mb-4 text-sm" role="alert">{error}</div>
            )}
            {success && (
                <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded-lg mb-4 text-sm" role="alert">{success}</div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label htmlFor="title" className="block text-sm font-medium text-gray-700 mb-1">Complaint Title</label>
                        <input
                            type="text"
                            name="title"
                            id="title"
                            value={formData.title}
                            onChange={handleInputChange}
                            required
                            disabled={aiLoading || loading}
                            className="w-full border border-gray-300 rounded-lg p-3 focus:ring-blue-500 focus:border-blue-500 shadow-sm text-base disabled:bg-gray-100"
                            placeholder="e.g., Large Pothole on Main Street"
                        />
                    </div>
                    <div>
                        <label htmlFor="category" className="block text-sm font-medium text-gray-700 mb-1">Category</label>
                        <select
                            name="category"
                            id="category"
                            value={formData.category}
                            onChange={handleInputChange}
                            required
                            disabled={aiLoading || loading}
                            className="w-full border border-gray-300 rounded-lg p-3 focus:ring-blue-500 focus:border-blue-500 shadow-sm bg-white text-base disabled:bg-gray-100"
                        >
                             {CATEGORIES.map(cat => (
                                <option key={cat} value={cat}>{cat}</option>
                             ))}
                        </select>
                    </div>
                </div>

                <div>
                    <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-1">Detailed Description</label>
                    <textarea
                        name="description"
                        id="description"
                        rows="4"
                        value={formData.description}
                        onChange={handleInputChange}
                        required
                        disabled={aiLoading || loading}
                        className="w-full border border-gray-300 rounded-lg p-3 focus:ring-blue-500 focus:border-blue-500 shadow-sm text-base disabled:bg-gray-100"
                        placeholder="Provide details about the issue, size, and severity..."
                    ></textarea>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

                    <div className="space-y-2">
                        <label className="block text-sm font-medium text-gray-700">Location Capture</label>
                        <button
                            type="button"
                            onClick={() => fetchUserLocation(true)}
                            disabled={locationLoading || loading || aiLoading}
                            className="w-full flex items-center justify-center p-3 border border-blue-500 rounded-lg text-blue-600 hover:bg-blue-50 transition duration-150 shadow-sm disabled:opacity-70 disabled:cursor-not-allowed text-base"
                        >
                            {locationLoading ? <Loader2 className="animate-spin h-5 w-5 mr-2" /> : <MapPin className="h-5 w-5 mr-2" />}
                            {locationLoading ? 'Fetching Location...' : (formData.latitude ? 'Coordinates Captured!' : 'Capture Current Coordinates')}
                        </button>
                        {formData.latitude && (
                            <p className="text-xs text-green-600 mt-1">
                                Lat: {formData.latitude.toFixed(4)}, Lon: {formData.longitude.toFixed(4)}
                            </p>
                        )}
                        <label htmlFor="address" className="block text-sm font-medium text-gray-700 pt-2 mb-1">
                            Address / Landmark (Required)
                        </label>
                        <input
                            type="text"
                            name="address"
                            id="address"
                            value={formData.address}
                            onChange={handleInputChange}
                            required
                            disabled={loading || aiLoading}
                            placeholder="Enter specific address, intersection, or landmark"
                            className="w-full border border-gray-300 rounded-lg p-3 text-sm shadow-sm disabled:bg-gray-100"
                        />
                    </div>

                    <div className="space-y-2">
                        <label htmlFor="complaintImage" className="block text-sm font-medium text-gray-700">Image Evidence</label>

                        <div className="flex space-x-2 mb-2">
                            <button
                                type="button"
                                onClick={() => triggerFileSelect(false)}
                                disabled={aiLoading || loading}
                                className={`flex-1 flex items-center justify-center p-2 rounded-lg text-sm transition ${!useCamera ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'} disabled:opacity-50`}
                            >
                                <ImageIcon className="h-4 w-4 mr-2" /> Choose File
                            </button>
                            <button
                                type="button"
                                onClick={() => triggerFileSelect(true)}
                                disabled={aiLoading || loading}
                                className={`flex-1 flex items-center justify-center p-2 rounded-lg text-sm transition ${useCamera ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'} disabled:opacity-50`}
                            >
                                <Camera className="h-4 w-4 mr-2" /> Capture Photo
                            </button>
                        </div>

                        <div style={{ display: 'none' }}>
                            <input
                                key={useCamera.toString()}
                                type="file"
                                name="complaintImage"
                                id="complaintImage"
                                accept="image/*"
                                onChange={handleFileChange}
                                required
                                ref={fileInputRef}
                                capture={useCamera ? 'environment' : undefined} 
                            />
                        </div>
                        {formData.complaintImage && (
                            <div className="flex items-center justify-between p-3 mt-3 bg-green-50 rounded-lg border border-green-300">
                                <p className="text-sm font-medium text-green-700 truncate">
                                    File selected: **{formData.complaintImage.name}**
                                </p>
                                <button
                                    type="button"
                                    onClick={removeImage}
                                    className="p-1 bg-white text-red-600 rounded-full shadow-md hover:bg-red-50 transition"
                                    title="Remove image"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            </div>
                        )}
                        {useCamera && !formData.complaintImage && (
                            <div className="p-3 mt-3 bg-gray-50 rounded-lg border border-gray-300 text-sm text-gray-600">
                                Click the "Capture Photo" button to open your device camera.
                            </div>
                        )}
                    </div>
                </div>

                <button
                    type="submit"
                    disabled={loading || locationLoading || aiLoading}
                    className="w-full py-3 bg-green-600 text-white text-lg font-bold rounded-lg shadow-md hover:bg-green-700 transition duration-300 disabled:bg-gray-400 flex items-center justify-center"
                >
                    {(loading || aiLoading) ? <Loader2 className="animate-spin h-6 w-6 mr-3" /> : (
                        <>
                            <Send className="h-6 w-6 mr-3" />
                            Submit Complaint
                        </>
                    )}
                </button>
            </form>
        </div>
    );
};

export default SubmitComplaint;