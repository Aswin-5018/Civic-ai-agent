const cloudinary = require('cloudinary').v2;
const fs = require('fs');

// Configure Cloudinary
if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
  });
} else {
  console.warn('Cloudinary environment variables missing. Falling back to local/placeholder image urls.');
}

const uploadToCloudinary = async (filePath) => {
  try {
    if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
      // Return a simulated cloud URL if keys are not set
      console.log('Using simulated Cloudinary upload');
      return 'https://images.unsplash.com/photo-1599740831146-5a69eed13247?auto=format&fit=crop&q=80&w=600';
    }

    const result = await cloudinary.uploader.upload(filePath, {
      folder: 'civic_pulse_complaints'
    });

    // Remove the temporary file from local disk
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    return result.secure_url;
  } catch (error) {
    console.error('Cloudinary upload error:', error);
    // Return a fallback placeholder instead of crashing
    return 'https://images.unsplash.com/photo-1584824486509-112e4181ff6b?auto=format&fit=crop&q=80&w=600';
  }
};

module.exports = { uploadToCloudinary };
