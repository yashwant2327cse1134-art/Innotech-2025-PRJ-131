// File: src/pages/citizen/CreateCommunityPost.jsx

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, Send, MapPin, ImageIcon, Video, XCircle } from 'lucide-react';

const CATEGORIES = ["General Update", "Local Achievement", "Event Announcement", "Historical Fact", "Question/Poll"];

const CreateCommunityPost = () => {
    const navigate = useNavigate();
    const [formData, setFormData] = useState({
        caption: '',
        category: CATEGORIES[0],
        location: '',
        mediaFile: null,
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        setFormData({ ...formData, mediaFile: file });
    };

    const handleLocationCapture = () => {
        // Simulated location capture
        setLoading(true);
        setError(null);
        setTimeout(() => {
            setFormData(prev => ({ ...prev, location: 'Current Location Captured (Lat/Lon)' }));
            setLoading(false);
        }, 1000);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        setError(null);

        if (!formData.caption.trim()) {
            setError('Please write a caption before posting.');
            return;
        }

        // --- Simulated Post Submission ---
        setLoading(true);
        console.log("Submitting Post:", formData);
        
        setTimeout(() => {
            alert("Post Submitted Successfully! (Simulated)");
            setLoading(false);
            // Redirect back to the community feed
            navigate('/citizen/community');
        }, 2000);
    };

    return (
        <div className="max-w-xl mx-auto p-4 sm:p-8 my-5 bg-white rounded-2xl shadow-xl">
            <h1 className="text-3xl font-extrabold text-gray-900 mb-6 border-b pb-3">Create New Community Post</h1>
            
            {error && (
                <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-lg mb-4 text-sm" role="alert">{error}</div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">

                {/* Caption */}
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">What's on your mind?</label>
                    <textarea
                        name="caption"
                        rows="4"
                        value={formData.caption}
                        onChange={(e) => setFormData({...formData, caption: e.target.value})}
                        placeholder="Share a local update, a civic achievement, or ask a question..."
                        className="w-full border border-gray-300 rounded-lg p-3 text-base focus:ring-red-500 focus:border-red-500"
                        required
                    />
                </div>

                {/* Category Selection */}
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
                    <select
                        value={formData.category}
                        onChange={(e) => setFormData({...formData, category: e.target.value})}
                        className="w-full border border-gray-300 rounded-lg p-3 text-base focus:ring-red-500 focus:border-red-500 bg-white"
                        required
                    >
                        {CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                    </select>
                </div>

                {/* Media Upload */}
                <div className="border p-4 rounded-lg bg-gray-50 space-y-3">
                    <label className="block text-sm font-medium text-gray-700">Media (Photo or Video)</label>
                    <div className="flex space-x-4">
                        <input
                            type="file"
                            id="mediaUpload"
                            accept="image/*,video/*"
                            onChange={handleFileChange}
                            className="hidden"
                        />
                        <button
                            type="button"
                            onClick={() => document.getElementById('mediaUpload').click()}
                            className="flex items-center px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition text-sm font-semibold"
                        >
                            <ImageIcon className='h-5 w-5 mr-2' /> Select Media
                        </button>
                    </div>
                    {formData.mediaFile && (
                        <div className="flex items-center justify-between p-2 bg-blue-50 rounded-lg text-sm">
                            <span className="truncate">{formData.mediaFile.name}</span>
                            <button type="button" onClick={() => setFormData({...formData, mediaFile: null})}>
                                <XCircle className='h-4 w-4 text-red-500 ml-2' />
                            </button>
                        </div>
                    )}
                </div>

                {/* Location */}
                <div className="space-y-2">
                    <label className="block text-sm font-medium text-gray-700">Location Tag (Optional)</label>
                    <button
                        type="button"
                        onClick={handleLocationCapture}
                        disabled={loading}
                        className={`w-full flex items-center justify-center p-3 rounded-lg transition ${formData.location ? 'bg-green-100 text-green-700 border-green-500 border' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
                    >
                        {loading ? <Loader2 className="animate-spin h-5 w-5 mr-2" /> : <MapPin className="h-5 w-5 mr-2" />}
                        {formData.location || 'Capture Current Location'}
                    </button>
                </div>

                {/* Submit Button */}
                <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 bg-red-600 text-white text-lg font-bold rounded-lg hover:bg-red-700 transition duration-300 disabled:bg-gray-400 flex items-center justify-center"
                >
                    {loading ? <Loader2 className="animate-spin h-6 w-6 mr-3" /> : <Send className="h-6 w-6 mr-3" />}
                    Post to Community
                </button>
            </form>
        </div>
    );
};

export default CreateCommunityPost;