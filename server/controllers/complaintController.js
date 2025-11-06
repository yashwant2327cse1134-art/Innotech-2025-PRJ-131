const Complaint = require('../models/Complaint');
const User = require('../models/User');
const { uploadImageToCloudinary } = require('../utils/imageUploader');  
const { sendComplaintStatusUpdate, sendDepartmentForwardingEmail } = require('../utils/mailSender');
const path = require('path');
const fs = require('fs');
const { analyzeImage } = require('../utils/aiProcessor');
const PDFDocument = require('pdfkit');  
const pathPosix = require('path').posix;


const safeUnlink = (filePath) => {
    if (filePath && fs.existsSync(filePath)) {
        try {
            fs.unlinkSync(filePath);
        } catch (e) {
            console.warn(`Failed to unlink file at: ${filePath}`, e);
        }
    }
};


const CATEGORY_TO_DEPT_MAP = {
    'Pothole': 'Public Works Dept', 'Water Leak/Pipe Burst': 'Public Works Dept',   
    'Water Leak': 'Public Works Dept', 'General Road Hazard (Oil Spill, Debris)': 'Public Works Dept',
    'Broken/Damaged Sidewalk/Curb': 'Public Works Dept', 'Sewer/Drainage Backup': 'Public Works Dept',
    'Illegal Dumping/Garbage': 'Sanitation Dept', 'Garbage': 'Sanitation Dept',
    'Street Light Outage': 'Electrical/Lighting', 'Malfunctioning Traffic Light': 'Electrical/Lighting',    
    'Street Light': 'Electrical/Lighting', 'Damaged/Missing Road Signage': 'Traffic & Transport',
    'Traffic': 'Traffic & Transport', 'Park/Playground Maintenance Issue': 'Parks & Recreation',
    'Park': 'Parks & Recreation', 'Fallen/Hazardous Tree or Branch': 'Parks & Recreation',
    'Excessive Noise/Public Disturbance': 'Police Department', 'Stray/Dangerous Animals (Animal Control)': 'Police Department',
    'Non-Emergency Public Safety Concern': 'Police Department', 'Encampment/Homelessness Concern': 'Police Department',
    'Police': 'Police Department', 'Fire': 'Fire & Safety',
    'Issue with Public Building/Property': 'Citizen Services', 'Other Unlisted City Issue': 'Citizen Services',
    'Other': 'Citizen Services',
};
const DEPARTMENT_OPTIONS = [
    'Public Works Dept', 'Sanitation Dept', 'Traffic & Transport', 'Electrical/Lighting',
    'Parks & Recreation', 'Citizen Services', 'Police Department', 'Fire & Safety'
];


exports.createComplaint = async (req, res) => {
    try {
        const { title, description, category, latitude, longitude, address } = req.body;
        const citizenId = req.user.id;

        console.log("Incoming complaint data:", req.body);

        if (!req.files || !req.files.complaintImage) {
            return res.status(400).json({
                success: false,
                message: 'Complaint image is required.',
            });
        }

        const imageFile = req.files.complaintImage;
        const subFolder = 'CivicFix/Complaints';

        if (!title || !description || !category || !latitude || !longitude || !address) {
            if (imageFile.tempFilePath) safeUnlink(imageFile.tempFilePath);
            return res.status(400).json({
                success: false,
                message: 'All required complaint fields are missing (Title, Description, Category, Location, Address).',
            });
        }

        let imageUrl;

        try {
            const imageUploadResult = await uploadImageToCloudinary(imageFile, subFolder);
            imageUrl = imageUploadResult.url;
            console.log('✅ Uploaded to Cloudinary:', imageUrl);
            if (imageFile.tempFilePath) safeUnlink(imageFile.tempFilePath); 

        } catch (cloudError) {
            console.warn('⚠️ Cloudinary upload failed, switching to local storage:', cloudError.message);
            
            const uploadRoot = path.join(__dirname, '../uploads');
            const finalUploadDir = path.join(uploadRoot, subFolder);
            
            if (!fs.existsSync(finalUploadDir)) fs.mkdirSync(finalUploadDir, { recursive: true });

            const fileExt = path.extname(imageFile.name || '.jpg');
            const fileName = `${Date.now()}_${Math.round(Math.random() * 1e6)}${fileExt}`;
            const filePath = path.join(finalUploadDir, fileName);   

            try {
                if (imageFile.data) {
                    fs.writeFileSync(filePath, imageFile.data); 
                } else if (imageFile.tempFilePath) {
                    fs.renameSync(imageFile.tempFilePath, filePath);
                } else {
                    throw new Error('No image data found for local fallback.');
                }
                
                const host = req.get('host');
                const protocol = req.protocol;
                
                const publicPath = pathPosix.join(subFolder, fileName);
                
                imageUrl = `${protocol}://${host}/uploads/${publicPath}`;   
                console.log('✅ Saved locally with public URL:', imageUrl);

            } catch (localError) {
                console.error('❌ FATAL: Local storage fallback also failed:', localError);
                return res.status(500).json({   
                    success: false, 
                    message: 'Failed to upload complaint image using local fallback.'
                });
            }
        }

        const lat = parseFloat(latitude);
        const lon = parseFloat(longitude);

        const newComplaint = await Complaint.create({
            citizen: citizenId,
            title,
            description,
            category,
            image: imageUrl,    
            location: {
                latitude: lat,
                longitude: lon,
                address,
            },
            geoloc: {
                type: 'Point',
                coordinates: [lon, lat],
            },
            status: 'Registered',
            verificationStatus: 'Not Applicable',
        });

        res.status(201).json({
            success: true,
            message: 'Complaint registered successfully.',
            complaint: newComplaint,
        });

    } catch (error) {
        console.error('❌ Error creating complaint:', error);
        res.status(500).json({
            success: false,
            message: 'Could not create complaint.',
            error: error.message,
        });
    }
};

