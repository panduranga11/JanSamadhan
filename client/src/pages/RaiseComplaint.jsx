import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { createComplaint, getCategories, analyzeComplaint } from '../services/complaintService';
import {
  Loader2, Upload, MapPin, AlertCircle, CheckCircle,
  Sparkles, ChevronDown, X, LocateFixed
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import AIAnalysisPanel from '../components/AIAnalysisPanel';

const MIN_DESCRIPTION_CHARS = 50;

const RaiseComplaint = () => {
    const navigate = useNavigate();
    const [loading, setLoading]           = useState(false);
    const [categories, setCategories]     = useState([]);
    const [success, setSuccess]           = useState(false);
    const [error, setError]               = useState('');
    const [imagePreview, setImagePreview] = useState(null);
    const [imageFile, setImageFile]       = useState(null);

    // AI state
    const [aiLoading, setAiLoading]   = useState(false);
    const [aiResult, setAiResult]     = useState(null);
    const [aiError, setAiError]       = useState('');
    const [aiApplied, setAiApplied]   = useState(false);
    const aiPanelRef                  = useRef(null);

    // Geolocation state
    const [geoLoading, setGeoLoading] = useState(false);
    const [geoError, setGeoError]     = useState('');

    const [formData, setFormData] = useState({
        title:       '',
        category_id: '',
        description: '',
        location:    '',
        latitude:    null,
        longitude:   null,
    });

    // Load categories from API on mount
    useEffect(() => {
        getCategories()
            .then(setCategories)
            .catch(() => setCategories([]));
    }, []);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
        // Reset AI state if description changes after analysis
        if (name === 'description') {
            setAiResult(null);
            setAiApplied(false);
            setAiError('');
        }
    };

    const handleImageChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setImageFile(file);
            setImagePreview(URL.createObjectURL(file));
        }
    };

    // ── Geolocation ──────────────────────────────────────────
    const handleUseMyLocation = () => {
        if (!navigator.geolocation) {
            setGeoError('Geolocation is not supported by your browser.');
            return;
        }
        setGeoLoading(true);
        setGeoError('');
        navigator.geolocation.getCurrentPosition(
            async (pos) => {
                const { latitude, longitude } = pos.coords;
                try {
                    // Reverse geocode using OpenStreetMap Nominatim (free, no key)
                    const res  = await fetch(
                        `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`,
                        { headers: { 'Accept-Language': 'en' } }
                    );
                    const data = await res.json();
                    const addr = data.display_name ||
                        [data.address?.road, data.address?.suburb, data.address?.city, data.address?.state]
                            .filter(Boolean).join(', ');
                    setFormData(prev => ({
                        ...prev,
                        location:  addr,
                        latitude,
                        longitude,
                    }));
                } catch {
                    // Fallback: just use coordinates as location string
                    setFormData(prev => ({
                        ...prev,
                        location:  `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`,
                        latitude,
                        longitude,
                    }));
                } finally {
                    setGeoLoading(false);
                }
            },
            (err) => {
                setGeoLoading(false);
                const msgs = {
                    1: 'Location access denied. Please allow location permission in your browser.',
                    2: 'Location unavailable. Try entering it manually.',
                    3: 'Location request timed out. Try again.',
                };
                setGeoError(msgs[err.code] || 'Could not get location.');
            },
            { timeout: 10000, maximumAge: 60000 }
        );
    };

    const handleRemoveImage = () => {
        setImageFile(null);
        setImagePreview(null);
    };

    // ── AI Analysis ─────────────────────────────────────────
    const handleAnalyze = async () => {
        setAiLoading(true);
        setAiError('');
        setAiResult(null);
        setAiApplied(false);
        try {
            const result = await analyzeComplaint(formData.description);
            setAiResult(result);
            // Scroll to panel
            setTimeout(() => aiPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 100);
        } catch (err) {
            setAiError(err.message || 'AI analysis failed. Please try again or categorize manually.');
        } finally {
            setAiLoading(false);
        }
    };

    const handleApplyAI = ({ category_id, location }) => {
        setFormData(prev => ({
            ...prev,
            category_id: category_id ? String(category_id) : prev.category_id,
            location:    location     || prev.location,
        }));
        setAiApplied(true);
    };

    const handleRetryAI = () => {
        setAiResult(null);
        setAiApplied(false);
        setAiError('');
        handleAnalyze();
    };

    // ── Submit ───────────────────────────────────────────────
    const handleSubmit = async (e) => {
        e.preventDefault();

        if (formData.description.trim().length < MIN_DESCRIPTION_CHARS) {
            setError(`Description must be at least ${MIN_DESCRIPTION_CHARS} characters. Please provide more details.`);
            return;
        }

        setLoading(true);
        setError('');
        try {
            const form = new FormData();
            form.append('title',       formData.title);
            form.append('category_id', formData.category_id);
            form.append('description', formData.description);
            form.append('location',    formData.location);
            if (formData.latitude)  form.append('latitude',  formData.latitude);
            if (formData.longitude) form.append('longitude', formData.longitude);
            if (aiResult)   form.append('ai_analysis', JSON.stringify(aiResult));
            if (aiResult?.priority) form.append('ai_priority', aiResult.priority);
            if (imageFile)  form.append('image', imageFile);

            await createComplaint(form);
            setSuccess(true);
            setTimeout(() => navigate('/my-complaints'), 1800);
        } catch (err) {
            setError(err.message || 'Failed to submit complaint. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const descLen           = formData.description.trim().length;
    const descEnoughForAI   = descLen >= 30;
    const descEnoughToSubmit = descLen >= MIN_DESCRIPTION_CHARS;
    const showAnalyzeBtn    = descEnoughForAI && !aiResult && !aiLoading;

    return (
        <div className="max-w-3xl mx-auto">
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-surface-light dark:bg-surface-dark rounded-2xl shadow-lg border border-border-light dark:border-border-dark p-8"
            >
                {/* Header */}
                <div className="mb-8 border-b border-border-light dark:border-border-dark pb-4">
                    <h1 className="text-2xl font-bold text-text-light dark:text-text-dark">Raise a Complaint</h1>
                    <p className="text-gray-500 dark:text-gray-400 mt-1">
                        Provide a detailed description and let AI automatically categorize and route your complaint.
                    </p>
                </div>

                {/* Success / Error banners */}
                <AnimatePresence>
                    {success && (
                        <motion.div
                            initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                            className="mb-6 flex items-center gap-2 text-green-600 bg-green-50 dark:bg-green-900/20 p-4 rounded-lg"
                        >
                            <CheckCircle className="w-5 h-5" />
                            <span>Complaint submitted successfully! Redirecting…</span>
                        </motion.div>
                    )}
                    {error && (
                        <motion.div
                            initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                            className="mb-6 flex items-center gap-2 text-red-600 bg-red-50 dark:bg-red-900/20 p-4 rounded-lg"
                        >
                            <AlertCircle className="w-5 h-5 flex-shrink-0" />
                            <span>{error}</span>
                        </motion.div>
                    )}
                </AnimatePresence>

                <form onSubmit={handleSubmit} className="space-y-6">
                    {/* Title */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Issue Title</label>
                        <input
                            type="text"
                            name="title"
                            value={formData.title}
                            onChange={handleChange}
                            required
                            placeholder="e.g., Street Light Not Working"
                            className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-4 py-2 text-text-light dark:text-text-dark focus:ring-2 focus:ring-brand-primary outline-none transition-all"
                        />
                    </div>

                    {/* Description — with AI trigger */}
                    <div>
                        <div className="flex items-center justify-between mb-1">
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                                Description
                                <span className="ml-1 text-xs font-normal text-gray-400">
                                    (min {MIN_DESCRIPTION_CHARS} characters)
                                </span>
                            </label>
                            {/* Character counter */}
                            <span className={`text-xs font-medium tabular-nums ${
                                descEnoughToSubmit
                                    ? 'text-green-600 dark:text-green-400'
                                    : descEnoughForAI
                                    ? 'text-amber-500 dark:text-amber-400'
                                    : 'text-gray-400'
                            }`}>
                                {descLen} / {MIN_DESCRIPTION_CHARS}
                            </span>
                        </div>
                        <div className="relative">
                            <textarea
                                name="description"
                                value={formData.description}
                                onChange={handleChange}
                                required
                                minLength={MIN_DESCRIPTION_CHARS}
                                rows="5"
                                placeholder={`Describe the issue in detail (at least ${MIN_DESCRIPTION_CHARS} characters)…`}
                                className={`w-full rounded-lg border bg-white dark:bg-gray-800 px-4 py-2 text-text-light dark:text-text-dark focus:ring-2 focus:ring-brand-primary outline-none transition-all resize-none ${
                                    descLen > 0 && !descEnoughToSubmit
                                        ? 'border-amber-400 dark:border-amber-600'
                                        : 'border-gray-300 dark:border-gray-600'
                                }`}
                            />
                            {/* Progress underline */}
                            <div className="absolute bottom-0 left-0 right-0 h-0.5 rounded-b-lg overflow-hidden bg-gray-100 dark:bg-gray-700">
                                <motion.div
                                    className={`h-full transition-colors duration-300 ${
                                        descEnoughToSubmit ? 'bg-green-500' : descEnoughForAI ? 'bg-amber-400' : 'bg-gray-300'
                                    }`}
                                    animate={{ width: `${Math.min(100, (descLen / MIN_DESCRIPTION_CHARS) * 100)}%` }}
                                    transition={{ duration: 0.2 }}
                                />
                            </div>
                        </div>

                        {/* Minimum chars hint */}
                        {descLen > 0 && !descEnoughToSubmit && (
                            <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
                                {MIN_DESCRIPTION_CHARS - descLen} more character{MIN_DESCRIPTION_CHARS - descLen !== 1 ? 's' : ''} needed to submit.
                            </p>
                        )}

                        {/* AI Analyze Button */}
                        <AnimatePresence>
                            {showAnalyzeBtn && (
                                <motion.button
                                    type="button"
                                    onClick={handleAnalyze}
                                    initial={{ opacity: 0, y: 6 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: 4 }}
                                    transition={{ duration: 0.25 }}
                                    className="mt-3 flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg
                                               bg-gradient-to-r from-indigo-500 to-purple-600 text-white
                                               shadow-md shadow-indigo-200 dark:shadow-indigo-900/30
                                               hover:from-indigo-600 hover:to-purple-700
                                               active:scale-95 transition-all duration-200"
                                    style={{ animation: 'pulse-glow 2.5s ease-in-out infinite' }}
                                >
                                    <Sparkles className="w-4 h-4" />
                                    Analyze with AI
                                </motion.button>
                            )}
                            {aiLoading && (
                                <motion.div
                                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                                    className="mt-3 flex items-center gap-2 text-sm text-indigo-600 dark:text-indigo-400"
                                >
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    <span>Analyzing with Gemini AI…</span>
                                    {/* Shimmer skeleton */}
                                    <div className="flex-1 ml-2 space-y-1.5">
                                        <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded animate-pulse w-3/4" />
                                        <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded animate-pulse w-1/2" />
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>

                    {/* AI Error */}
                    <AnimatePresence>
                        {aiError && (
                            <motion.div
                                initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                                className="flex items-start gap-2 text-sm text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 p-3 rounded-lg"
                            >
                                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                                <span>{aiError}</span>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* AI Analysis Panel */}
                    <div ref={aiPanelRef}>
                        <AnimatePresence>
                            {aiResult && (
                                <AIAnalysisPanel
                                    result={aiResult}
                                    onApply={handleApplyAI}
                                    onRetry={handleRetryAI}
                                    applied={aiApplied}
                                />
                            )}
                        </AnimatePresence>
                    </div>

                    {/* Category + Location row */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Category
                                {aiApplied && (
                                    <span className="ml-2 text-xs font-normal text-indigo-600 dark:text-indigo-400 inline-flex items-center gap-0.5">
                                        <Sparkles className="w-3 h-3" /> AI suggested
                                    </span>
                                )}
                            </label>
                            <div className="relative">
                                <select
                                    name="category_id"
                                    value={formData.category_id}
                                    onChange={handleChange}
                                    required
                                    className={`w-full rounded-lg border bg-white dark:bg-gray-800 px-4 py-2 pr-8 text-text-light dark:text-text-dark focus:ring-2 focus:ring-brand-primary outline-none transition-all appearance-none ${
                                        aiApplied && formData.category_id
                                            ? 'border-indigo-400 dark:border-indigo-600 ring-1 ring-indigo-200 dark:ring-indigo-800'
                                            : 'border-gray-300 dark:border-gray-600'
                                    }`}
                                >
                                    <option value="">Select Category</option>
                                    {categories.map((cat) => (
                                        <option key={cat.id} value={cat.id}>{cat.name}</option>
                                    ))}
                                </select>
                                <ChevronDown className="absolute right-2.5 top-2.5 w-4 h-4 text-gray-400 pointer-events-none" />
                            </div>
                        </div>

                        <div>
                            <div className="flex items-center justify-between mb-1">
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                                    Location
                                    {aiApplied && aiResult?.location && (
                                        <span className="ml-2 text-xs font-normal text-indigo-600 dark:text-indigo-400 inline-flex items-center gap-0.5">
                                            <Sparkles className="w-3 h-3" /> AI suggested
                                        </span>
                                    )}
                                    {formData.latitude && (
                                        <span className="ml-2 text-xs font-normal text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-0.5">
                                            <LocateFixed className="w-3 h-3" /> GPS
                                        </span>
                                    )}
                                </label>
                                <button
                                    type="button"
                                    onClick={handleUseMyLocation}
                                    disabled={geoLoading}
                                    className="flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-md
                                               bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400
                                               border border-emerald-200 dark:border-emerald-700
                                               hover:bg-emerald-100 dark:hover:bg-emerald-900/40
                                               disabled:opacity-60 disabled:cursor-not-allowed transition-all active:scale-95"
                                >
                                    {geoLoading
                                        ? <><Loader2 className="w-3 h-3 animate-spin" /> Locating…</>
                                        : <><LocateFixed className="w-3 h-3" /> Use My Location</>
                                    }
                                </button>
                            </div>
                            <div className="relative">
                                <input
                                    type="text"
                                    name="location"
                                    value={formData.location}
                                    onChange={(e) => {
                                        handleChange(e);
                                        // Clear GPS coords if user manually edits
                                        setFormData(prev => ({ ...prev, latitude: null, longitude: null }));
                                    }}
                                    required
                                    placeholder="Enter address or landmark"
                                    className={`w-full rounded-lg border bg-white dark:bg-gray-800 pl-10 pr-4 py-2 text-text-light dark:text-text-dark focus:ring-2 focus:ring-brand-primary outline-none transition-all ${
                                        formData.latitude
                                            ? 'border-emerald-400 dark:border-emerald-600 ring-1 ring-emerald-200 dark:ring-emerald-800'
                                            : aiApplied && aiResult?.location
                                            ? 'border-indigo-400 dark:border-indigo-600 ring-1 ring-indigo-200 dark:ring-indigo-800'
                                            : 'border-gray-300 dark:border-gray-600'
                                    }`}
                                />
                                <MapPin className="absolute left-3 top-2.5 w-5 h-5 text-gray-400" />
                            </div>
                            {/* Geo error */}
                            <AnimatePresence>
                                {geoError && (
                                    <motion.p
                                        initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                                        className="mt-1 text-xs text-red-600 dark:text-red-400 flex items-center gap-1"
                                    >
                                        <AlertCircle className="w-3 h-3 flex-shrink-0" />
                                        {geoError}
                                    </motion.p>
                                )}
                            </AnimatePresence>
                            {/* GPS coords pill */}
                            <AnimatePresence>
                                {formData.latitude && (
                                    <motion.p
                                        initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                                        className="mt-1 text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1"
                                    >
                                        <LocateFixed className="w-3 h-3" />
                                        GPS: {formData.latitude.toFixed(5)}, {formData.longitude.toFixed(5)}
                                    </motion.p>
                                )}
                            </AnimatePresence>
                        </div>
                    </div>

                    {/* Image Upload */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Upload Photo (Optional)</label>
                        {imagePreview ? (
                            <div className="relative inline-block">
                                <img src={imagePreview} alt="Preview" className="max-h-40 rounded-lg object-cover border border-gray-200 dark:border-gray-700" />
                                <button
                                    type="button"
                                    onClick={handleRemoveImage}
                                    className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center shadow-md hover:bg-red-600 transition-colors"
                                >
                                    <X className="w-3.5 h-3.5" />
                                </button>
                                <p className="text-xs text-gray-500 mt-1">{imageFile?.name}</p>
                            </div>
                        ) : (
                            <label className="border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg p-6 flex flex-col items-center justify-center text-gray-500 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors cursor-pointer">
                                <Upload className="w-8 h-8 mb-2 text-brand-primary" />
                                <p className="text-sm">Click to upload or drag and drop</p>
                                <p className="text-xs text-gray-400 mt-1">PNG, JPG (MAX. 5MB)</p>
                                <input
                                    type="file"
                                    accept="image/jpeg,image/png,image/svg+xml"
                                    className="hidden"
                                    onChange={handleImageChange}
                                />
                            </label>
                        )}
                    </div>

                    {/* Disclaimer */}
                    <div className="bg-blue-50 dark:bg-blue-900/20 text-blue-800 dark:text-blue-300 p-4 rounded-lg flex items-start text-sm">
                        <AlertCircle className="w-5 h-5 mr-2 flex-shrink-0 mt-0.5" />
                        <p>By submitting this complaint, you verify that the information provided is accurate and genuine to the best of your knowledge.</p>
                    </div>

                    {/* Submit */}
                    <div className="pt-2">
                        <button
                            type="submit"
                            disabled={loading || success || !descEnoughToSubmit}
                            className="w-full bg-brand-primary hover:bg-brand-primaryDark text-white font-bold py-3 px-6 rounded-lg shadow-lg transition-all active:scale-95 flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {loading
                                ? <><Loader2 className="animate-spin w-5 h-5 mr-2" />Submitting…</>
                                : !descEnoughToSubmit && descLen > 0
                                ? `${MIN_DESCRIPTION_CHARS - descLen} more char${MIN_DESCRIPTION_CHARS - descLen !== 1 ? 's' : ''} needed`
                                : 'Submit Complaint'
                            }
                        </button>
                    </div>
                </form>
            </motion.div>

            <style>{`
                @keyframes pulse-glow {
                    0%, 100% { box-shadow: 0 0 0 0 rgba(99,102,241,0.4); }
                    50%       { box-shadow: 0 0 0 8px rgba(99,102,241,0); }
                }
            `}</style>
        </div>
    );
};

export default RaiseComplaint;
