import React, { useState, useEffect } from 'react';
import { complaintAPI } from '../services/api';
import { 
  FileText, Clock, CheckCircle, Award, Star, 
  MapPin, Calendar, CheckSquare, Upload, Sparkles, 
  AlertCircle, Phone, Mail, User, Eye, Play
} from 'lucide-react';

export default function OfficerDashboard() {
  const [complaints, setComplaints] = useState([]);
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Resolution Form State
  const [resolutionText, setResolutionText] = useState('');
  const [proofFile, setProofFile] = useState(null);
  const [proofPreview, setProofPreview] = useState(null);

  const fetchAssigned = async () => {
    try {
      const data = await complaintAPI.getAssigned();
      setComplaints(data);
      
      // If selectedComplaint was set, update it from fresh data
      if (selectedComplaint) {
        const fresh = data.find(c => c._id === selectedComplaint._id);
        setSelectedComplaint(fresh || null);
      }
    } catch (err) {
      console.error('Failed to load assignments:', err);
      setError('Could not retrieve assigned complaints.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAssigned();
  }, []);

  const handleSelectComplaint = (complaint) => {
    setSelectedComplaint(complaint);
    setResolutionText('');
    setProofFile(null);
    setProofPreview(null);
    setError('');
    setSuccess('');
  };

  const handleProofChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setProofFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setProofPreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  // Move status from assigned -> accepted
  const handleAcceptCase = async () => {
    setError('');
    setSuccess('');
    setActionLoading(true);
    try {
      const formData = new FormData();
      formData.append('status', 'accepted');
      await complaintAPI.updateStatus(selectedComplaint._id, formData);
      setSuccess('Grievance accepted successfully!');
      await fetchAssigned();
    } catch (err) {
      setError(err.message || 'Failed to accept grievance.');
    } finally {
      setActionLoading(false);
    }
  };

  // Move status from accepted -> arrived
  const handleArriveLocation = async () => {
    setError('');
    setSuccess('');
    setActionLoading(true);
    try {
      const formData = new FormData();
      formData.append('status', 'arrived');
      await complaintAPI.updateStatus(selectedComplaint._id, formData);
      setSuccess('Arrived at location successfully! Please upload a Before Image to start work.');
      await fetchAssigned();
    } catch (err) {
      setError(err.message || 'Failed to register location arrival.');
    } finally {
      setActionLoading(false);
    }
  };

  // Move status from arrived -> in_progress (requires before-image proof)
  const handleStartWork = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!proofFile) {
      setError('Please upload a photo showing the issue state before starting work.');
      return;
    }

    setActionLoading(true);
    try {
      const formData = new FormData();
      formData.append('status', 'in_progress');
      formData.append('image', proofFile);
      await complaintAPI.updateStatus(selectedComplaint._id, formData);
      setSuccess('Work started successfully! Go ahead and repair the issue.');
      
      setProofFile(null);
      setProofPreview(null);
      await fetchAssigned();
    } catch (err) {
      setError(err.message || 'Failed to start work.');
    } finally {
      setActionLoading(false);
    }
  };

  // Submit resolution proof image + text (in_progress -> Completed)
  const handleResolveComplaint = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    
    if (!resolutionText) {
      setError('Please add resolution work notes.');
      return;
    }
    if (!proofFile) {
      setError('Please upload a photo of the completed work as resolution proof.');
      return;
    }

    setActionLoading(true);
    try {
      const formData = new FormData();
      formData.append('status', 'Completed');
      formData.append('resolutionText', resolutionText);
      formData.append('image', proofFile);

      await complaintAPI.updateStatus(selectedComplaint._id, formData);
      setSuccess('Grievance marked as Completed. The citizen has been notified.');
      
      setResolutionText('');
      setProofFile(null);
      setProofPreview(null);

      await fetchAssigned();
    } catch (err) {
      setError(err.message || 'Failed to resolve grievance.');
    } finally {
      setActionLoading(false);
    }
  };

  // Calculate Metrics from assigned complaints
  const totalCount = complaints.length;
  const pendingCount = complaints.filter(c => ['assigned', 'accepted', 'arrived'].includes(c.status)).length;
  const inProgressCount = complaints.filter(c => c.status === 'in_progress').length;
  const resolvedCount = complaints.filter(c => ['Completed', 'closed'].includes(c.status)).length;
  
  const resolutionRate = totalCount > 0 ? ((resolvedCount / totalCount) * 100).toFixed(0) : 0;
  
  // Calculate average resolution time
  const resolvedComplaints = complaints.filter(c => c.resolutionTimeMs);
  const avgResolutionTimeHours = resolvedComplaints.length > 0 
    ? (resolvedComplaints.reduce((acc, c) => acc + c.resolutionTimeMs, 0) / resolvedComplaints.length / (1000 * 60 * 60)).toFixed(1)
    : '0';

  // Filter complaints based on left panel status filter select
  const filteredComplaints = statusFilter
    ? complaints.filter(c => c.status === statusFilter)
    : complaints;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 relative z-10">
      
      {/* Officer performance summary metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
        <div className="glass-panel p-4 rounded-xl border border-white/10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-violet-600/20 flex items-center justify-center text-violet-400 border border-violet-500/20">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <p className="text-gray-400 text-[10px] uppercase font-bold tracking-wider">Assigned</p>
            <h4 className="text-lg font-bold text-white mt-0.5">{totalCount}</h4>
          </div>
        </div>

        <div className="glass-panel p-4 rounded-xl border border-white/10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center text-blue-400 border border-blue-500/20">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-gray-400 text-[10px] uppercase font-bold tracking-wider">In Progress</p>
            <h4 className="text-lg font-bold text-white mt-0.5">{inProgressCount}</h4>
          </div>
        </div>

        <div className="glass-panel p-4 rounded-xl border border-white/10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-emerald-500/20 flex items-center justify-center text-emerald-400 border border-emerald-500/20">
            <CheckCircle className="w-5 h-5" />
          </div>
          <div>
            <p className="text-gray-400 text-[10px] uppercase font-bold tracking-wider">Completed</p>
            <h4 className="text-lg font-bold text-white mt-0.5">{resolvedCount}</h4>
          </div>
        </div>

        <div className="glass-panel p-4 rounded-xl border border-white/10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-purple-500/20 flex items-center justify-center text-purple-400 border border-purple-500/20">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <p className="text-gray-400 text-[10px] uppercase font-bold tracking-wider">Resolution Rate</p>
            <h4 className="text-lg font-bold text-white mt-0.5">{resolutionRate}%</h4>
          </div>
        </div>

        <div className="glass-panel p-4 rounded-xl border border-white/10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-amber-500/20 flex items-center justify-center text-amber-400 border border-amber-500/20">
            <Clock className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <p className="text-gray-400 text-[10px] uppercase font-bold tracking-wider">Avg Res. Time</p>
            <h4 className="text-lg font-bold text-white mt-0.5">{avgResolutionTimeHours} hrs</h4>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column: Complaint Assignments list */}
        <div className="lg:col-span-4 space-y-4">
          <div className="glass-panel p-5 rounded-2xl border border-white/10 flex flex-col h-[650px]">
            <div className="flex items-center justify-between gap-2 mb-4 pb-3 border-b border-white/5">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <CheckSquare className="w-5 h-5 text-violet-400" />
                Assignments List
              </h2>
              <span className="text-[10px] bg-white/5 px-2.5 py-1 rounded-full text-gray-400 border border-white/5">
                {filteredComplaints.length} tickets
              </span>
            </div>

            {/* List status filter */}
            <div className="mb-4">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-gray-300 outline-none cursor-pointer focus:border-violet-500 transition-colors"
              >
                <option value="" className="bg-gray-900 text-white">All Assignment Statuses</option>
                <option value="assigned" className="bg-gray-900 text-white">Assigned (New)</option>
                <option value="accepted" className="bg-gray-900 text-white">Accepted</option>
                <option value="arrived" className="bg-gray-900 text-white">Arrived at Location</option>
                <option value="in_progress" className="bg-gray-900 text-white">In Progress</option>
                <option value="Completed" className="bg-gray-900 text-white">Completed</option>
                <option value="closed" className="bg-gray-900 text-white">Closed</option>
              </select>
            </div>

            {/* Scroll list */}
            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {loading ? (
                <div className="py-12 text-center text-gray-400">
                  <div className="w-6 h-6 border-2 border-violet-500/20 border-t-violet-500 rounded-full animate-spin mx-auto mb-2"></div>
                  Loading tickets...
                </div>
              ) : filteredComplaints.length === 0 ? (
                <div className="py-12 text-center text-gray-500 text-sm">
                  No active assignments found.
                </div>
              ) : (
                filteredComplaints.map((c) => (
                  <div
                    key={c._id}
                    onClick={() => handleSelectComplaint(c)}
                    className={`p-4 rounded-xl border cursor-pointer transition-all ${
                      selectedComplaint?._id === c._id
                        ? 'bg-violet-600/10 border-violet-500 shadow-md shadow-violet-600/10'
                        : 'bg-white/[0.02] border-white/5 hover:border-white/10 hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex justify-between items-start gap-3">
                      <span className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded border ${
                        c.priority === 'critical' ? 'bg-red-500/15 text-red-400 border-red-500/20' :
                        c.priority === 'high' ? 'bg-orange-500/15 text-orange-400 border-orange-500/20' :
                        c.priority === 'medium' ? 'bg-yellow-500/15 text-yellow-400 border-yellow-500/20' :
                        'bg-blue-500/15 text-blue-400 border-blue-500/20'
                      }`}>
                        {c.priority || 'Unassigned'}
                      </span>
                      <span className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded border ${
                        c.status === 'assigned' ? 'bg-blue-500/10 text-blue-400 border-blue-500/20' :
                        c.status === 'accepted' ? 'bg-purple-500/10 text-purple-400 border-purple-500/20' :
                        c.status === 'arrived' ? 'bg-pink-500/10 text-pink-400 border-pink-500/20' :
                        c.status === 'in_progress' ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20' :
                        c.status === 'Completed' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' :
                        'bg-gray-500/10 text-gray-400 border-gray-500/20'
                      }`}>
                        {c.status.replace('_', ' ')}
                      </span>
                    </div>

                    <h3 className="font-semibold text-sm text-white mt-2 line-clamp-1">{c.title}</h3>
                    <p className="text-gray-400 text-xs mt-1">Ward {c.wardNumber} • {c.category || 'Uncategorized'}</p>
                    <p className="text-[10px] text-gray-500 mt-2">Received: {new Date(c.createdAt).toLocaleDateString()}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Active Selected Details */}
        <div className="lg:col-span-8">
          {selectedComplaint ? (
            <div className="glass-panel p-6 rounded-2xl border border-white/10 space-y-6">
              
              {/* Header Title Bar */}
              <div className="flex justify-between items-start gap-4 pb-4 border-b border-white/5">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-gray-400 font-bold bg-white/5 border border-white/10 px-2.5 py-0.5 rounded">
                      Ward {selectedComplaint.wardNumber}
                    </span>
                    <span className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded border ${
                      selectedComplaint.priority === 'critical' ? 'bg-red-500/15 text-red-400 border-red-500/20 animate-pulse' :
                      selectedComplaint.priority === 'high' ? 'bg-orange-500/15 text-orange-400 border-orange-500/20' :
                      selectedComplaint.priority === 'medium' ? 'bg-yellow-500/15 text-yellow-400 border-yellow-500/20' :
                      'bg-blue-500/15 text-blue-400 border-blue-500/20'
                    }`}>
                      {selectedComplaint.priority} Priority
                    </span>
                    <span className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded border ${
                      selectedComplaint.status === 'assigned' ? 'bg-blue-500/10 text-blue-400 border-blue-500/20' :
                      selectedComplaint.status === 'in_progress' ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20' :
                      selectedComplaint.status === 'Completed' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' :
                      'bg-gray-500/10 text-gray-400 border-gray-500/20'
                    }`}>
                      {selectedComplaint.status.replace('_', ' ')}
                    </span>
                  </div>
                  <h1 className="text-xl font-extrabold text-white mt-3">{selectedComplaint.title}</h1>
                </div>
                {selectedComplaint.expectedResolutionDate && (
                  <div className="text-right text-xs shrink-0">
                    <span className="text-gray-400 block font-medium">SLA Target Date</span>
                    <span className="text-violet-300 font-bold mt-1 inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {new Date(selectedComplaint.expectedResolutionDate).toLocaleDateString()}
                    </span>
                  </div>
                )}
              </div>

              {/* Error and Success notices */}
              {error && (
                <div className="bg-red-950/40 border border-red-500/30 text-red-300 p-3 rounded-lg text-xs">
                  {error}
                </div>
              )}
              {success && (
                <div className="bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 p-3 rounded-lg text-xs">
                  {success}
                </div>
              )}

              {/* Citizen Details pane */}
              <div className="bg-white/5 border border-white/5 rounded-xl p-4 space-y-3">
                <h3 className="text-xs text-gray-400 font-semibold uppercase tracking-wider">Citizen Submitter Profile</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4 text-violet-400" />
                    <div>
                      <span className="text-gray-500 block">Name</span>
                      <span className="text-white font-medium">{selectedComplaint.citizen?.name}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-violet-400" />
                    <div>
                      <span className="text-gray-500 block">Email</span>
                      <span className="text-white font-medium">{selectedComplaint.citizen?.email}</span>
                    </div>
                  </div>
                  {selectedComplaint.citizen?.phone && (
                    <div className="flex items-center gap-2">
                      <Phone className="w-4 h-4 text-violet-400" />
                      <div>
                        <span className="text-gray-500 block">Phone</span>
                        <span className="text-white font-medium">{selectedComplaint.citizen?.phone}</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Description & Location */}
              <div className="space-y-3">
                <h3 className="text-xs text-gray-400 font-semibold uppercase tracking-wider">Grievance Description</h3>
                <p className="text-gray-300 text-sm leading-relaxed">{selectedComplaint.description}</p>
                <div className="flex items-start gap-2 text-xs text-gray-400 bg-white/[0.02] border border-white/5 p-3 rounded-lg">
                  <MapPin className="w-4 h-4 text-violet-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold block text-gray-300">Target Location</span>
                    <span className="block mt-0.5 text-gray-400">{selectedComplaint.location.address || 'Address not listed'}</span>
                    <span className="block text-[10px] text-gray-500 font-mono mt-1">
                      Coordinates: ({selectedComplaint.location.latitude.toFixed(6)}, {selectedComplaint.location.longitude.toFixed(6)})
                      {selectedComplaint.gpsLocation?.latitude && ` • Captured GPS: (${selectedComplaint.gpsLocation.latitude.toFixed(6)}, ${selectedComplaint.gpsLocation.longitude.toFixed(6)})`}
                    </span>
                  </div>
                </div>
              </div>

              {/* Image verification gallery (Before / After) */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <h4 className="text-[10px] text-gray-400 uppercase font-bold tracking-wider mb-2">Citizen Before Image</h4>
                  {selectedComplaint.imageUrl ? (
                    <a href={selectedComplaint.imageUrl} target="_blank" rel="noreferrer" className="block relative group overflow-hidden rounded-xl border border-white/10 h-32 bg-black/40">
                      <img src={selectedComplaint.imageUrl} alt="Citizen Before" className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white text-xs font-semibold gap-1.5">
                        <Eye className="w-4 h-4" />
                        <span>Zoom Picture</span>
                      </div>
                    </a>
                  ) : (
                    <div className="rounded-xl border border-white/5 h-32 bg-white/[0.02] flex items-center justify-center text-xs text-gray-500">
                      No photo attached.
                    </div>
                  )}
                </div>

                <div>
                  <h4 className="text-[10px] text-gray-400 uppercase font-bold tracking-wider mb-2">Officer Before Image</h4>
                  {selectedComplaint.beforeImageUrl ? (
                    <a href={selectedComplaint.beforeImageUrl} target="_blank" rel="noreferrer" className="block relative group overflow-hidden rounded-xl border border-white/10 h-32 bg-black/40">
                      <img src={selectedComplaint.beforeImageUrl} alt="Officer Before" className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white text-xs font-semibold gap-1.5">
                        <Eye className="w-4 h-4" />
                        <span>Zoom Picture</span>
                      </div>
                    </a>
                  ) : (
                    <div className="rounded-xl border border-dashed border-white/10 h-32 bg-white/[0.02] flex items-center justify-center text-xs text-gray-500">
                      No before-work photo.
                    </div>
                  )}
                </div>

                <div>
                  <h4 className="text-[10px] text-gray-400 uppercase font-bold tracking-wider mb-2">Officer After Image</h4>
                  {selectedComplaint.resolutionProofImageUrl ? (
                    <a href={selectedComplaint.resolutionProofImageUrl} target="_blank" rel="noreferrer" className="block relative group overflow-hidden rounded-xl border border-white/10 h-32 bg-black/40">
                      <img src={selectedComplaint.resolutionProofImageUrl} alt="Officer After" className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white text-xs font-semibold gap-1.5">
                        <Eye className="w-4 h-4" />
                        <span>Zoom Picture</span>
                      </div>
                    </a>
                  ) : (
                    <div className="rounded-xl border border-dashed border-white/10 h-32 bg-white/[0.02] flex items-center justify-center text-xs text-gray-500">
                      No after-work photo.
                    </div>
                  )}
                </div>
              </div>

              {/* AI Assistant Section */}
              <div className="bg-violet-600/5 border border-violet-500/20 rounded-xl p-5 space-y-4">
                <div className="flex items-center gap-2 text-violet-400">
                  <Sparkles className="w-5 h-5 fill-current animate-pulse" />
                  <h3 className="text-sm font-bold">AI Decision Support suggestions</h3>
                </div>

                {selectedComplaint.summary && (
                  <div>
                    <span className="text-[10px] text-gray-400 font-semibold block mb-1">AI Automated Summary:</span>
                    <p className="text-xs text-gray-200 leading-relaxed italic">"{selectedComplaint.summary}"</p>
                  </div>
                )}

                {selectedComplaint.aiSuggestedResolution ? (
                  <div>
                    <span className="text-[10px] text-gray-400 font-semibold block mb-1">AI Recommended Action steps:</span>
                    <div className="bg-black/40 border border-violet-500/10 p-3 rounded-lg text-xs text-violet-300 font-mono">
                      {selectedComplaint.aiSuggestedResolution}
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-gray-500">
                    Awaiting AI processing recommendation.
                  </div>
                )}
              </div>

              {/* Complaint timeline in details pane */}
              {selectedComplaint.statusHistory && selectedComplaint.statusHistory.length > 0 && (
                <div className="space-y-2 border-t border-white/5 pt-4">
                  <h3 className="text-xs text-gray-400 font-semibold uppercase tracking-wider">Status History Timeline</h3>
                  <div className="flex flex-wrap gap-2 text-[10px]">
                    {selectedComplaint.statusHistory.map((h, i) => (
                      <div key={i} className="flex items-center gap-1.5 bg-white/5 border border-white/5 rounded px-2.5 py-1 text-gray-300">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                        <span className="font-semibold capitalize">{h.status.replace('_', ' ')}</span>
                        <span className="text-gray-500">({new Date(h.timestamp).toLocaleTimeString()})</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ACTION MODULE PANE */}
              <div className="border-t border-white/5 pt-6 space-y-4">
                <h3 className="text-xs text-gray-400 font-semibold uppercase tracking-wider">Investigation Resolution Operations</h3>

                {selectedComplaint.status === 'assigned' && (
                  <button
                    onClick={handleAcceptCase}
                    disabled={actionLoading}
                    className="w-full py-3 bg-violet-600 hover:bg-violet-700 disabled:bg-violet-800 disabled:opacity-50 text-white font-semibold rounded-xl text-sm transition-all flex items-center justify-center gap-2 group hover:shadow-lg hover:shadow-violet-600/20"
                  >
                    {actionLoading ? (
                      <span className="inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                    ) : (
                      <>
                        <span>Accept Assignment</span>
                        <CheckSquare className="w-4 h-4 group-hover:scale-105 transition-transform" />
                      </>
                    )}
                  </button>
                )}

                {selectedComplaint.status === 'accepted' && (
                  <button
                    onClick={handleArriveLocation}
                    disabled={actionLoading}
                    className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-800 disabled:opacity-50 text-white font-semibold rounded-xl text-sm transition-all flex items-center justify-center gap-2 group hover:shadow-lg hover:shadow-indigo-600/20"
                  >
                    {actionLoading ? (
                      <span className="inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                    ) : (
                      <>
                        <span>Confirm Arrival at Location</span>
                        <MapPin className="w-4 h-4 group-hover:scale-105 transition-transform" />
                      </>
                    )}
                  </button>
                )}

                {selectedComplaint.status === 'arrived' && (
                  <form onSubmit={handleStartWork} className="space-y-4 bg-white/[0.01] border border-white/5 p-4 rounded-xl">
                    <div>
                      <label className="block text-xs font-semibold text-gray-300 mb-1">Upload On-Site Before-Image Proof (Required)</label>
                      <div className="relative border border-dashed border-white/10 rounded-xl bg-white/5 p-4 flex flex-col items-center justify-center hover:bg-white/10 transition-colors cursor-pointer">
                        <input
                          type="file"
                          accept="image/*"
                          required
                          onChange={handleProofChange}
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        />
                        {proofPreview ? (
                          <img src={proofPreview} alt="Before Preview" className="h-24 object-contain rounded border border-white/10" />
                        ) : (
                          <>
                            <Upload className="w-6 h-6 text-gray-400 mb-1.5" />
                            <span className="text-xs text-gray-400">Click to select Before Image proof</span>
                            <span className="text-[9px] text-gray-500">JPEG, PNG, WEBP up to 5MB</span>
                          </>
                        )}
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={actionLoading}
                      className="w-full py-2.5 bg-violet-600 hover:bg-violet-700 disabled:bg-violet-800 disabled:opacity-50 text-white font-semibold rounded-xl text-xs transition-all flex items-center justify-center gap-1.5"
                    >
                      {actionLoading ? (
                        <span className="inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                      ) : (
                        <>
                          <Play className="w-4 h-4" />
                          <span>Start Work & Log Before Image</span>
                        </>
                      )}
                    </button>
                  </form>
                )}

                {selectedComplaint.status === 'in_progress' && (
                  <form onSubmit={handleResolveComplaint} className="space-y-4 bg-white/[0.01] border border-white/5 p-4 rounded-xl">
                    <div>
                      <label className="block text-xs font-semibold text-gray-300 mb-1">Investigation Work Summary / Resolution Notes</label>
                      <textarea
                        required
                        rows="3"
                        value={resolutionText}
                        onChange={(e) => setResolutionText(e.target.value)}
                        placeholder="Detail the work performed to fix this grievance..."
                        className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-xl focus:border-violet-500 text-xs text-white placeholder-gray-500 outline-none transition-all resize-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-300 mb-1">Upload Completed After-Image proof (Required)</label>
                      <div className="relative border border-dashed border-white/10 rounded-xl bg-white/5 p-4 flex flex-col items-center justify-center hover:bg-white/10 transition-colors cursor-pointer">
                        <input
                          type="file"
                          accept="image/*"
                          required
                          onChange={handleProofChange}
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        />
                        {proofPreview ? (
                          <img src={proofPreview} alt="Proof Preview" className="h-24 object-contain rounded border border-white/10" />
                        ) : (
                          <>
                            <Upload className="w-6 h-6 text-gray-400 mb-1.5" />
                            <span className="text-xs text-gray-400">Click to select completed resolution photo</span>
                            <span className="text-[9px] text-gray-500">JPEG, PNG, WEBP up to 5MB</span>
                          </>
                        )}
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={actionLoading}
                      className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-800 disabled:opacity-50 text-white font-semibold rounded-xl text-xs transition-all flex items-center justify-center gap-1.5"
                    >
                      {actionLoading ? (
                        <span className="inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                      ) : (
                        <>
                          <CheckCircle className="w-4 h-4" />
                          <span>Mark Grievance as Completed</span>
                        </>
                      )}
                    </button>
                  </form>
                )}

                {['Completed', 'closed'].includes(selectedComplaint.status) && (
                  <div className="space-y-3">
                    <div className="bg-emerald-950/20 border border-emerald-500/20 p-4 rounded-xl flex items-start gap-3">
                      <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold block text-emerald-300 text-xs">Grievance Completed</span>
                        <p className="text-gray-400 text-xs mt-1">Resolution notes: "{selectedComplaint.resolutionText}"</p>
                        <span className="text-[9px] text-gray-500 block mt-2">Completed in {(selectedComplaint.resolutionTimeMs / (1000 * 60 * 60)).toFixed(1)} hours</span>
                      </div>
                    </div>

                    {selectedComplaint.feedback && (
                      <div className="bg-amber-950/20 border border-amber-500/20 p-4 rounded-xl flex items-start gap-3">
                        <Star className="w-5 h-5 text-amber-400 fill-amber-400 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-semibold block text-amber-300 text-xs">Citizen Feedback Review</span>
                          <div className="flex gap-1 my-1">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <Star
                                key={star}
                                className={`w-3.5 h-3.5 ${
                                  star <= selectedComplaint.feedback.rating
                                    ? 'text-amber-400 fill-amber-400'
                                    : 'text-gray-600'
                                }`}
                              />
                            ))}
                          </div>
                          {selectedComplaint.feedback.comment && (
                            <p className="text-gray-300 text-xs italic mt-1">
                              "{selectedComplaint.feedback.comment}"
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

            </div>
          ) : (
            <div className="glass-panel p-12 rounded-2xl border border-white/10 h-full flex flex-col items-center justify-center text-center text-gray-500">
              <Clock className="w-12 h-12 text-gray-600 mb-3 animate-pulse" />
              <p className="text-sm">Select an active complaint assignment card from the left panel to inspect details and perform operations.</p>
            </div>
          )}
        </div>

      </div>

    </div>
  );
}
