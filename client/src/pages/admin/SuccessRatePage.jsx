// File: src/pages/admin/SuccessRatePage.jsx

import React, { useEffect, useState } from 'react';
import * as api from '../../api/complaints';
import { Loader2, ShieldCheck, XCircle, Download, Send } from 'lucide-react'; // Added Download and Send icons

// --- Configuration Data ---
const DEPARTMENT_OPTIONS = [
    { name: 'Public Works Dept', email: 'works@city.gov' },
    { name: 'Sanitation Dept', email: 'sanitation@city.gov' },
    { name: 'Traffic & Transport', email: 'traffic@city.gov' },
    { name: 'Electrical/Lighting', email: 'electric@city.gov' },
    { name: 'Parks & Recreation', email: 'parks@city.gov' },
    { name: 'Citizen Services', email: 'services@city.gov' },
    { name: 'Police Department', email: 'police@city.gov' }, 
    { name: 'Fire & Safety', email: 'fire@city.gov' }, 
];

// 🌟 MAPPING (UNCHANGED) 🌟
const CATEGORY_TO_DEPT_MAP = {
    'Pothole': 'Public Works Dept',
    'Water Leak/Pipe Burst': 'Public Works Dept',
    'Water Leak': 'Public Works Dept',
    'General Road Hazard (Oil Spill, Debris)': 'Public Works Dept',
    'Broken/Damaged Sidewalk/Curb': 'Public Works Dept',
    'Sewer/Drainage Backup': 'Public Works Dept',
    'Illegal Dumping/Garbage': 'Sanitation Dept',
    'Garbage': 'Sanitation Dept',
    'Street Light Outage': 'Electrical/Lighting',
    'Malfunctioning Traffic Light': 'Electrical/Lighting', 
    'Street Light': 'Electrical/Lighting',
    'Damaged/Missing Road Signage': 'Traffic & Transport',
    'Traffic': 'Traffic & Transport',
    'Park/Playground Maintenance Issue': 'Parks & Recreation',
    'Park': 'Parks & Recreation',
    'Fallen/Hazardous Tree or Branch': 'Parks & Recreation',
    'Excessive Noise/Public Disturbance': 'Police Department',
    'Stray/Dangerous Animals (Animal Control)': 'Police Department',
    'Non-Emergency Public Safety Concern': 'Police Department',
    'Encampment/Homelessness Concern': 'Police Department',
    'Police': 'Police Department',
    'Fire': 'Fire & Safety',
    'Issue with Public Building/Property': 'Citizen Services',
    'Other Unlisted City Issue': 'Citizen Services',
    'Other': 'Citizen Services',
};
// 🌟 END MAPPING 🌟


const handlePublishReport = async () => {
        setPublishError(null);
        setReportUrl(null);
        setIsPublishing(true);

        // NOTE: CRITICAL FIX: Replace simulation with actual API call
        try {
            // Call the newly defined API function
            const response = await api.publishAccountabilityReport(); 
            
            if (response.success) {
                 // CRITICAL FIX: Use the correct field from the response
                setReportUrl(response.reportUrl); 
            } else {
                 setPublishError("Server failed to compile the report.");
            }

        } catch (err) {
            console.error('Publish Report Failed:', err.response?.data?.message || err);
            setPublishError(err.response?.data?.message || 'Report generation failed. Check server logs.');
        } finally {
            setIsPublishing(false);
        }
    };
    
// --- Component for Calculation & Display (UNCHANGED) ---
const DepartmentSatisfactionRate = ({ complaints }) => {
    // 1. Calculate and map ALL complaints to their assigned department
    const departmentComplaints = (complaints || []).map(c => {
        const incomingCategory = c?.category ? c.category.trim() : null;
        let assignedDept = 'Citizen Services'; 

        if (incomingCategory && CATEGORY_TO_DEPT_MAP[incomingCategory]) {
            assignedDept = CATEGORY_TO_DEPT_MAP[incomingCategory];
        }
        
        return { 
            ...c, 
            assignedDept,
            status: c.status || 'Registered', 
            verificationStatus: c.verificationStatus || 'Not Applicable' 
        };
    });

    // 2. Aggregate statistics for each department
    const deptStats = DEPARTMENT_OPTIONS.map(dept => {
        const deptComplaints = departmentComplaints.filter(c => c.assignedDept === dept.name);
        const total = deptComplaints.length;
        
        const totalReviewed = deptComplaints.filter(c => 
            c.status === 'Resolved' || c.status === 'Verified Complete' || c.verificationStatus === 'Verification Failed'
        ).length;
        
        const totalVerifiedComplete = deptComplaints.filter(c => c.status === 'Verified Complete').length;

        const satisfactionRate = totalReviewed > 0 
            ? ((totalVerifiedComplete / totalReviewed) * 100).toFixed(0) 
            : 'N/A';
        
        return {
            ...dept,
            total,
            totalResolved: totalReviewed, 
            totalVerifiedComplete,
            satisfactionRate,
        };
    });

    return (
        <div className='mt-8 border border-gray-200 rounded-xl p-4 bg-gray-50'>
            <h3 className="text-2xl font-extrabold text-gray-800 mb-6 flex items-center">
                <ShieldCheck className='h-6 w-6 mr-3 text-red-500' /> Official Resolution Accountability
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {deptStats.map((dept) => (
                    <div key={dept.name} className="bg-white p-4 rounded-xl shadow border-l-4 border-red-500">
                        <p className="text-md font-semibold text-gray-700 truncate">{dept.name}</p>
                        <p className="text-3xl font-bold text-red-700 mt-1">
                            {dept.satisfactionRate === 'N/A' ? 'N/A' : `${dept.satisfactionRate}%`}
                        </p>
                        <p className="text-sm text-gray-500 mt-2">
                            {dept.totalResolved} Reviewed Issues
                            <br />
                            <span className='font-medium text-green-700'>({dept.totalVerifiedComplete} Verified by Owner)</span>
                        </p>
                    </div>
                ))}
            </div>
            <p className='text-xs text-gray-500 mt-6'>*The percentage reflects issues officially marked "Resolved" that achieved "Verified Complete" status via the **Original Submitter's** final approval.</p>
        </div>
    );
};
// --------------------------------------------------------------------------

