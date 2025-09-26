import React, { useState } from 'react';
import { Upload, FileText, CheckCircle, XCircle, AlertCircle, Loader } from 'lucide-react';

function App() {
  const [file, setFile] = useState(null);
  const [jobDescription, setJobDescription] = useState('');
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [analysisType, setAnalysisType] = useState('');

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      if (selectedFile.type === 'application/pdf' || selectedFile.type === 'text/plain') {
        setFile(selectedFile);
        setError('');
      } else {
        setError('Please upload a PDF or TXT file');
        setFile(null);
      }
    }
  };

  const getScoreColor = (score) => {
    if (score >= 80) return 'score-excellent';
    if (score >= 60) return 'score-good';
    if (score >= 40) return 'score-fair';
    return 'score-poor';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!file) {
      setError('Please select a resume file');
      return;
    }

    setLoading(true);
    setError('');
    setAnalysis(null);
    setAnalysisType('');

    const formData = new FormData();
    formData.append('resume', file);
    formData.append('jobDescription', jobDescription);

    try {
      // FIX: Call the backend server on port 5000
      const response = await fetch('http://localhost:3000/api/analyze', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to analyze resume');
      }

      if (!data.analysis) {
        throw new Error('No analysis data received from server');
      }

      setAnalysis(data.analysis);
      setAnalysisType(data.analysisType || 'basic');
    } catch (err) {
      console.error('API Error:', err);
      setError(err.message || 'Failed to analyze resume. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Safe array access functions
  const getMissingKeywords = () => {
    return analysis?.missingKeywords || [];
  };

  const getStrengths = () => {
    return analysis?.strengths || [];
  };

  const getWeaknesses = () => {
    return analysis?.weaknesses || [];
  };

  const getSuggestions = () => {
    return analysis?.suggestions || [];
  };

  const getGrammarIssues = () => {
    return analysis?.grammarIssues?.issues || [];
  };

  const getGrammarScore = () => {
    return analysis?.grammarIssues?.score || 0;
  };

  const getAtsScore = () => {
    return analysis?.atsScore || 0;
  };

  const getOverallScore = () => {
    return analysis?.overallScore || 0;
  };

  const getSummary = () => {
    return analysis?.summary || 'Analysis completed';
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            AI Resume Analyzer
          </h1>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            Get instant feedback on your resume. AI-powered analysis for missing keywords, 
            grammar issues, and ATS optimization.
          </p>
        </div>

        {/* Main Content */}
        <div className="max-w-4xl mx-auto">
          {/* Upload Section */}
          <div className="bg-white rounded-2xl shadow-xl p-8 mb-8">
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* File Upload */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  Upload Your Resume
                </label>
                <div className="flex items-center justify-center w-full">
                  <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer bg-gray-50 hover:bg-gray-100 transition-colors">
                    <div className="flex flex-col items-center justify-center pt-5 pb-6">
                      <Upload className="w-8 h-8 mb-3 text-gray-400" />
                      <p className="mb-2 text-sm text-gray-500">
                        <span className="font-semibold">Click to upload</span> or drag and drop
                      </p>
                      <p className="text-xs text-gray-500">PDF or TXT (MAX. 5MB)</p>
                    </div>
                    <input 
                      type="file" 
                      className="hidden" 
                      accept=".pdf,.txt"
                      onChange={handleFileChange}
                    />
                  </label>
                </div>
                {file && (
                  <div className="mt-3 flex items-center text-sm text-gray-600">
                    <FileText className="w-4 h-4 mr-2" />
                    {file.name}
                  </div>
                )}
              </div>

              {/* Job Description (Optional) */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  Target Job Description (Optional)
                </label>
                <textarea
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  placeholder="Paste the job description here for targeted analysis..."
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                  rows={4}
                />
                <p className="text-sm text-gray-500 mt-1">
                  {jobDescription ? `Job description provided (${jobDescription.length} characters)` : 'No job description provided - analysis will be generic'}
                </p>
              </div>

              {/* Error Message */}
              {error && (
                <div className="flex items-center p-4 text-sm text-red-800 bg-red-50 rounded-lg">
                  <AlertCircle className="w-4 h-4 mr-2" />
                  {error}
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading || !file}
                className="w-full bg-blue-600 text-white py-3 px-6 rounded-lg font-medium hover:bg-blue-700 focus:ring-4 focus:ring-blue-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {loading ? (
                  <span className="flex items-center justify-center">
                    <Loader className="w-4 h-4 mr-2 animate-spin" />
                    Analyzing Resume...
                  </span>
                ) : (
                  'Analyze Resume'
                )}
              </button>
            </form>
          </div>

          {/* Results Section */}
          {analysis && (
            <div className="bg-white rounded-2xl shadow-xl p-8 space-y-8">
              {/* Analysis Type Indicator */}
              <div className="text-center">
                <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${
                  analysisType === 'ai' 
                    ? 'bg-green-100 text-green-800' 
                    : 'bg-yellow-100 text-yellow-800'
                }`}>
                  {analysisType === 'ai' ? '🤖 AI Analysis' : '📊 Basic Analysis'}
                  {jobDescription && ' (Job-specific)'}
                </span>
              </div>

              {/* Overall Score */}
              <div className="text-center">
                <h2 className="text-2xl font-bold text-gray-900 mb-4">Analysis Results</h2>
                <div className={`inline-flex items-center justify-center w-32 h-32 rounded-full border-8 ${getScoreColor(getOverallScore())}`}>
                  <span className="text-3xl font-bold">{getOverallScore()}</span>
                </div>
                <p className="mt-4 text-lg text-gray-600">{getSummary()}</p>
                {jobDescription && (
                  <p className="mt-2 text-sm text-blue-600">
                    ✓ Analysis tailored to your job description
                  </p>
                )}
              </div>

              {/* Scores Grid */}
              <div className="grid md:grid-cols-2 gap-6">
                <div className={`p-6 rounded-lg border-2 ${getScoreColor(getAtsScore())}`}>
                  <h3 className="font-semibold text-lg mb-2">ATS Score</h3>
                  <div className="text-3xl font-bold mb-2">{getAtsScore()}/100</div>
                  <p className="text-sm text-gray-600">Applicant Tracking System compatibility</p>
                  {jobDescription && (
                    <p className="text-xs text-blue-600 mt-1">✓ Job-specific keyword matching</p>
                  )}
                </div>
                
                <div className={`p-6 rounded-lg border-2 ${getScoreColor(getGrammarScore())}`}>
                  <h3 className="font-semibold text-lg mb-2">Grammar Score</h3>
                  <div className="text-3xl font-bold mb-2">{getGrammarScore()}/100</div>
                  <p className="text-sm text-gray-600">Writing quality and grammar</p>
                </div>
              </div>

              {/* Strengths & Weaknesses */}
              <div className="grid md:grid-cols-2 gap-8">
                {/* Strengths */}
                <div>
                  <h3 className="font-semibold text-lg mb-4 flex items-center text-green-600">
                    <CheckCircle className="w-5 h-5 mr-2" />
                    Strengths
                  </h3>
                  <ul className="space-y-2">
                    {getStrengths().map((strength, index) => (
                      <li key={index} className="flex items-start">
                        <CheckCircle className="w-4 h-4 text-green-500 mr-2 mt-1 flex-shrink-0" />
                        <span>{strength}</span>
                      </li>
                    ))}
                    {getStrengths().length === 0 && (
                      <li className="text-gray-500">No strengths identified</li>
                    )}
                  </ul>
                </div>

                {/* Weaknesses */}
                <div>
                  <h3 className="font-semibold text-lg mb-4 flex items-center text-red-600">
                    <XCircle className="w-5 h-5 mr-2" />
                    Areas for Improvement
                  </h3>
                  <ul className="space-y-2">
                    {getWeaknesses().map((weakness, index) => (
                      <li key={index} className="flex items-start">
                        <XCircle className="w-4 h-4 text-red-500 mr-2 mt-1 flex-shrink-0" />
                        <span>{weakness}</span>
                      </li>
                    ))}
                    {getWeaknesses().length === 0 && (
                      <li className="text-gray-500">No weaknesses identified</li>
                    )}
                  </ul>
                </div>
              </div>

              {/* Missing Keywords */}
              {getMissingKeywords().length > 0 && (
                <div>
                  <h3 className="font-semibold text-lg mb-4">
                    Missing Keywords {jobDescription && '(Based on Job Description)'}
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {getMissingKeywords().map((keyword, index) => (
                      <span key={index} className="px-3 py-1 bg-yellow-100 text-yellow-800 rounded-full text-sm">
                        {keyword}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Grammar Issues */}
              {getGrammarIssues().length > 0 && (
                <div>
                  <h3 className="font-semibold text-lg mb-4">Grammar & Writing Issues</h3>
                  <div className="space-y-3">
                    {getGrammarIssues().slice(0, 5).map((issue, index) => (
                      <div key={index} className="p-3 bg-red-50 rounded-lg">
                        <p className="font-medium text-red-800">"{issue.text}"</p>
                        <p className="text-sm text-gray-600 mt-1">{issue.context}</p>
                        <p className="text-sm text-green-700 mt-1">
                          <strong>Suggestion:</strong> {issue.suggestion}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Suggestions */}
              <div>
                <h3 className="font-semibold text-lg mb-4">
                  Recommendations {jobDescription && '(Job-specific)'}
                </h3>
                <ul className="space-y-2">
                  {getSuggestions().map((suggestion, index) => (
                    <li key={index} className="flex items-start">
                      <AlertCircle className="w-4 h-4 text-blue-500 mr-2 mt-1 flex-shrink-0" />
                      <span>{suggestion}</span>
                    </li>
                  ))}
                  {getSuggestions().length === 0 && (
                    <li className="text-gray-500">No specific recommendations</li>
                  )}
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;