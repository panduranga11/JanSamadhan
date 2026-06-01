import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles, Building2, Zap, MapPin, FileText, Target,
  ChevronRight, RefreshCw, ShieldAlert, AlertTriangle, Info, CheckCircle2
} from 'lucide-react';

const PRIORITY_CONFIG = {
  Critical: {
    color: 'text-red-600 dark:text-red-400',
    bg:    'bg-red-50 dark:bg-red-900/20',
    ring:  'ring-red-200 dark:ring-red-800',
    bar:   'bg-red-500',
    icon:  <ShieldAlert className="w-3.5 h-3.5" />,
  },
  High: {
    color: 'text-orange-600 dark:text-orange-400',
    bg:    'bg-orange-50 dark:bg-orange-900/20',
    ring:  'ring-orange-200 dark:ring-orange-800',
    bar:   'bg-orange-500',
    icon:  <AlertTriangle className="w-3.5 h-3.5" />,
  },
  Medium: {
    color: 'text-amber-600 dark:text-amber-400',
    bg:    'bg-amber-50 dark:bg-amber-900/20',
    ring:  'ring-amber-200 dark:ring-amber-800',
    bar:   'bg-amber-400',
    icon:  <Info className="w-3.5 h-3.5" />,
  },
  Low: {
    color: 'text-green-600 dark:text-green-400',
    bg:    'bg-green-50 dark:bg-green-900/20',
    ring:  'ring-green-200 dark:ring-green-800',
    bar:   'bg-green-500',
    icon:  <CheckCircle2 className="w-3.5 h-3.5" />,
  },
};

const confidenceLabel = (score) => {
  if (score >= 85) return { label: 'Very High', color: 'text-green-600 dark:text-green-400' };
  if (score >= 70) return { label: 'High',      color: 'text-blue-600 dark:text-blue-400'  };
  if (score >= 50) return { label: 'Moderate',  color: 'text-amber-600 dark:text-amber-400' };
  return                  { label: 'Low',       color: 'text-red-600 dark:text-red-400'    };
};

