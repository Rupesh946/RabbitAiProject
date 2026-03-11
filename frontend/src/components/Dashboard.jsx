import { Sparkles, DollarSign, Package, TrendingUp, AlertTriangle } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

// Simple metric card
const MetricCard = ({ title, value, icon: Icon, colorClass, bgColorClass }) => (
  <div className={`p-6 rounded-2xl ${bgColorClass} border ${colorClass.replace('text-', 'border-').replace('600', '100')} flex items-center`}>
    <div className={`p-4 rounded-xl ${colorClass.replace('text-', 'bg-').replace('600', '100')} mr-5`}>
      <Icon className={`w-8 h-8 ${colorClass}`} />
    </div>
    <div>
      <p className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-1">{title}</p>
      <p className={`text-2xl font-bold text-gray-900`}>{value}</p>
    </div>
  </div>
);

export default function Dashboard({ data }) {
  if (!data) return null;

  const { metrics, ai_summary, ai_provider, email_sent, email_transport } = data;
  const cancRate = metrics.cancellations?.cancellation_rate || 0;

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      
      {/* Header Banner */}
      <div className="bg-gradient-to-br from-primary-900 via-primary-800 to-indigo-900 rounded-3xl p-8 sm:p-10 shadow-lg text-white">
        <h1 className="text-3xl font-bold mb-2">Sales Insight Dashboard</h1>
        <p className="text-primary-200">
          Period: {metrics.date_range} • Analyzed {metrics.total_rows} rows  
        </p>
        
        {/* Email & AI Status badges */}
        <div className="flex flex-wrap gap-3 mt-6">
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-white/10 text-primary-100 border border-white/20 backdrop-blur-sm">
            🤖 AI: {ai_provider}
          </span>
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-white/10 text-primary-100 border border-white/20 backdrop-blur-sm">
            📧 Email: {email_sent ? `Delivered via ${email_transport}` : 'Skipped (No config)'}
          </span>
        </div>
      </div>

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard 
          title="Total Revenue" 
          value={`$${(metrics.total_revenue || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          icon={DollarSign}
          colorClass="text-emerald-600"
          bgColorClass="bg-white"
        />
        <MetricCard 
          title="Total Orders" 
          value={(metrics.total_orders || 0).toLocaleString()}
          icon={Package}
          colorClass="text-blue-600"
          bgColorClass="bg-white"
        />
        <MetricCard 
          title="Avg Order Value" 
          value={`$${(metrics.avg_order_value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          icon={TrendingUp}
          colorClass="text-amber-600"
          bgColorClass="bg-white"
        />
        <MetricCard 
          title="Top Category" 
          value={metrics.top_selling_category || 'N/A'}
          icon={Sparkles}
          colorClass="text-primary-600"
          bgColorClass="bg-white"
        />
      </div>

      {/* Cancellation Alert */}
      {cancRate > 0 && (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-r-xl shadow-sm flex items-start">
          <AlertTriangle className="h-6 w-6 text-red-500 mr-3 mt-0.5 flex-shrink-0" />
          <div>
            <h3 className="text-sm font-bold text-red-800">Cancellation Alert ({cancRate}%)</h3>
            <p className="text-sm text-red-700 mt-1">
              {metrics.cancellations.total_cancelled} orders were cancelled, resulting in <strong>${(metrics.cancellations.revenue_lost || 0).toLocaleString()}</strong> lost revenue.
              {metrics.cancellations.top_cancelled_categories?.length > 0 && ` Most affected: ${metrics.cancellations.top_cancelled_categories.join(', ')}.`}
            </p>
          </div>
        </div>
      )}

      {/* Main AI Summary Content */}
      <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="border-b border-gray-100 px-8 py-5 bg-gray-50/50 flex items-center justify-between">
          <h2 className="text-xl font-bold text-gray-900 flex items-center">
            <Sparkles className="w-5 h-5 text-primary-500 mr-2" />
            Executive Summary
          </h2>
        </div>
        <div className="p-8 prose prose-lg prose-primary max-w-none text-gray-700">
          {/* We use react-markdown to safely render the AI's markdown response */}
          <ReactMarkdown
            components={{
              h1: ({node, ...props}) => <h1 className="text-2xl font-bold text-gray-900 mb-4 mt-6 first:mt-0" {...props} />,
              h2: ({node, ...props}) => <h2 className="text-xl font-bold text-gray-900 mb-3 mt-6 border-b pb-2" {...props} />,
              h3: ({node, ...props}) => <h3 className="text-lg font-bold text-gray-900 mb-2 mt-4" {...props} />,
              p: ({node, ...props}) => <p className="mb-4 leading-relaxed" {...props} />,
              ul: ({node, ...props}) => <ul className="list-disc pl-5 mb-4 space-y-2" {...props} />,
              li: ({node, ...props}) => <li className="pl-1" {...props} />,
              strong: ({node, ...props}) => <strong className="font-semibold text-gray-900" {...props} />,
              blockquote: ({node, ...props}) => <blockquote className="border-l-4 border-primary-500 pl-4 py-1 my-4 bg-primary-50 text-gray-800 rounded-r text-base italic" {...props} />,
            }}
          >
            {ai_summary}
          </ReactMarkdown>
        </div>
      </div>

    </div>
  );
}
