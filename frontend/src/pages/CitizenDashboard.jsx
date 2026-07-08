import React, { useState, useEffect } from 'react';
import { complaintAPI, aiAPI } from '../services/api';
import MapPicker from '../components/MapPicker';
import { 
  AlertCircle, CheckCircle, Clock, MapPin, Navigation,
  Upload, Filter, Plus, FileText, Send, Star, X, Calendar, MessageSquare, Bot, RefreshCw
} from 'lucide-react';

export default function CitizenDashboard() {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [statusFilter, setStatusFilter] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Form State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [latitude, setLatitude] = useState(12.9716);
  const [longitude, setLongitude] = useState(77.5946);
  const [address, setAddress] = useState('');
  const [wardNumber, setWardNumber] = useState('');
  
  // GPS capture state
  const [gpsLatitude, setGpsLatitude] = useState(null);
  const [gpsLongitude, setGpsLongitude] = useState(null);
  const [gpsLocked, setGpsLocked] = useState(false);
  const [capturingGps, setCapturingGps] = useState(false);
  
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);

  // Feedback State
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [activeFeedbackId, setActiveFeedbackId] = useState(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reopen, setReopen] = useState(false);
  const [feedbackError, setFeedbackError] = useState('');

  // Chat Assistant State
  const [chatOpen, setChatOpen] = useState(false);
  const [messages, setMessages] = useState([
    { id: 1, sender: 'bot', text: 'Hello! I am your CivicPulse AI assistant. How can I help you file a grievance, check complaint status, or answer municipal questions today?' }
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!inputMessage.trim()) return;

    const userMsg = { id: Date.now(), sender: 'user', text: inputMessage };
    setMessages(prev => [...prev, userMsg]);
    const textToSend = inputMessage;
    setInputMessage('');
    setChatLoading(true);

    try {
      const chatHistory = messages.map(m => ({ sender: m.sender, text: m.text }));
      const response = await aiAPI.chat({ chatHistory, userMessage: textToSend });
      setMessages(prev => [...prev, { id: Date.now() + 1, sender: 'bot', text: response.response }]);
    } catch (err) {
      setMessages(prev => [...prev, { id: Date.now() + 1, sender: 'bot', text: 'Sorry, I am having trouble connecting to the chat network. Please try again.' }]);
    } finally {
      setChatLoading(false);
    }
  };

  // Load complaints
  const fetchComplaints = async () => {
    try {
      const data = await complaintAPI.getAll(statusFilter);
      setComplaints(data);
    } catch (err) {
      console.error('Error fetching complaints:', err);
      setError('Could not load complaints history.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchComplaints();
  }, [statusFilter]);

  // Auto-poll for submitted but unprocessed complaints
  useEffect(() => {
    const hasUnprocessed = complaints.some(c => c.status === 'submitted' && !c.category);
    if (hasUnprocessed) {
      const timer = setTimeout(() => {
        fetchComplaints();
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [complaints]);

  // Image Selection Handler
  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  // Coordinates Handler
  const handleCoordinatesChange = async (lat, lng) => {
    setLatitude(lat);
    setLongitude(lng);
    
    // Reverse geocode to populate address field automatically!
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&accept-language=en`);
      if (res.ok) {
        const data = await res.json();
        if (data && data.display_name) {
          setAddress(data.display_name);
        }
      }
    } catch (err) {
      console.warn('Reverse geocoding failed:', err.message);
    }
  };

  // Geolocation capture
  const handleGpsCapture = () => {
    setCapturingGps(true);
    setError('');
    
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      setCapturingGps(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude: lat, longitude: lng } = position.coords;
        setGpsLatitude(lat);
        setGpsLongitude(lng);
        setGpsLocked(true);
        setCapturingGps(false);
        
        // Synchronize parent coordinates and trigger reverse-geocoding!
        handleCoordinatesChange(lat, lng);
      },
      (err) => {
        console.error('GPS Geolocation Error:', err);
        setError('GPS capture failed: Permission denied or signal lost.');
        setCapturingGps(false);
      },
      { timeout: 8000 }
    );
  };

  // Submit Complaint Form
  const handleSubmitGrievance = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSubmitting(true);

    if (!wardNumber) {
      setError('Ward number is required.');
      setSubmitting(false);
      return;
    }

    try {
      const formData = new FormData();
      formData.append('title', title);
      formData.append('description', description);
      formData.append('latitude', latitude);
      formData.append('longitude', longitude);
      formData.append('address', address);
      formData.append('wardNumber', wardNumber);
      
      if (gpsLocked && gpsLatitude && gpsLongitude) {
        formData.append('gpsLatitude', gpsLatitude);
        formData.append('gpsLongitude', gpsLongitude);
      }
      
      if (imageFile) {
        formData.append('image', imageFile);
      }

      await complaintAPI.create(formData);
      setSuccessMsg('Grievance registered successfully! Our system is processing it.');
      
      // Reset form
      setTitle('');
      setDescription('');
      setAddress('');
      setWardNumber('');
      setGpsLatitude(null);
      setGpsLongitude(null);
      setGpsLocked(false);
      setImageFile(null);
      setImagePreview(null);
      
      // Reload list
      fetchComplaints();
    } catch (err) {
      setError(err.message || 'Failed to submit grievance. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  // Feedback Modal trigger
  const openFeedback = (id) => {
    setActiveFeedbackId(id);
    setRating(5);
    setComment('');
    setReopen(false);
    setFeedbackError('');
    setShowFeedbackModal(true);
  };

  // Submit Feedback Handler
  const handleFeedbackSubmit = async (e) => {
    e.preventDefault();
    setFeedbackError('');
    try {
      await complaintAPI.submitFeedback(activeFeedbackId, { rating, comment, reopen });
      setShowFeedbackModal(false);
      fetchComplaints();
    } catch (err) {
      setFeedbackError(err.message || 'Failed to submit feedback.');
    }
  };

  // Counts for Stats Panel
  const totalCount = complaints.length;
  const pendingCount = complaints.filter(c => ['submitted', 'assigned'].includes(c.status)).length;
  const inProgressCount = complaints.filter(c => c.status === 'in_progress').length;
  const resolvedCount = complaints.filter(c => ['Completed', 'closed'].includes(c.status)).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 relative z-10">
      
      {/* Stats Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="glass-panel p-6 rounded-2xl border border-white/10 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-violet-600/20 flex items-center justify-center text-violet-400 border border-violet-500/30">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <p className="text-gray-400 text-xs font-medium uppercase tracking-wider">Total Filed</p>
            <h3 className="text-2xl font-bold text-white mt-1">{totalCount}</h3>
          </div>
        </div>

        <div className="glass-panel p-6 rounded-2xl border border-white/10 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-500/20 flex items-center justify-center text-amber-400 border border-amber-500/30">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <p className="text-gray-400 text-xs font-medium uppercase tracking-wider">Pending</p>
            <h3 className="text-2xl font-bold text-white mt-1">{pendingCount}</h3>
          </div>
        </div>

        <div className="glass-panel p-6 rounded-2xl border border-white/10 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-500/20 flex items-center justify-center text-blue-400 border border-blue-500/30">
            <Navigation className="w-6 h-6" />
          </div>
          <div>
            <p className="text-gray-400 text-xs font-medium uppercase tracking-wider">In Progress</p>
            <h3 className="text-2xl font-bold text-white mt-1">{inProgressCount}</h3>
          </div>
        </div>

        <div className="glass-panel p-6 rounded-2xl border border-white/10 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/20 flex items-center justify-center text-emerald-400 border border-emerald-500/30">
            <CheckCircle className="w-6 h-6" />
          </div>
          <div>
            <p className="text-gray-400 text-xs font-medium uppercase tracking-wider">Resolved</p>
            <h3 className="text-2xl font-bold text-white mt-1">{resolvedCount}</h3>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Raise Grievance Form Panel */}
        <div className="lg:col-span-5 space-y-6">
          <div className="glass-panel p-6 rounded-2xl border border-white/10 shadow-xl">
            <h2 className="text-xl font-bold text-white flex items-center gap-2 mb-6">
              <Plus className="w-5 h-5 text-violet-400" />
              File a Grievance
            </h2>

            {error && (
              <div className="bg-red-950/40 border border-red-500/30 text-red-300 p-3 rounded-lg text-xs mb-4">
                {error}
              </div>
            )}
            {successMsg && (
              <div className="bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 p-3 rounded-lg text-xs mb-4">
                {successMsg}
              </div>
            )}

            <form onSubmit={handleSubmitGrievance} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1">Grievance Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Water Leakage on 5th Cross"
                  className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-xl focus:border-violet-500 text-sm text-white placeholder-gray-500 outline-none transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1">Detailed Description</label>
                <textarea
                  required
                  rows="3"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Provide details about the issue..."
                  className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-xl focus:border-violet-500 text-sm text-white placeholder-gray-500 outline-none transition-all resize-none"
                />
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="block text-xs font-medium text-gray-300">Ward Number (Required)</label>
                  <span className="text-[10px] text-gray-500">Must be an active city ward</span>
                </div>
                <input
                  type="text"
                  required
                  value={wardNumber}
                  onChange={(e) => setWardNumber(e.target.value)}
                  placeholder="e.g. 5"
                  className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-xl focus:border-violet-500 text-sm text-white placeholder-gray-500 outline-none transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1">Select Location on Map</label>
                <MapPicker lat={latitude} lng={longitude} onChange={handleCoordinatesChange} />
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="block text-xs font-medium text-gray-300">Landmark / Postal Address</label>
                  <button
                    type="button"
                    onClick={handleGpsCapture}
                    disabled={capturingGps}
                    className={`text-[10px] flex items-center gap-1 font-semibold px-2 py-0.5 rounded transition-all border ${
                      gpsLocked 
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' 
                        : 'bg-white/5 text-gray-400 border-white/10 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Navigation className="w-3 h-3" />
                    <span>{capturingGps ? 'Locking GPS...' : gpsLocked ? 'GPS Coordinate Locked' : 'Capture Current GPS'}</span>
                  </button>
                </div>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-500">
                    <MapPin className="w-4 h-4" />
                  </span>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="e.g. Near Metro Station Gate B"
                    className="w-full pl-9 pr-3 py-2 bg-white/5 border border-white/10 rounded-xl focus:border-violet-500 text-sm text-white placeholder-gray-500 outline-none transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1">Upload Photo proof (Optional)</label>
                <div className="relative border border-dashed border-white/10 rounded-xl bg-white/5 p-4 flex flex-col items-center justify-center transition-all hover:bg-white/10 cursor-pointer">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageChange}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                  {imagePreview ? (
                    <img src={imagePreview} alt="Preview" className="h-28 object-contain rounded-lg border border-white/10" />
                  ) : (
                    <>
                      <Upload className="w-8 h-8 text-gray-400 mb-2" />
                      <span className="text-xs text-gray-400">Click to upload or drag image here</span>
                      <span className="text-[10px] text-gray-500 mt-1">JPEG, PNG, WEBP up to 5MB</span>
                    </>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 bg-violet-600 hover:bg-violet-700 disabled:bg-violet-800 disabled:opacity-50 text-white font-semibold rounded-xl text-sm transition-all duration-300 flex items-center justify-center gap-2 group hover:shadow-lg hover:shadow-violet-600/20"
              >
                {submitting ? (
                  <span className="inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                ) : (
                  <>
                    <span>Submit Grievance</span>
                    <Send className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

        {/* Complaints History Panel */}
        <div className="lg:col-span-7 space-y-6">
          <div className="glass-panel p-6 rounded-2xl border border-white/10">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                <FileText className="w-5 h-5 text-violet-400" />
                Grievance History
                <button
                  onClick={fetchComplaints}
                  className="p-1 hover:bg-white/5 rounded-lg text-gray-400 hover:text-white transition-colors"
                  title="Refresh grievances"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </h2>

              {/* Status filter dropdown */}
              <div className="flex items-center gap-2 bg-white/5 border border-white/10 px-3 py-1.5 rounded-xl">
                <Filter className="w-4 h-4 text-gray-400" />
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="bg-transparent text-sm text-gray-300 outline-none border-none cursor-pointer"
                >
                  <option value="" className="bg-gray-900 text-white">All Statuses</option>
                  <option value="submitted" className="bg-gray-900 text-white">Submitted</option>
                  <option value="assigned" className="bg-gray-900 text-white">Assigned</option>
                  <option value="in_progress" className="bg-gray-900 text-white">In Progress</option>
                  <option value="Completed" className="bg-gray-900 text-white">Completed</option>
                  <option value="closed" className="bg-gray-900 text-white">Closed</option>
                  <option value="needs_manual_review" className="bg-gray-900 text-white">Manual Review</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="py-12 text-center text-gray-400">
                <div className="w-8 h-8 border-2 border-violet-500/20 border-t-violet-500 rounded-full animate-spin mx-auto mb-2"></div>
                Loading files...
              </div>
            ) : complaints.length === 0 ? (
              <div className="py-12 text-center text-gray-500 text-sm">
                No complaints filed. Submit a new grievance using the panel on the left.
              </div>
            ) : (
              <div className="space-y-4 overflow-y-auto max-h-[600px] pr-2">
                {complaints.map((complaint) => (
                  <div key={complaint._id} className="bg-white/[0.02] border border-white/5 hover:border-white/10 transition-colors p-5 rounded-xl space-y-4">
                    <div className="flex justify-between items-start gap-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold text-white">{complaint.title}</h3>
                          <span className="text-[10px] text-violet-400 bg-violet-600/10 px-2 py-0.5 rounded border border-violet-500/20 font-bold">
                            Ward {complaint.wardNumber}
                          </span>
                        </div>
                        <p className="text-gray-400 text-xs mt-1">Filed on {new Date(complaint.createdAt).toLocaleDateString()}</p>
                      </div>
                      
                      {/* Status Badge */}
                      <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${
                        complaint.status === 'submitted' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' :
                        complaint.status === 'assigned' ? 'bg-blue-500/10 text-blue-400 border-blue-500/20' :
                        complaint.status === 'in_progress' ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20' :
                        complaint.status === 'Completed' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' :
                        complaint.status === 'closed' ? 'bg-gray-500/10 text-gray-400 border-gray-500/20' :
                        'bg-red-500/10 text-red-400 border-red-500/20'
                      }`}>
                        {complaint.status.replace('_', ' ')}
                      </span>
                    </div>

                    <p className="text-gray-300 text-xs leading-relaxed">{complaint.description}</p>

                    {complaint.imageUrl && (
                      <img src={complaint.imageUrl} alt="Complaint Attachment" className="h-32 object-cover rounded-lg border border-white/5 animate-fade-in" />
                    )}

                    <div className="flex flex-wrap gap-4 text-[10px] text-gray-400 border-t border-white/5 pt-3">
                      <div className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-violet-400" />
                        <span>{complaint.location.address || `Coordinates (${complaint.location.latitude.toFixed(4)}, ${complaint.location.longitude.toFixed(4)})`}</span>
                      </div>
                      {complaint.expectedResolutionDate && (
                        <div className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-violet-400" />
                          <span>Expected: {new Date(complaint.expectedResolutionDate).toLocaleDateString()}</span>
                        </div>
                      )}
                    </div>

                    {/* Timeline Component */}
                    {complaint.statusHistory && complaint.statusHistory.length > 0 && (
                      <div className="border-t border-white/5 pt-3 mt-1">
                        <span className="text-[10px] text-gray-400 font-semibold block mb-2">Complaint Status Timeline:</span>
                        <div className="flex items-center gap-3 overflow-x-auto pb-1 text-[10px]">
                          {complaint.statusHistory.map((history, idx) => (
                            <div key={idx} className="flex items-center gap-1.5 shrink-0 bg-white/5 border border-white/5 rounded px-2 py-1 text-gray-300">
                              <span className="w-1.5 h-1.5 rounded-full bg-violet-400"></span>
                              <span className="capitalize">{history.status.replace('_', ' ')}</span>
                              <span className="text-[9px] text-gray-500">({new Date(history.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})})</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* AI classification parameters placeholder rendering */}
                    {complaint.status === 'submitted' && !complaint.category && (
                      <div className="bg-white/5 border border-white/5 rounded-lg p-3 space-y-2 mt-2">
                        <div className="flex items-center gap-2 text-[10px] text-gray-400">
                          <div className="w-2.5 h-2.5 border border-violet-400 border-t-transparent rounded-full animate-spin"></div>
                          <span>AI Agent is analyzing and routing this grievance...</span>
                        </div>
                      </div>
                    )}

                    {(complaint.category || complaint.priority || complaint.summary) && (
                      <div className="bg-white/5 border border-white/5 rounded-lg p-3 space-y-2 mt-2">
                        <div className="flex gap-4 text-[10px]">
                          {complaint.category && (
                            <div>
                              <span className="text-gray-400">Category:</span>{' '}
                              <span className="text-violet-300 font-semibold">{complaint.category}</span>
                            </div>
                          )}
                          {complaint.department && (
                            <div>
                              <span className="text-gray-400">Routed to:</span>{' '}
                              <span className="text-violet-300 font-semibold">{complaint.department.name}</span>
                            </div>
                          )}
                          {complaint.priority && (
                            <div>
                              <span className="text-gray-400">Priority:</span>{' '}
                              <span className={`font-semibold capitalize ${
                                complaint.priority === 'critical' ? 'text-red-400 animate-pulse' :
                                complaint.priority === 'high' ? 'text-orange-400' :
                                complaint.priority === 'medium' ? 'text-yellow-400' :
                                'text-blue-400'
                              }`}>{complaint.priority}</span>
                            </div>
                          )}
                        </div>
                        {complaint.summary && (
                          <div className="text-[10px] leading-relaxed text-gray-300 border-t border-white/5 pt-1.5">
                            <span className="text-gray-400 font-semibold">AI Summary:</span> {complaint.summary}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Feedback and review details */}
                    {complaint.status === 'Completed' && (
                      <div className="flex justify-end pt-2 border-t border-white/5">
                        <button
                          onClick={() => openFeedback(complaint._id)}
                          className="flex items-center gap-1.5 px-3 py-1 bg-violet-600/20 border border-violet-500/30 text-violet-400 text-xs font-semibold rounded-lg hover:bg-violet-600/30 transition-colors"
                        >
                          <Star className="w-3.5 h-3.5 fill-current" />
                          Rate & Close Resolution
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

      </div>

      {/* Feedback modal */}
      {showFeedbackModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-md glass-panel p-6 rounded-2xl border border-white/10 shadow-2xl relative">
            <button
              onClick={() => setShowFeedbackModal(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
              <Star className="w-5 h-5 text-violet-400 fill-current" />
              Rate Resolution Quality
            </h3>

            {feedbackError && (
              <div className="bg-red-950/40 border border-red-500/30 text-red-300 p-2 rounded-lg text-xs mb-3 text-center">
                {feedbackError}
              </div>
            )}

            <form onSubmit={handleFeedbackSubmit} className="space-y-4">
              <div>
                <label className="block text-xs text-gray-400 mb-2">How satisfied are you with the resolution?</label>
                <div className="flex gap-2 justify-center">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      className="p-1 hover:scale-110 transition-transform"
                    >
                      <Star className={`w-8 h-8 ${star <= rating ? 'text-amber-400 fill-amber-400' : 'text-gray-600'}`} />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs text-gray-400 mb-1">Add a Comment (Optional)</label>
                <textarea
                  rows="3"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share feedback on resolution speed, quality, or professionalism..."
                  className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-xl focus:border-violet-500 text-xs text-white placeholder-gray-500 outline-none transition-all resize-none"
                />
              </div>

              <div className="flex items-center gap-2 py-1">
                <input
                  type="checkbox"
                  id="reopen"
                  checked={reopen}
                  onChange={(e) => setReopen(e.target.checked)}
                  className="w-4 h-4 rounded bg-white/5 border border-white/10 text-violet-600 focus:ring-0 focus:ring-offset-0 cursor-pointer"
                />
                <label htmlFor="reopen" className="text-xs text-gray-300 select-none cursor-pointer">
                  Reopen grievance (re-investigate / resolution unsatisfactory)
                </label>
              </div>

              <div className="flex gap-3 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setShowFeedbackModal(false)}
                  className="px-4 py-2 bg-white/5 hover:bg-white/10 text-white text-xs font-semibold rounded-xl border border-white/10"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold rounded-xl"
                >
                  Submit Review
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Floating Collapsible AI Chat Assistant Drawer */}
      <div className="fixed bottom-6 right-6 z-50">
        {!chatOpen ? (
          <button
            onClick={() => setChatOpen(true)}
            className="flex items-center gap-2 px-4 py-3 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white font-semibold rounded-full shadow-2xl border border-violet-500/30 hover:scale-105 active:scale-95 transition-all duration-300 group"
          >
            <MessageSquare className="w-5 h-5 group-hover:rotate-12 transition-transform duration-300" />
            <span className="text-sm">AI Assistant</span>
          </button>
        ) : (
          <div className="w-80 sm:w-96 h-[480px] bg-slate-950/90 backdrop-blur-md rounded-2xl border border-white/10 shadow-2xl flex flex-col overflow-hidden transition-all duration-300">
            {/* Header */}
            <div className="p-4 bg-gradient-to-r from-violet-900/40 to-indigo-900/40 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-violet-600/20 border border-violet-500/30 flex items-center justify-center text-violet-400">
                  <Bot className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-white leading-none">CivicPulse AI</h4>
                  <span className="text-[10px] text-emerald-400 mt-1 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    Online Concierge
                  </span>
                </div>
              </div>
              <button
                onClick={() => setChatOpen(false)}
                className="p-1 hover:bg-white/5 rounded-lg text-gray-400 hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Messages Body */}
            <div className="flex-1 p-4 overflow-y-auto space-y-3 scrollbar-thin">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[80%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                      msg.sender === 'user'
                        ? 'bg-violet-600 text-white rounded-tr-none'
                        : 'bg-white/5 border border-white/10 text-gray-200 rounded-tl-none'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              ))}
              {chatLoading && (
                <div className="flex justify-start">
                  <div className="bg-white/5 border border-white/10 rounded-2xl rounded-tl-none px-3 py-2 text-xs text-gray-400 flex items-center gap-1.5">
                    <span className="w-1 h-1 bg-gray-400 rounded-full animate-bounce"></span>
                    <span className="w-1 h-1 bg-gray-400 rounded-full animate-bounce delay-75"></span>
                    <span className="w-1 h-1 bg-gray-400 rounded-full animate-bounce delay-150"></span>
                  </div>
                </div>
              )}
            </div>

            {/* Footer Input Form */}
            <form onSubmit={handleSendMessage} className="p-3 bg-black/20 border-t border-white/10 flex gap-2">
              <input
                type="text"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                placeholder="Ask about your complaints or municipal rules..."
                className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:border-violet-500 outline-none transition-colors"
              />
              <button
                type="submit"
                disabled={!inputMessage.trim() || chatLoading}
                className="p-2 bg-violet-600 hover:bg-violet-700 text-white rounded-xl disabled:opacity-40 disabled:cursor-not-allowed hover:scale-105 active:scale-95 transition-all"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}
      </div>

    </div>
  );
}