exports.getNearbyComplaints = async (req, res) => {
    try {
        const { lat, lon, distance, status, category } = req.query;
        const currentUserId = req.user.id;
        
        if (!lat || !lon || !distance) {
            return res.status(400).json({ success: false, message: 'Latitude, longitude, and max distance are required query parameters.' });
        }

        const latitude = parseFloat(lat);
        const longitude = parseFloat(lon);
        const maxDistanceKm = parseFloat(distance);
        
        const maxDistanceMeters = maxDistanceKm * 1000;

        let queryConditions = {
            geoloc: {
                $nearSphere: {
                    $geometry: {
                        type: "Point",
                        coordinates: [longitude, latitude]
                    },
                    $maxDistance: maxDistanceMeters
                }
            },
            citizen: { $ne: currentUserId }, 
            status: { $nin: ['Verified Complete', 'Rejected'] } 
        };
        
        if (status && status !== 'All') {
            queryConditions.status = status;    
        } else if (status === 'All') {
            delete queryConditions.status;  
        }

        if (category && category !== 'All') {
            queryConditions.category = category;
        }

        const nearbyComplaints = await Complaint.find(queryConditions)
            .sort({ createdAt: -1 })
            .limit(100)
            .populate('citizen', 'name');

        return res.status(200).json({
            success: true,
            message: `${nearbyComplaints.length} complaints found nearby.`,
            complaints: nearbyComplaints,
        });

    } catch (error) {
        console.error('❌ Server error fetching nearby complaints:', error);
        if (error.message.includes('2dsphere')) {
             return res.status(500).json({
                 success: false,
                 message: 'Geospatial query failed. Please ensure the 2dsphere index on the "geoloc" field is built in MongoDB.',
                 error: error.message
             });
        }
        res.status(500).json({
            success: false,
            message: 'Server error fetching nearby complaints.',
            error: error.message,
        });
    }
};

exports.getMyComplaints = async (req, res) => {
    try {
        console.log("Fetching complaints for citizen:", req.user.id);
        const complaints = await Complaint.find({ citizen: req.user.id }).sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            complaints: complaints || [],
            message: complaints.length
                ? 'Complaints fetched successfully.'
                : 'No complaints found for this user.',
        });
    } catch (error) {
        console.error("Error fetching complaints:", error);
        res.status(500).json({
            success: false,
            message: "Server error fetching complaints.",
            error: error.message,
        });
    }
};

exports.getAllComplaints = async (req, res) => {
    let complaints;
    try {
        complaints = await Complaint.find({}).sort({ createdAt: -1 }).populate('citizen', 'name email');
        
        res.status(200).json({ success: true, complaints });
    } catch (error) {
        console.error("CRITICAL ADMIN FETCH ERROR:", error);    
        res.status(500).json({
            success: false,
            message: 'Error fetching all complaints for admin.',
        });
    }
};

