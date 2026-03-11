import { useState, useRef } from 'react';
import { UploadCloud, File, X, Mail, Sparkles } from 'lucide-react';
import clsx from 'clsx';
import { twMerge } from 'tailwind-merge';

// Helper for Tailwind classes
export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export default function UploadForm({ onSubmit, isLoading, statusMsg }) {
  const [file, setFile] = useState(null);
  const [email, setEmail] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const inputRef = useRef(null);

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
    }
  };

  const handleFile = (newFile) => {
    const validTypes = ['text/csv', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'text/plain'];
    const validExts = ['.csv', '.xlsx'];
    
    // Check if valid
    const isExtValid = validExts.some(ext => newFile.name.toLowerCase().endsWith(ext));
    if (validTypes.includes(newFile.type) || isExtValid) {
      setFile(newFile);
    } else {
      alert("Please upload a valid CSV or XLSX file.");
    }
  };

  const onButtonClick = () => {
    inputRef.current.click();
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!file || !email) return;
    const formData = new FormData();
    formData.append('file', file);
    formData.append('email', email);
    onSubmit(formData);
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
      <div className="text-center md:text-left mb-8">
        <h2 className="text-2xl font-bold text-gray-900">Upload Sales Data</h2>
        <p className="text-gray-500 mt-2">Upload a CSV or XLSX file to generate an AI-powered executive summary.</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* File Dropzone */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Data File</label>
          {!file ? (
            <div 
              className={cn(
                "relative flex justify-center items-center px-6 pt-10 pb-12 border-2 border-dashed rounded-xl transition-all duration-200",
                dragActive ? "border-primary-500 bg-primary-50" : "border-gray-300 bg-gray-50 hover:bg-gray-100 placeholder"
              )}
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
              onClick={onButtonClick}
            >
              <input 
                ref={inputRef}
                type="file"
                className="hidden"
                accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                onChange={handleChange}
              />
              <div className="text-center cursor-pointer">
                <div className="bg-white p-4 rounded-full shadow-sm inline-flex mb-4">
                  <UploadCloud className="h-8 w-8 text-primary-500" />
                </div>
                <div className="flex text-sm text-gray-600 justify-center">
                  <span className="font-semibold text-primary-600 hover:text-primary-500">Upload a file</span>
                  <p className="pl-1">or drag and drop</p>
                </div>
                <p className="text-xs text-gray-500 mt-2">CSV or XLSX up to 10MB</p>
              </div>
            </div>
          ) : (
            <div className="flex items-center p-4 bg-primary-50 border border-primary-100 rounded-xl relative">
              <div className="bg-white p-2 rounded-lg mr-4">
                <File className="h-6 w-6 text-primary-500" />
              </div>
              <div className="flex-1 truncate">
                <p className="text-sm font-medium text-gray-900 truncate">{file.name}</p>
                <p className="text-xs text-gray-500">{(file.size / 1024).toFixed(1)} KB</p>
              </div>
              <button 
                type="button" 
                onClick={() => setFile(null)}
                className="p-1 hover:bg-primary-100 rounded-md transition-colors text-gray-500 hover:text-gray-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          )}
        </div>

        {/* Email Input */}
        <div>
          <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">Recipient Email</label>
          <div className="relative rounded-xl shadow-sm">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Mail className="h-5 w-5 text-gray-400" />
            </div>
            <input
              type="email"
              id="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="focus:ring-primary-500 focus:border-primary-500 block w-full pl-10 py-3 sm:text-sm border-gray-300 rounded-xl bg-gray-50 border outline-none transition-shadow"
              placeholder="executive@company.com"
            />
          </div>
        </div>

        {/* Status Message */}
        {statusMsg && (
          <div className={cn(
            "p-4 rounded-xl text-sm",
            statusMsg.type === 'error' ? "bg-red-50 text-red-800 border border-red-100" : "bg-blue-50 text-blue-800 border border-blue-100"
          )}>
            {statusMsg.text}
          </div>
        )}

        {/* Submit */}
        <button
          type="submit"
          disabled={!file || !email || isLoading}
          className="w-full flex justify-center py-3.5 px-4 border border-transparent rounded-xl shadow-sm text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
        >
          {isLoading ? (
            <div className="flex items-center">
              <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              Processing via AI...
            </div>
          ) : (
            <div className="flex items-center">
              <Sparkles className="w-4 h-4 mr-2" />
              Generate Insight Report
            </div>
          )}
        </button>
      </form>
    </div>
  );
}