const SuccessRatePage = () => {
    const [complaints, setComplaints] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    
    // 🚨 NEW STATES 🚨
    const [isPublishing, setIsPublishing] = useState(false);
    const [reportUrl, setReportUrl] = useState(null); 
    const [publishError, setPublishError] = useState(null);

    const fetchAllComplaints = async () => {
        setLoading(true);
        setError(null);
        try {
            const response = await api.getAllComplaints();
            setComplaints(response.complaints || []);
        } catch (err) {
            console.error('API Error:', err.response?.status, err.message);
            const status = err.response?.status;
            const errorMessage = (status === 401 || status === 403)
                ? 'Authorization failed. Please ensure you are logged in as an Administrator.'
                : 'Failed to load department statistics. Check server connection or logs.';
            
            setError(errorMessage);
        } finally {
            setLoading(false);
        }
    };
    

    useEffect(() => {
        fetchAllComplaints();
    }, []);

    // 🚨 NEW HANDLER: Publish and Generate Report 🚨
    const handlePublishReport = async () => {
        setPublishError(null);
        setReportUrl(null);
        setIsPublishing(true);

        // NOTE: CRITICAL FIX: Replace simulation with actual API call
        try {
            // Call the newly defined API function
            const response = await api.publishAccountabilityReport(); 
            
            if (response.success) {
                 // CRITICAL FIX: Use the correct field from the response
                setReportUrl(response.reportUrl); 
            } else {
                 setPublishError("Server failed to compile the report.");
            }

        } catch (err) {
            console.error('Publish Report Failed:', err.response?.data?.message || err);
            setPublishError(err.response?.data?.message || 'Report generation failed. Check server logs.');
        } finally {
            setIsPublishing(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center text-xl text-gray-700">
                <Loader2 className="animate-spin h-8 w-8 text-red-500 mr-3" />
                Calculating Success Rates...
            </div>
        );
    }

    if (error) {
        return (
            <div className="max-w-7xl mx-auto p-8 bg-red-100 text-red-700 rounded-lg flex items-center font-semibold">
                <XCircle className='h-6 w-6 mr-3'/>
                {error}
            </div>
        );
    }

    return (
        <div className="max-w-7xl mx-auto p-4 sm:p-8 my-5 sm:my-10">
            <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-900 mb-2">
                City Accountability Scorecard
            </h1>
            <p className="text-gray-600 mb-8">
                Detailed breakdown of official resolution rates verified by citizens.
            </p>

            {/* 🚨 PUBLISH & DOWNLOAD SECTION 🚨 */}
            <div className='bg-red-50 p-6 rounded-xl shadow-lg border-2 border-red-300 mb-8 flex justify-between items-center flex-wrap gap-4'>
                <div className='max-w-md'>
                    <h3 className='text-xl font-bold text-red-800 flex items-center'>
                        <Send className='h-5 w-5 mr-2'/> Generate Public Report
                    </h3>
                    <p className='text-sm text-red-700 mt-1'>
                        Compile the current accountability metrics into an official, downloadable report for public release.
                    </p>
                </div>
                
                {reportUrl ? (
                    // Download Button (Success State)
                    <a 
                        href={reportUrl} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className='flex items-center px-6 py-3 bg-green-600 text-white font-bold rounded-lg shadow-md hover:bg-green-700 transition duration-300 text-base flex-shrink-0'
                    >
                        <Download className='h-5 w-5 mr-2'/> Download Latest Report
                    </a>
                ) : (
                    // Publish Button (Initial/Error State)
                    <button
                        onClick={handlePublishReport}
                        disabled={isPublishing}
                        className='flex items-center px-6 py-3 bg-red-600 text-white font-bold rounded-lg shadow-md hover:bg-red-700 transition duration-300 text-base disabled:bg-gray-400 flex-shrink-0'
                    >
                        {isPublishing ? (
                            <Loader2 className='animate-spin h-5 w-5 mr-2'/> 
                        ) : (
                            <ShieldCheck className='h-5 w-5 mr-2'/>
                        )}
                        {isPublishing ? 'Publishing & Compiling...' : 'Publish New Report'}
                    </button>
                )}
                {publishError && (
                    <div className="w-full bg-red-200 text-red-800 p-2 rounded-lg text-sm">
                        Error: {publishError}
                    </div>
                )}
            </div>
            {/* --------------------------------------------- */}

            <DepartmentSatisfactionRate complaints={complaints} />
        </div>
    );
};

export default SuccessRatePage;