exports.updateComplaintStatus = async (req, res) => {
    try {
        const { complaintId } = req.params;
        const { status, resolutionDetails } = req.body;

        if (!status) {
            return res.status(400).json({ success: false, message: 'New status is required.' });
        }
        
        const complaint = await Complaint.findById(complaintId);
        if (!complaint) {
            return res.status(404).json({ success: false, message: 'Complaint not found.' });
        }

        if (complaint.status === 'Verified Complete') {
            return res.status(403).json({   
                success: false, 
                message: 'Complaint is Verified Complete by the citizen and cannot be modified by Admin.'   
            });
        }
        
        if (status === 'Verified Complete') {
            return res.status(403).json({   
                message: 'Admin cannot set status directly to "Verified Complete". This status is set only by the original citizen via verification.'   
            });
        }
        
        const requiresDescription = status !== 'Registered';
        const isBlank = !resolutionDetails || resolutionDetails.trim().length === 0;

        if (requiresDescription && isBlank) {
            return res.status(400).json({
                success: false,
                message: `Resolution details are mandatory and cannot be left blank for status: ${status}.`,
            });
        }
        
        let updateFields = { status, resolutionDetails: resolutionDetails ? resolutionDetails.trim() : null };

        if (status === 'Resolved') {
            updateFields.resolvedAt = new Date();
            updateFields.verificationStatus = 'Pending Owner Review';
            updateFields.verificationCount = 0;
            updateFields.rejectionCount = 0;
            updateFields.verifications = [];

        } else {
            updateFields.resolvedAt = null;
            if (status !== 'Resolved') {
                updateFields.verificationStatus = 'Not Applicable';
                updateFields.verificationCount = 0;
                updateFields.rejectionCount = 0;
                updateFields.verifications = [];
            }
        }
        
        const updatedComplaint = await Complaint.findByIdAndUpdate(
            complaintId,
            { $set: updateFields },
            { new: true }
        ).populate('citizen', 'name email');

        const citizen = await User.findById(updatedComplaint.citizen);
        if (citizen && complaint.status !== updatedComplaint.status) {
            sendComplaintStatusUpdate(citizen.email, updatedComplaint._id, updatedComplaint.status);
        }

        res.status(200).json({
            success: true,
            message: `Complaint status updated to ${updatedComplaint.status}.`,
            complaint: updatedComplaint,
        });

    } catch (error) {
        console.error("Server error updating complaint status:", error);
        res.status(500).json({
            success: false,
            message: 'Server error updating complaint status.',
        });
    }
};

exports.forwardComplaintEmail = async (req, res) => {
    const { complaintId } = req.params;
    const { targetEmail } = req.body;

    if (!targetEmail) {
        return res.status(400).json({ success: false, message: 'Target department email is required for forwarding.' });
    }

    try {
        const complaint = await Complaint.findById(complaintId).populate('citizen', 'name email phone');

        if (!complaint) {
            return res.status(404).json({ success: false, message: 'Complaint not found.' });
        }

        await sendDepartmentForwardingEmail(targetEmail, complaint);

        console.log(`✅ Complaint ${complaintId} successfully forwarded to ${targetEmail}`);

        res.status(200).json({
            success: true,
            message: `Complaint successfully forwarded to ${targetEmail}.`,
            complaint: complaint
        });

    } catch (error) {
        console.error('❌ Error forwarding complaint email:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to forward complaint via email. Check mail sender configuration.',
            error: error.message,
        });
    }
};

exports.getVerificationEvidence = async (req, res) => {
    try {
        const { complaintId, verificationId } = req.params;

        const complaint = await Complaint.findById(complaintId).populate('verifications.verifier', 'name');
        if (!complaint) {
            return res.status(404).json({ success: false, message: 'Complaint not found.' });
        }

        const verification = complaint.verifications.id(verificationId);
        if (!verification) {
            return res.status(404).json({ success: false, message: 'Verification record not found.' });
        }

        return res.status(200).json({
            success: true,
            verification,
            complaintTitle: complaint.title,
            complaintStatus: complaint.status,
        });

    } catch (error) {
        console.error('Server error fetching verification evidence:', error);
        res.status(500).json({
            success: false,
            message: 'Server error fetching verification evidence.',
            error: error.message,
            errorDetail: error.message,
        });
    }
};

