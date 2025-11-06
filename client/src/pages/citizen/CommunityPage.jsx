// File: src/pages/citizen/CommunityPage.jsx (CORRECTED)

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, MessageCircle, Share2, Upload, Send, User, MapPin, Image as ImageIcon, MessageCircleIcon } from 'lucide-react'; 

// --- 🚨 STEP 1: INDIVIDUAL ASSET IMPORTS 🚨 ---
// Assuming assets path is '../../assets/' relative to this file's location (src/pages/citizen/)

// Images
import img1 from '../../assets/images/1.png';
import img3 from '../../assets/images/3.jpg';
import img4 from '../../assets/images/4.png';
import img6 from '../../assets/images/6.png';
import img7 from '../../assets/images/7.png';
import img8 from '../../assets/images/8.png';
import img9 from '../../assets/images/9.png';
import img10 from '../../assets/images/10.jpg'; // 🚨 NEW IMPORT FOR POST 10 🚨

// Videos
import vid2 from '../../assets/videos/2.mp4'; // Changed extension to .mp4 for video integrity
import vid5 from '../../assets/images/9.png'; // Changed extension to .mp4 for video integrity
// ---------------------------------------------

const INITIAL_POSTS = [
    {
        id: 1,
        user: 'Tushar',
        role: 'Verified Citizen',
        time: '5 hours ago',
        caption: 'Saw this beautiful mural finished near City Hall! Great work to the local artists. Let\'s keep our city vibrant. #CityArt #CommunityLove',
        imagePath: img1, 
        likes: 154,
        comments: 21,
        location: 'Downtown Arts District',
        isLiked: false,
    },
    {
        id: 2,
        user: 'Dora',
        role: 'Civic Contributor',
        time: '1 day ago',
        caption: 'Throwback to the opening day of the central park fountain in 1952. Preservation is key! Any old photos of this area? Share them below!',
        video: true,
        imagePath: vid2, 
        likes: 98,
        comments: 15,
        location: 'Central Park',
        isLiked: false,
    },
    {
        id: 3,
        user: 'Yashwant',
        role: 'Citizen',
        time: '3 days ago',
        caption: 'Quick thanks to the Public Works team! The large pothole on Oak Street I reported last week is officially repaired. Verification submitted! This is how the system should work. 👍',
        imagePath: img3, 
        likes: 245,
        comments: 45,
        location: 'Oak Street & 5th Ave',
        isLiked: false,
    },
    {
        id: 4,
        user: 'Vaibhav',
        role: 'Citizen',
        time: '1 week ago',
        caption: 'Does anyone know who to contact about planting more native flowers in the traffic circles on Elm Street? Trying to attract more pollinators! 🌸🌼 #GoGreen #NativePlants',
        imagePath: img4,
        likes: 88,
        comments: 12,
        location: 'Elm Street Traffic Circle',
        isLiked: false,
    },
    {
        id: 5,
        user: 'Tanmay',
        role: 'Verified Citizen',
        time: '2 weeks ago',
        caption: 'Heads up: The traffic light at the corner of 10th and Maple is flashing red on all sides. Reported it via the app, but be cautious if driving there. 🚨 #TrafficSafety',
        video: true,
        imagePath: vid5,
        likes: 190,
        comments: 30,
        location: '10th St & Maple Ave',
        isLiked: false,
    },
    {
        id: 6,
        user: 'Vishi',
        role: 'Citizen',
        time: '3 weeks ago',
        caption: 'Beautiful sunset view from the East River walking path today. So grateful for our maintained public spaces! What’s your favorite local park? #CityParks #EastRiver',
        imagePath: img6,
        likes: 310,
        comments: 55,
        location: 'East River Path',
        isLiked: false,
    },
    {
        id: 7,
        user: 'Sumit',
        role: 'Civic Contributor',
        time: '1 month ago',
        caption: 'Just submitted a suggestion to convert the abandoned lot on 3rd Ave into a small community garden. Wish me luck! Hope to see more green infrastructure soon. 🌱',
        imagePath: img7,
        likes: 72,
        comments: 8,
        location: '3rd Ave Lot',
        isLiked: false,
    },
    {
        id: 8,
        user: 'Yashwant',
        role: 'Citizen',
        time: '2 months ago',
        caption: 'Shoutout to the garbage collectors who always manage to navigate our narrow back alleys quickly and efficiently. Appreciate the work! 🚛 #Sanitation',
        imagePath: img8,
        likes: 199,
        comments: 33,
        location: 'West Side Alleys',
        isLiked: false,
    },
    {
        id: 9,
        user: 'vivek_singh',
        role: 'Citizen',
        time: '3 months ago',
        caption: 'Notice to all neighbors: Police presence has increased near the library after hours. A good reminder to lock up and report any suspicious activity! #SafetyFirst',
        imagePath: img9,
        likes: 110,
        comments: 18,
        location: 'City Library Zone',
        isLiked: false,
    },
    {
        id: 10,
        user: 'lalan bhaiya',
        role: 'Civic Contributor',
        time: '4 months ago',
        caption: 'Attended the City Council meeting on affordable housing zoning tonight. Progress is slow, but momentum is building! Check the official city site for minutes. 🗣️',
        // ✅ REFERENCE: Uses imported local image
        imagePath: img10,
        likes: 55,
        comments: 9,
        location: 'City Hall',
        isLiked: false,
    },
];

