const express = require('express');
const cors = require('cors');
const multer = require('multer');
const pdf = require('pdf-parse');
const fs = require('fs');
require('dotenv').config();

const app = express();
const port = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static('uploads'));

// Multer config
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname),
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    if (['application/pdf', 'text/plain'].includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF and TXT files are allowed'), false);
    }
  },
  limits: { fileSize: 5 * 1024 * 1024 },
});

// Ensure uploads folder exists
if (!fs.existsSync('uploads')) fs.mkdirSync('uploads');

// Extract text from PDF
async function extractTextFromPDF(buffer) {
  try {
    const data = await pdf(buffer);
    return data.text;
  } catch {
    throw new Error('Error extracting text from PDF');
  }
}

// Enhanced local analysis with job description processing
function enhancedLocalAnalysis(text, jobDescription = '') {
  const commonKeywords = [
    'javascript', 'python', 'react', 'node', 'express', 'mongodb', 'sql', 
    'html', 'css', 'git', 'typescript', 'java', 'aws', 'docker', 'kubernetes'
  ];
  
  const foundKeywords = commonKeywords.filter(k => text.toLowerCase().includes(k));
  const missingKeywords = commonKeywords.filter(k => !text.toLowerCase().includes(k)).slice(0, 6);

  // Job-specific keyword extraction
  let jobKeywords = [];
  let jobSpecificFeedback = [];
  
  if (jobDescription) {
    jobKeywords = jobDescription.toLowerCase().match(/\b[a-z]{4,}\b/g) || [];
    const missingJobKeywords = jobKeywords.filter(kw => 
      !text.toLowerCase().includes(kw)
    ).slice(0, 4);
    
    if (missingJobKeywords.length > 0) {
      jobSpecificFeedback = [`Missing job-specific keywords: ${missingJobKeywords.join(', ')}`];
    }
  }

  let score = 50;
  if (text.length > 500) score += 10;
  if (foundKeywords.length > 3) score += 20;
  if (text.includes('experience') && text.includes('education')) score += 10;
  if (text.includes('@') || text.includes('email')) score += 5;
  if (text.match(/\d{10}/) || text.includes('phone')) score += 5;
  if (jobDescription && jobSpecificFeedback.length === 0) score += 5;
  
  score = Math.min(score, 85);

  return {
    atsScore: score - 10,
    summary: jobDescription 
      ? "Basic analysis with job description matching completed. For AI-powered insights, ensure OpenRouter API key is configured."
      : "Basic resume analysis completed. Add a job description for targeted feedback.",
    strengths: foundKeywords.length
      ? [
          `Contains ${foundKeywords.length} technical keywords`,
          'Basic resume structure present',
          ...(jobDescription ? ['Job description provided for analysis'] : [])
        ]
      : ['Basic resume structure present'],
    weaknesses: [
      ...jobSpecificFeedback,
      'Limited AI analysis available',
      'Configure OpenRouter API for detailed AI feedback'
    ],
    missingKeywords: jobDescription ? missingKeywords.slice(0, 3) : missingKeywords,
    suggestions: [
      'Add quantifiable achievements with numbers',
      'Use action verbs in experience descriptions',
      'Tailor skills to match target job requirements',
      'Configure OpenRouter API key for AI analysis'
    ],
    grammarIssues: { issues: [], score: 80 },
    overallScore: score,
  };
}

// OpenRouter API Function
async function callOpenRouterAPI(prompt) {
  if (!process.env.OPENROUTER_API_KEY) {
    throw new Error('OpenRouter API key not configured');
  }

  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "http://localhost:3000",
      "X-Title": "AI Resume Analyzer"
    },
    body: JSON.stringify({
      model: "google/gemma-2-9b-it:free", // Free model option
      messages: [
        { 
          role: "system", 
          content: "You are an expert resume analyst and HR professional. Provide detailed, constructive feedback on resumes. Always return valid JSON format without any additional text." 
        },
        { 
          role: "user", 
          content: prompt 
        }
      ],
      max_tokens: 2000,
      temperature: 0.3
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`OpenRouter API error: ${response.status} - ${errorText}`);
  }

  const data = await response.json();
  
  if (!data.choices || !data.choices[0] || !data.choices[0].message) {
    throw new Error('Invalid response format from OpenRouter');
  }

  return data.choices[0].message.content;
}