exports.verifyResolutionByAdmin = async (req, res) => {
    console.log("Attempted call to disabled verifyResolutionByAdmin route.");
    return res.status(403).json({ success: false, message: 'Final admin verification is disabled. The owner\'s verification is final.' });
};


exports.submitVerification = async (req, res) => {
    const { complaintId } = req.params;
    const { isVerified: isVerifiedString, latitude, longitude } = req.body; 
    const verifierId = req.user.id; 
    const isCitizen = req.user.role === 'citizen';

    if (!isCitizen) {
        return res.status(403).json({ success: false, message: 'Only citizens can verify complaints.' });
    }

    let verificationImageUrl = null;
    let imageFile = req.files ? req.files.verificationImage : null;
    const subFolder = 'CivicFix/Verification';

    if (!imageFile) {
        return res.status(400).json({ success: false, message: 'Verification photo proof is required.' });
    }

    try {
        const imageUploadResult = await uploadImageToCloudinary(imageFile, subFolder);
        verificationImageUrl = imageUploadResult.url;
        if (imageFile.tempFilePath) safeUnlink(imageFile.tempFilePath); 

    } catch (cloudError) {
        console.warn('⚠️ Cloudinary upload failed, switching to local storage:', cloudError.message);
        
        const uploadRoot = path.join(__dirname, '../uploads');
        const finalUploadDir = path.join(uploadRoot, subFolder);
        
        if (!fs.existsSync(finalUploadDir)) fs.mkdirSync(finalUploadDir, { recursive: true });

        const fileExt = path.extname(imageFile.name || '.jpg');
        const fileName = `verification_${Date.now()}_${Math.round(Math.random() * 1e6)}${fileExt}`;
        const filePath = path.join(finalUploadDir, fileName);

        try {
            if (imageFile.data) {
                fs.writeFileSync(filePath, imageFile.data); 
            } else if (imageFile.tempFilePath) {
                fs.renameSync(imageFile.tempFilePath, filePath);
            } else {
                throw new Error('No image data found for local fallback.');
            }
            
            const host = req.get('host');
            const protocol = req.protocol;
            
            const publicPath = pathPosix.join(subFolder, fileName);

            verificationImageUrl = `${protocol}://${host}/uploads/${publicPath}`;
            console.log('✅ Saved verification locally with public URL:', verificationImageUrl);
        } catch (localError) {
            console.error('❌ FATAL: Local storage fallback also failed:', localError);
            return res.status(500).json({ success: false, message: 'Failed to upload verification image using local fallback.' });
        }
    }

    if (isVerifiedString === undefined || !verifierId || !latitude || !longitude) {
        return res.status(400).json({ success: false, message: 'Verification status, location, and user ID are required.' });
    }

    try {
        const complaint = await Complaint.findById(complaintId);
        if (!complaint) {
            return res.status(404).json({ success: false, message: 'Complaint not found.' });
        }

        if (complaint.citizen.toString() !== verifierId) {
            return res.status(403).json({ success: false, message: 'Only the original complaint submitter can verify the resolution status.' });
        }

        if (complaint.status !== 'Resolved') {
            return res.status(400).json({ success: false, message: 'Complaint must be in "Resolved" status to be verified.' });
        }

        if (complaint.verifications.length > 0) {
            return res.status(400).json({ success: false, message: 'You have already submitted your final verification for this complaint.' });
        }

        const isConfirmed = isVerifiedString === 'true';    
        const newVerification = {
            verifier: verifierId,
            isVerified: isConfirmed,
            verificationImage: verificationImageUrl,
            location: { latitude: parseFloat(latitude), longitude: parseFloat(longitude) }
        };

        const newStatus = isConfirmed ? 'Verified Complete' : 'Resolved';   
        const newVerificationStatus = isConfirmed ? 'Verified Complete' : 'Verification Failed';

        let updatedComplaint = await Complaint.findByIdAndUpdate(
            complaintId,
            {   
                $set: { 
                    status: newStatus,
                    verificationStatus: newVerificationStatus,
                    verificationCount: isConfirmed ? 1 : 0, 
                    rejectionCount: isConfirmed ? 0 : 1,    
                },
                $push: { verifications: newVerification }   
            },
            { new: true }
        );

        const citizen = await User.findById(updatedComplaint.citizen);
        if (citizen) {
            sendComplaintStatusUpdate(citizen.email, updatedComplaint._id, updatedComplaint.status);
        }

        return res.status(200).json({
            success: true,
            message: isConfirmed ? 'Resolution confirmed! Complaint marked as Verified Complete.' : 'Resolution rejected. Complaint status remains Resolved for admin review.',
            complaint: updatedComplaint,
        });

    } catch (error) {
        console.error('❌ Server error processing owner verification:', error);
        res.status(500).json({
            success: false,
            message: 'Server error processing verification or database query failed.',
        });
    }
};

