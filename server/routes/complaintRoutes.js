const express = require('express');
const {
    createComplaint,
    getMyComplaints,
    getAllComplaints,
    updateComplaintStatus,
    forwardComplaintEmail,
    submitVerification,
    getVerificationEvidence,
    verifyResolutionByAdmin,
    analyzeComplaintImage,
    publishReport,
    getNearbyComplaints,
} = require('../controllers/complaintController');
const { auth, isAdmin, isCitizen } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/analyze-image', auth, analyzeComplaintImage);

// Citizen routes
router.post('/create', auth, isCitizen, createComplaint);
router.get('/my-complaints', auth, isCitizen, getMyComplaints);
router.post('/:complaintId/verify', auth, isCitizen, submitVerification);
router.get('/nearby', auth, isCitizen, getNearbyComplaints);


// Admin routes
router.get('/all', auth, isAdmin, getAllComplaints);
router.put('/:complaintId/status', auth, isAdmin, updateComplaintStatus);
router.post('/publish-report', auth, isAdmin, publishReport);

// Admin Forward Complaint to Department Email
router.post('/:complaintId/forward', auth, isAdmin, forwardComplaintEmail);

// Admin route for viewing citizen verification evidence
router.get('/:complaintId/verification/:verificationId', auth, isAdmin, getVerificationEvidence);

// Admin finalization route
router.post('/:complaintId/admin-verify', auth, isAdmin, verifyResolutionByAdmin);


module.exports = router;