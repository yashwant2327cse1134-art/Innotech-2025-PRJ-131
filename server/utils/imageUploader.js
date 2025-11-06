const cloudinary = require('cloudinary').v2;
const fs = require('fs');
const path = require('path');

const uploadFileToCloudinary = async (file, folder) => {
    try {
        const base64Data = Buffer.from(file.data).toString('base64');
        const dataUri = `data:${file.mimetype};base64,${base64Data}`;

        const result = await cloudinary.uploader.upload(dataUri, {
            folder,
            resource_type: 'auto',
        });

        return {
            location: 'cloudinary',
            url: result.secure_url,
            publicId: result.public_id || null,
        };
    } catch (error) {
        console.error('❌ Cloudinary upload failed in utility:', error);
        throw error;
    }
};


exports.uploadImageToCloudinary = async (file, folder = 'misc') => {
    const isCloudinaryConfigured = !!cloudinary.config().api_key; 

    if (isCloudinaryConfigured) {
        console.log(`✅ Cloudinary configured. Attempting to upload ${file.name} to cloud.`);
        return await uploadFileToCloudinary(file, folder); 
    } else {
        console.log(`⚠️ Cloudinary not configured. Forced fallback.`);
        throw new Error("Cloudinary not configured. Forced fallback.");
    }
};