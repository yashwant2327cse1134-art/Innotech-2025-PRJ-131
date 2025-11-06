const { GoogleGenAI } = require('@google/genai');

const ai = new GoogleGenAI({});

const VALID_CATEGORIES = [
    "Pothole", "Illegal Dumping/Garbage", "Water Leak/Pipe Burst", "Street Light Outage",
    "Damaged/Missing Road Signage", "Park/Playground Maintenance Issue", 
    "Malfunctioning Traffic Light", "General Road Hazard (Oil Spill, Debris)",
    "Fallen/Hazardous Tree or Branch", "Excessive Noise/Public Disturbance",
    "Broken/Damaged Sidewalk/Curb", "Stray/Dangerous Animals (Animal Control)",
    "Sewer/Drainage Backup", "Non-Emergency Public Safety Concern",
    "Encampment/Homelessness Concern", "Issue with Public Building/Property",
    "Other Unlisted City Issue"
];


function base64ToGenerativePart(base64Data, mimeType) {
    return {
        inlineData: {
            data: base64Data, 
            mimeType,
        },
    };
}


exports.analyzeImage = async (base64Data, mimeType) => {
    
    if (!base64Data) {
        throw new Error("Base64 image data is missing for AI analysis.");
    }
    
    const prompt = `Analyze this image of a civic complaint.
    1. Identify the main issue.
    2. Provide a short, actionable title (max 7 words).
    3. Write a detailed description (max 100 words).
    4. Choose the BEST matching category from this exact list: ${VALID_CATEGORIES.join(', ')}.

    Respond ONLY with a single JSON object. Do not include any extra text, markdown, or commentary.`;

    try {
        const imagePart = base64ToGenerativePart(base64Data, mimeType);

        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: [
                imagePart,
                { text: prompt }
            ],
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: "object",
                    properties: {
                        title: { type: "string" },
                        description: { type: "string" },
                        category: { type: "string", enum: VALID_CATEGORIES }
                    },
                    required: ["title", "description", "category"]
                }
            }
        });

        const jsonText = response.text.trim();
        const aiResult = JSON.parse(jsonText);
        
        return aiResult;

    } catch (error) {
        throw new Error(`Gemini analysis failed. Check API key/logs. Error: ${error.message}`);
    }
};