const CommunityPage = () => {
    const [posts, setPosts] = useState(INITIAL_POSTS);
    const navigate = useNavigate();

    const handleLike = (postId) => {
        setPosts(prevPosts =>
            prevPosts.map(post => {
                if (post.id === postId) {
                    const newLikes = post.isLiked ? post.likes - 1 : post.likes + 1;
                    return { ...post, likes: newLikes, isLiked: !post.isLiked };
                }
                return post;
            })
        );
    };

    const CommunityPost = ({ post, onLike }) => {
        
        // 🚨 STEP 2: SIMPLIFIED ASSET RENDERING LOGIC 🚨
        const mediaSrc = post.imagePath;

        return (
            <div className="bg-white rounded-xl shadow-xl hover:shadow-2xl transition duration-300 max-w-xl w-full mx-auto my-6 overflow-hidden">
                
                {/* Post Header */}
                <div className="flex items-center p-3 sm:p-4 border-b border-gray-100">
                    <User className="h-7 w-7 sm:h-8 sm:w-8 p-1 rounded-full bg-blue-50 text-blue-600 mr-3 flex-shrink-0 border border-blue-200" />
                    <div>
                        <p className="font-bold text-sm sm:text-base text-gray-900">{post.user}</p>
                        <p className="text-xs text-gray-500">{post.role} • {post.time}</p>
                    </div>
                </div>

                {/* Media Content */}
                <div className="w-full bg-gray-200 aspect-square sm:aspect-video overflow-hidden">
                     {post.video ? (
                         // Use <video> tag for video assets
                         <video 
                             controls 
                             src={mediaSrc} 
                             className="w-full h-full object-cover"
                             onError={(e) => { e.target.onerror = null; e.target.src="https://via.placeholder.com/600x400?text=Missing+Video+Asset"; }}
                         >
                             <source src={mediaSrc} type="video/mp4" />
                             Your browser does not support the video tag.
                         </video>
                     ) : (
                         // Use <img> tag for image assets
                         <img 
                             src={mediaSrc} 
                             alt="Community Post" 
                             className="w-full h-full object-cover" 
                             // Using a placeholder image as a final fallback for safety
                             onError={(e) => { e.target.onerror = null; e.target.src="https://via.placeholder.com/600x400?text=Missing+Image+Asset"; }}
                         />
                     )}
                </div>

                {/* Post Actions (Likes, Comments, Share) */}
                <div className="flex justify-between items-center p-3 sm:p-4 text-gray-600 border-b">
                    <div className="flex space-x-5">
                        <button 
                            onClick={() => onLike(post.id)}
                            className={`flex items-center transition font-semibold text-sm sm:text-base ${post.isLiked ? 'text-red-600' : 'hover:text-red-500'}`}
                        >
                            <Heart className={`h-5 w-5 mr-1 transition-colors ${post.isLiked ? 'fill-red-500 text-red-500' : 'text-gray-500'}`} /> 
                            {post.likes}
                        </button>
                        <button className="flex items-center hover:text-blue-500 transition text-sm sm:text-base">
                            <MessageCircle className="h-5 w-5 mr-1" /> {post.comments}
                        </button>
                        <button className="hover:text-green-500 transition">
                            <Share2 className="h-5 w-5" />
                        </button>
                    </div>
                    
                    <div className="flex items-center text-xs text-gray-500 font-medium flex-shrink-0 ml-4">
                        <MapPin className="h-3 w-3 mr-1 text-red-400" /> {post.location}
                    </div>
                </div>

                {/* Post Caption */}
                <div className="p-3 sm:p-4">
                    <p className="text-sm text-gray-800 break-words leading-relaxed">
                        <span className="font-extrabold mr-1 text-gray-900">{post.user}</span>
                        {post.caption}
                    </p>
                    <button className="text-xs font-medium text-blue-600 mt-2 hover:underline">View all {post.comments} comments</button>
                </div>

                {/* Comment Bar (Simulated) */}
                <div className="p-3 sm:p-4 border-t border-gray-100 flex space-x-3">
                    <input
                        type="text"
                        placeholder="Add a comment..."
                        className="flex-grow p-2 border border-gray-300 rounded-full text-sm focus:border-blue-500 focus:ring-blue-500"
                    />
                    <button className="text-blue-600 hover:text-blue-700 transition flex-shrink-0">
                        <Send className='h-5 w-5' />
                    </button>
                </div>
            </div>
        );
    };

    return (
        <div className="bg-gray-50 min-h-[calc(100vh-64px)] w-full relative"> 
            <div className="max-w-4xl mx-auto p-4 sm:p-6 my-5">
                
                {/* 1. Header and Subtitle (Aligned to max-w-xl) */}
                <div className="max-w-xl mx-auto mb-8">
                    <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-900 flex items-center">
                        <MessageCircle className='h-7 w-7 mr-3 text-red-600' /> Civic Community Feed
                    </h1>
                    <p className="text-gray-600 mt-1 pb-4 border-b">
                        Share positive civic actions, discuss local improvements, and connect with fellow citizens.
                    </p>
                </div>
                
                {/* SIMPLIFIED POST PROMPT CARD (Standardized Width) */}
                <div 
                    className="bg-white p-4 rounded-xl shadow-md border-l-4 border-blue-400 mb-8 cursor-pointer hover:shadow-lg transition duration-200 max-w-xl w-full mx-auto"
                    onClick={() => navigate('/citizen/community/create')}
                >
                    <p className="text-lg text-gray-500 font-medium flex items-center">
                        <Upload className='h-5 w-5 mr-3 text-red-600'/> 
                        What civic action are you celebrating today? Click to post...
                    </p>
                </div>

                {/* Community Feed */}
                <div className="space-y-8">
                    {posts.map(post => (
                        <CommunityPost key={post.id} post={post} onLike={handleLike} />
                    ))}
                </div>
                
                <div className="text-center mt-10 pb-20">
                    <p className="text-gray-500 text-sm">End of Feed. Keep scrolling for more inspiration!</p>
                </div>
            </div>

            {/* 🚨 FLOATING BUTTON: Fixed position 🚨 */}
            <button
                onClick={() => navigate('/citizen/community/create')}
                className="fixed bottom-8 right-8 z-30 flex items-center px-4 py-3 bg-red-600 text-white font-bold rounded-full shadow-2xl hover:bg-red-700 transition duration-300 text-base sm:text-lg transform hover:scale-105 whitespace-nowrap"
            >
                <Upload className="h-5 w-5" />
                <span className="hidden sm:inline ml-2">New Post</span>
            </button>
        </div>
    );
};

export default CommunityPage;