const staggerContainer = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07 } },
};
const fadeUp = {
  hidden: { opacity: 0, y: 12 },
  show:   { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' } },
};

/**
 * AIAnalysisPanel
 * Props:
 *   result   — AI analysis object from the server
 *   onApply  — called with { category_id, location } when user applies suggestions
 *   onRetry  — called when user clicks "Re-analyze"
 *   applied  — boolean, whether suggestions have been applied
 */
const AIAnalysisPanel = ({ result, onApply, onRetry, applied }) => {
  if (!result) return null;

  const priority   = PRIORITY_CONFIG[result.priority] || PRIORITY_CONFIG.Medium;
  const confidence = confidenceLabel(result.confidence);

  return (
    <AnimatePresence>
      <motion.div
        key="ai-panel"
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -10, scale: 0.98 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="relative rounded-xl border border-brand-primary/20 dark:border-brand-primary/30 overflow-hidden"
        style={{ background: 'linear-gradient(135deg, rgba(99,102,241,0.04) 0%, rgba(168,85,247,0.04) 100%)' }}
      >
        {/* Animated gradient top border */}
        <div
          className="absolute top-0 left-0 right-0 h-0.5"
          style={{ background: 'linear-gradient(90deg, #6366f1, #a855f7, #ec4899, #6366f1)', backgroundSize: '200% 100%', animation: 'shimmer 3s linear infinite' }}
        />

        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-brand-primary/10 dark:border-brand-primary/20">
          <div className="flex items-center gap-2">
            <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 shadow-sm">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="text-sm font-semibold text-gray-800 dark:text-gray-100 leading-none">AI Analysis</p>
              <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">Powered by Gemini</p>
            </div>
          </div>

          {/* Confidence meter */}
          <div className="text-right">
            <p className={`text-xs font-semibold ${confidence.color}`}>{confidence.label} Confidence</p>
            <div className="flex items-center gap-1.5 mt-1">
              <div className="w-24 h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-purple-500"
                  initial={{ width: 0 }}
                  animate={{ width: `${result.confidence}%` }}
                  transition={{ duration: 0.8, delay: 0.3, ease: 'easeOut' }}
                />
              </div>
              <span className="text-xs font-bold text-gray-600 dark:text-gray-300">{result.confidence}%</span>
            </div>
          </div>
        </div>

        {/* Result cards */}
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          animate="show"
          className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-5"
        >
          {/* Department / Category */}
          <motion.div variants={fadeUp} className="flex items-start gap-3 p-3 rounded-lg bg-white/60 dark:bg-gray-800/40 backdrop-blur-sm border border-gray-100 dark:border-gray-700/50">
            <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-900/40 flex items-center justify-center">
              <Building2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-gray-400 dark:text-gray-500 uppercase tracking-wider">Department</p>
              <p className="text-sm font-semibold text-gray-800 dark:text-gray-100 mt-0.5 truncate">{result.category_name}</p>
            </div>
          </motion.div>

          {/* Priority */}
          <motion.div variants={fadeUp} className={`flex items-start gap-3 p-3 rounded-lg backdrop-blur-sm border ${priority.bg} ring-1 ${priority.ring}`}>
            <div className={`flex-shrink-0 w-8 h-8 rounded-lg ${priority.bg} flex items-center justify-center`}>
              <Zap className={`w-4 h-4 ${priority.color}`} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-gray-400 dark:text-gray-500 uppercase tracking-wider">Priority</p>
              <div className={`flex items-center gap-1.5 mt-0.5`}>
                <span className={priority.color}>{priority.icon}</span>
                <p className={`text-sm font-bold ${priority.color}`}>{result.priority}</p>
              </div>
            </div>
          </motion.div>

          {/* Location */}
          {result.location && (
            <motion.div variants={fadeUp} className="flex items-start gap-3 p-3 rounded-lg bg-white/60 dark:bg-gray-800/40 backdrop-blur-sm border border-gray-100 dark:border-gray-700/50">
              <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center">
                <MapPin className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-gray-400 dark:text-gray-500 uppercase tracking-wider">Extracted Location</p>
                <p className="text-sm font-semibold text-gray-800 dark:text-gray-100 mt-0.5">{result.location}</p>
              </div>
            </motion.div>
          )}

          {/* Summary */}
          <motion.div variants={fadeUp} className={`flex items-start gap-3 p-3 rounded-lg bg-white/60 dark:bg-gray-800/40 backdrop-blur-sm border border-gray-100 dark:border-gray-700/50 ${!result.location ? 'sm:col-span-2' : ''}`}>
            <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-violet-100 dark:bg-violet-900/40 flex items-center justify-center">
              <FileText className="w-4 h-4 text-violet-600 dark:text-violet-400" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-gray-400 dark:text-gray-500 uppercase tracking-wider">AI Summary</p>
              <p className="text-sm text-gray-700 dark:text-gray-300 mt-0.5 leading-relaxed">{result.summary}</p>
            </div>
          </motion.div>

          {/* Reasoning (collapsed info) */}
          {result.reasoning && (
            <motion.div variants={fadeUp} className="sm:col-span-2 flex items-start gap-2 px-3 py-2 rounded-lg bg-blue-50/60 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-800/30">
              <Target className="w-3.5 h-3.5 text-blue-500 dark:text-blue-400 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-blue-700 dark:text-blue-300 leading-relaxed">{result.reasoning}</p>
            </motion.div>
          )}
        </motion.div>

        {/* Action footer */}
        <motion.div
          variants={fadeUp}
          initial="hidden"
          animate="show"
          className="flex items-center justify-between gap-3 px-5 pb-4"
        >
          <button
            type="button"
            onClick={onRetry}
            className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Re-analyze
          </button>

          {!applied ? (
            <button
              type="button"
              onClick={() => onApply({ category_id: result.category_id, location: result.location })}
              className="flex items-center gap-1.5 px-4 py-1.5 bg-gradient-to-r from-indigo-500 to-purple-600 text-white text-xs font-semibold rounded-lg shadow-sm hover:shadow-md hover:from-indigo-600 hover:to-purple-700 transition-all active:scale-95"
            >
              Apply Suggestions
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <div className="flex items-center gap-1.5 text-xs text-green-600 dark:text-green-400 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Suggestions applied — you can still edit
            </div>
          )}
        </motion.div>

        <style>{`
          @keyframes shimmer {
            0%   { background-position: 0% 50%; }
            100% { background-position: 200% 50%; }
          }
        `}</style>
      </motion.div>
    </AnimatePresence>
  );
};

export default AIAnalysisPanel;