exports.getVerificationEvidence = async (req, res) => {
    try {
        const { complaintId, verificationId } = req.params;

        const complaint = await Complaint.findById(complaintId).populate('verifications.verifier', 'name');
        if (!complaint) {
            return res.status(404).json({ success: false, message: 'Complaint not found.' });
        }

        const verification = complaint.verifications.id(verificationId);
        if (!verification) {
            return res.status(404).json({ success: false, message: 'Verification record not found.' });
        }

        return res.status(200).json({
            success: true,
            verification,
            complaintTitle: complaint.title,
            complaintStatus: complaint.status,
        });

    } catch (error) {
        console.error('Server error fetching verification evidence:', error);
        res.status(500).json({
            success: false,
            message: 'Server error fetching verification evidence.',
            error: error.message,
            errorDetail: error.message,
        });
    }
};

exports.verifyResolutionByAdmin = async (req, res) => {
    console.log("Attempted call to disabled verifyResolutionByAdmin route.");
    return res.status(403).json({ success: false, message: 'Final admin verification is disabled. The owner\'s verification is final.' });
};

exports.publishReport = async (req, res) => {
    try {
        const complaints = await Complaint.find({}).sort({ createdAt: -1 });

        const reportData = DEPARTMENT_OPTIONS.map(deptName => {
            const deptComplaints = complaints.filter(c => {
                 const category = c.category ? c.category.trim() : 'Other';
                 return CATEGORY_TO_DEPT_MAP[category] === deptName;
            });
            
            const totalReviewed = deptComplaints.filter(c =>    
                c.status === 'Resolved' || c.status === 'Verified Complete' || c.verificationStatus === 'Verification Failed'
            ).length;
            
            const totalVerifiedComplete = deptComplaints.filter(c => c.status === 'Verified Complete').length;

            const satisfactionRate = totalReviewed > 0  
                ? parseFloat(((totalVerifiedComplete / totalReviewed) * 100).toFixed(1))
                : 0;

            return {
                department: deptName,
                totalIssues: deptComplaints.length,
                issuesReviewed: totalReviewed,
                verifiedByCitizen: totalVerifiedComplete,
                satisfactionRate: satisfactionRate,
            };
        });

        const subFolder = 'CivicFix/Reports';
        const uploadRoot = path.join(__dirname, '../uploads');
        const finalUploadDir = path.join(uploadRoot, subFolder);
        
        if (!fs.existsSync(finalUploadDir)) {
            fs.mkdirSync(finalUploadDir, { recursive: true });
        }

        const fileName = `accountability_report_${Date.now()}.pdf`; 
        const filePath = path.join(finalUploadDir, fileName);   
        
        const doc = new PDFDocument({ margin: 50 });
        const writeStream = fs.createWriteStream(filePath);
        doc.pipe(writeStream);  

        doc.fontSize(28).fillColor('#B91C1C').font('Helvetica-Bold').text('CITY ACCOUNTABILITY SCORECARD', { align: 'center' });
        doc.fontSize(14).fillColor('#444444').font('Helvetica-Bold').text('Official Resolution Accountability', { align: 'center' });
        doc.fontSize(10).fillColor('#888888').font('Helvetica').text(`Report Date: ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}`, { align: 'center' });
        doc.moveDown(2);
        
        doc.fillColor('#212529').fontSize(16).font('Helvetica-Bold').text('Department Performance Metrics', { underline: true });
        doc.moveDown(1);
        
        reportData.forEach((item) => {
            
            const cardHeight = 100;
            const cardWidth = 510;
            const leftPadding = 70;
            const rightEdge = 50 + cardWidth;
            
            if (doc.y + cardHeight + 15 > doc.page.height - doc.page.margins.bottom) {
                doc.addPage();
                doc.y = doc.page.margins.top;
            }
            
            const currentY = doc.y;
            
            doc.fillColor('#f8f8f8').rect(50, currentY - 5, cardWidth, cardHeight).fill();  
            
            doc.fillColor('#B91C1C').rect(50, currentY - 5, 3, cardHeight).fill();
            
            const rateText = item.issuesReviewed === 0 ? 'N/A' : `${item.satisfactionRate}%`;
            const rateColor = item.satisfactionRate >= 80 ? '#059669' : item.satisfactionRate >= 50 ? '#F59E0B' : '#B91C1C';
            
            const rateFontSize = 22;
            const rateWidth = doc.fontSize(rateFontSize).widthOfString(rateText);
            const rateX = rightEdge - rateWidth - 15;
            
            doc.x = leftPadding;    
            doc.y = currentY;  

            doc.fontSize(14).fillColor('#000000').font('Helvetica-Bold').text(`${item.department}`);
            
            doc.x = rateX;
            doc.y = currentY;
            doc.fontSize(rateFontSize).fillColor(rateColor).font('Helvetica-Bold').text(rateText);
            
            doc.x = leftPadding;
            doc.y = currentY + 30;
            
            doc.fontSize(10).fillColor('#333333').font('Helvetica').text(`${item.totalIssues} Total Issues`);
            doc.y += 15;
            doc.fontSize(10).fillColor('#333333').font('Helvetica').text(`${item.issuesReviewed} Reviewed Issues`);

            doc.y += 15;
            doc.fontSize(10).fillColor('#059669').font('Helvetica-Bold').text(`(${item.verifiedByCitizen} Verified by Owner)`);
            
            doc.x = 50; 
            doc.y = currentY + cardHeight + 15;
        });
        
        doc.moveDown(2);
        doc.x = 50;
        doc.fontSize(8).fillColor('#6c757d').font('Helvetica-Oblique').text(
            '*The percentage reflects issues officially marked "Resolved" that achieved "Verified Complete" status via the Original Submitter\'s final approval.'
        );
        
        doc.end();
        
        await new Promise((resolve, reject) => {
            writeStream.on('finish', resolve);
            writeStream.on('error', reject);
        });


        const host = req.get('host');
        const protocol = req.protocol;
        
        const publicPath = pathPosix.join(subFolder, fileName);
        const reportUrl = `${protocol}://${host}/uploads/${publicPath}`;    

        console.log(`✅ Accountability Report published: ${reportUrl}`);

        res.status(200).json({
            success: true,
            message: 'Accountability report (PDF) generated successfully.',
            reportUrl: reportUrl,
        });

    } catch (error) {
        console.error('❌ Error generating report:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to generate accountability report (PDF) on the server. Check server permissions or PDFKit errors.',
        });
    }
};

