import { useState } from 'react';
import axios from 'axios';
import { Toaster, toast } from 'sonner';
import { Mail, BarChart3 } from 'lucide-react';

import UploadForm from './components/UploadForm';
import Dashboard from './components/Dashboard';

function App() {
  const [isLoading, setIsLoading] = useState(false);
  const [dashboardData, setDashboardData] = useState(null);

  const handleUpload = async (formData) => {
    setIsLoading(true);
    setDashboardData(null);
    
    // Use environment variable for API URL in production (Docker), fallback to localhost for dev
    const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/upload';

    try {
      const response = await axios.post(API_URL, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      if (response.data?.success) {
        toast.success("Analysis complete! Dashboard generated.");
        setDashboardData(response.data);
        
        // Check if email was sent
        if (response.data.email_sent) {
          toast.success(`Executive report sent to ${response.data.email_recipient}`);
        } else if (response.data.email_transport === null) {
          toast.info("Email skipped (Provider not configured in backend).");
        }
      }
    } catch (error) {
      console.error("Upload error:", error);
      const detail = error.response?.data?.detail || error.message || "An unknown error occurred.";
      toast.error(`Analysis failed: ${detail}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setDashboardData(null);
  };

  return (
    <div className="min-h-screen bg-gray-50 font-sans selection:bg-primary-200 selection:text-primary-900">
      <Toaster position="top-right" richColors />

      {/* Navigation Layer */}
      <nav className="bg-white border-b border-gray-100 shadow-sm sticky top-0 z-10 w-full">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center gap-2 cursor-pointer" onClick={handleReset}>
              <div className="bg-primary-600 p-2 rounded-lg text-white">
                <BarChart3 className="w-5 h-5" />
              </div>
              <span className="font-bold text-xl tracking-tight text-gray-900">
                Sales Insight Automator
              </span>
            </div>
            
            {dashboardData && (
              <button 
                onClick={handleReset}
                className="text-sm font-medium text-gray-500 hover:text-gray-900 transition-colors"
              >
                Start New Analysis
              </button>
            )}
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
        {!dashboardData ? (
          <div className="max-w-2xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="text-center mb-10">
              <h1 className="text-4xl font-extrabold text-gray-900 tracking-tight sm:text-5xl mb-4">
                Turn Raw Data into <span className="text-primary-600">Executive Insight</span>
              </h1>
              <p className="text-lg text-gray-600 max-w-xl mx-auto">
                Upload your sales data file and let our AI engine generate a comprehensive narrative report and extract key metrics instantly.
              </p>
            </div>
            
            <UploadForm 
              onSubmit={handleUpload} 
              isLoading={isLoading} 
            />
          </div>
        ) : (
          <Dashboard data={dashboardData} />
        )}
      </main>
      
      {/* Footer */}
      <footer className="mt-auto py-8 text-center text-sm text-gray-500 border-t border-gray-100 bg-white">
        Built with React, Tailwind CSS, Node.js & Google Gemini.
      </footer>
    </div>
  );
}

export default App;
