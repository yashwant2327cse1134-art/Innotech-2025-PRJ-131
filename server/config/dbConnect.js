
const mongoose = require('mongoose');
require('dotenv').config();

const connectDB = async () => {
    try {
        const conn = await mongoose.connect(process.env.MONGO_URI);

        console.log(`🎉 MongoDB Connected Successfully: ${conn.connection.host}`);
    } catch (err) {
        console.error(`❌ CRITICAL: MongoDB Connection Failed. Check MONGO_URI and IP access list. Error: ${err.message}`);
        
        process.exit(1); 
    }
};

module.exports = connectDB;