exports.analyzeComplaintImage = async (req, res) => {
    try {
        if (!req.files || !req.files.complaintImage) {
            return res.status(400).json({ success: false, message: 'Image file is required for analysis.' });
        }

        const imageFile = req.files.complaintImage;
        let base64Data;
        let mimeType = imageFile.mimetype || 'image/jpeg';
        
        if (imageFile.data && imageFile.data.length > 0) {
            base64Data = imageFile.data.toString('base64');
            console.log("✅ Using in-memory file buffer for Base64 conversion.");

        } else if (imageFile.tempFilePath) {
            console.log("⚠️ File buffer missing/empty. Falling back to reading temp file path.");
            const fileBuffer = fs.readFileSync(imageFile.tempFilePath);
            base64Data = fileBuffer.toString('base64');
        }   
        
        if (!base64Data) {
            throw new Error('File data could not be converted to Base64 from memory or disk.');
        }

        if (imageFile.tempFilePath) safeUnlink(imageFile.tempFilePath); 
        
        const aiResult = await analyzeImage(base64Data, mimeType);  

        res.status(200).json({
            success: true,
            ...aiResult, 
            message: 'Image analyzed successfully.'
        });

    } catch (error) {
        console.error('❌ CRASH: Unhandled error during AI image analysis. Full details:', error);
        
        const userMessage = error.message.includes('Base64')    
                             ? 'AI analysis failed: The image file could not be processed by the server.'
                             : 'AI analysis failed. Please fill out the form manually.';

        res.status(500).json({
            success: false,
            message: userMessage,
            errorDetail: error.message,
        });
    }
};

module.exports = exports;