// Main analysis function - OpenRouter only
async function analyzeResume(text, jobDescription = '') {
  const truncatedText = text.length > 2500 ? text.substring(0, 2500) + '...' : text;
  
  const prompt = `
    Analyze the following resume and provide a comprehensive assessment. Focus on:

    RESUME TEXT:
    ${truncatedText}

    ${jobDescription ? `TARGET JOB DESCRIPTION: ${jobDescription}` : ''}

    Please provide analysis in this exact JSON format:
    {
      "atsScore": number (0-100),
      "summary": string,
      "strengths": string[],
      "weaknesses": string[],
      "missingKeywords": string[],
      "suggestions": string[],
      "grammarIssues": {
        "issues": Array<{text: string, suggestion: string, context: string}>,
        "score": number (0-100)
      },
      "overallScore": number (0-100)
    }

    Be critical but constructive. Focus on actionable feedback. Return ONLY valid JSON, no other text.
  `;

  try {
    // Try OpenRouter first
    console.log('Attempting OpenRouter analysis...');
    const analysisText = await callOpenRouterAPI(prompt);
    
    // Extract JSON from response
    const jsonMatch = analysisText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const result = JSON.parse(jsonMatch[0]);
      console.log('✓ OpenRouter analysis successful');
      return result;
    } else {
      throw new Error('OpenRouter returned invalid JSON format');
    }
  } catch (error) {
    console.log('OpenRouter failed:', error.message);
    console.log('Falling back to enhanced local analysis');
    return enhancedLocalAnalysis(text, jobDescription);
  }
}

// Routes
app.post('/api/analyze', upload.single('resume'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    let text = '';
    const jobDescription = req.body.jobDescription || '';

    if (req.file.mimetype === 'application/pdf') {
      text = await extractTextFromPDF(fs.readFileSync(req.file.path));
      console.log(text);
      
    } else if (req.file.mimetype === 'text/plain') {
      text = fs.readFileSync(req.file.path, 'utf8');
    }

    if (!text || text.trim().length < 50) {
      return res.status(400).json({ error: 'Resume text is too short or could not be extracted' });
    }

    const analysis = await analyzeResume(text, jobDescription);
    
    // Clean up uploaded file
    if (fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }

    res.json({ 
      success: true, 
      analysis, 
      textLength: text.length, 
      analysisType: analysis.summary.includes('Basic analysis') ? 'basic' : 'ai',
      usedService: analysis.summary.includes('Basic analysis') ? 'local' : 'openrouter'
    });

  } catch (error) {
    console.error('Analysis error:', error);
    
    // Clean up file if it exists
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }

    res.status(500).json({ error: 'Failed to analyze resume: ' + error.message });
  }
});

// Direct text analysis endpoint (alternative to file upload)
app.post('/api/analyze-text', async (req, res) => {
  try {
    const { text, jobDescription } = req.body;
    
    if (!text || text.trim().length < 50) {
      return res.status(400).json({ error: 'Text is too short' });
    }

    const analysis = await analyzeResume(text, jobDescription || '');

    res.json({ 
      success: true, 
      analysis, 
      textLength: text.length, 
      analysisType: analysis.summary.includes('Basic analysis') ? 'basic' : 'ai',
      usedService: analysis.summary.includes('Basic analysis') ? 'local' : 'openrouter'
    });

  } catch (error) {
    console.error('Text analysis error:', error);
    res.status(500).json({ error: 'Failed to analyze text: ' + error.message });
  }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'Server is running',
    timestamp: new Date().toISOString(),
    service: 'OpenRouter AI Resume Analyzer',
    openRouterConfigured: !!process.env.OPENROUTER_API_KEY,
    message: process.env.OPENROUTER_API_KEY 
      ? 'OpenRouter API is configured and ready' 
      : 'Using enhanced local analysis (add OPENROUTER_API_KEY for AI features)'
  });
});

app.listen(port, () => {
  console.log(`🚀 Server running on port ${port}`);
  console.log(`📊 AI Resume Analyzer - OpenRouter Edition`);
  console.log(`🔗 OpenRouter configured: ${process.env.OPENROUTER_API_KEY ? 'YES' : 'NO'}`);
  if (!process.env.OPENROUTER_API_KEY) {
    console.log(`💡 Get free API key at: https://openrouter.ai/settings/keys`);
  }
});