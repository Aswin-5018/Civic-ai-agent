import React, { useState, useEffect } from 'react';
import { adminAPI, departmentAPI, complaintAPI } from '../services/api';
import { 
  Shield, BarChart2, Users, FileText, CheckCircle, Clock, 
  Settings, AlertTriangle, Sparkles, Filter, Plus, Edit, 
  Trash, ChevronRight, Eye, RefreshCw, Send, CheckSquare, X, ArrowDown, MapPin, Star
} from 'lucide-react';

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('overview');
  const [stats, setStats] = useState(null);
  const [complaints, setComplaints] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [officers, setOfficers] = useState([]);
  const [aiLogs, setAiLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  // Selected Items for details or override
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [overrideCategory, setOverrideCategory] = useState('');
  const [overrideDept, setOverrideDept] = useState('');
  const [overridePriority, setOverridePriority] = useState('medium');
  const [assignedOfficerId, setAssignedOfficerId] = useState('');
  const [overrideError, setOverrideError] = useState('');

  // Register Officer Form State
  const [officerName, setOfficerName] = useState('');
  const [officerEmail, setOfficerEmail] = useState('');
  const [officerPassword, setOfficerPassword] = useState('');
  const [officerDeptId, setOfficerDeptId] = useState('');
  const [officerPhone, setOfficerPhone] = useState('');
  const [officerAddress, setOfficerAddress] = useState('');
  const [officerSuccess, setOfficerSuccess] = useState('');
  const [officerError, setOfficerError] = useState('');

  // Create Department Form State
  const [deptName, setDeptName] = useState('');
  const [deptDesc, setDeptDesc] = useState('');
  const [deptSuccess, setDeptSuccess] = useState('');
  const [deptError, setDeptError] = useState('');

  // Reassign Officer Department state
  const [reassignOfficerId, setReassignOfficerId] = useState('');
  const [reassignDeptId, setReassignDeptId] = useState('');
  const [reassignSuccess, setReassignSuccess] = useState('');

  // Filters for complaints monitor
  const [monitorStatus, setMonitorStatus] = useState('');
  const [monitorDept, setMonitorDept] = useState('');
  const [monitorWard, setMonitorWard] = useState('');
  const [monitorPriority, setMonitorPriority] = useState('');

  // Analytics & Reports State
  const [analyticsData, setAnalyticsData] = useState([]);
  const [reportsData, setReportsData] = useState([]);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  // Filters for reports
  const [reportStatus, setReportStatus] = useState('');
  const [reportDept, setReportDept] = useState('');
  const [reportWard, setReportWard] = useState('');
  const [reportPriority, setReportPriority] = useState('');
  const [reportSeverity, setReportSeverity] = useState('');

  const loadAnalytics = async () => {
    try {
      setAnalyticsLoading(true);
      const data = await adminAPI.getAnalytics();
      setAnalyticsData(data);
    } catch (err) {
      console.error('Failed to load analytics:', err);
    } finally {
      setAnalyticsLoading(false);
    }
  };

  const loadReports = async () => {
    try {
      setReportsLoading(true);
      const params = {};
      if (reportStatus) params.status = reportStatus;
      if (reportDept) params.department = reportDept;
      if (reportWard) params.wardNumber = reportWard;
      if (reportPriority) params.priority = reportPriority;
      if (reportSeverity) params.severity = reportSeverity;
      const data = await adminAPI.getReports(params);
      setReportsData(data);
    } catch (err) {
      console.error('Failed to load reports:', err);
    } finally {
      setReportsLoading(false);
    }
  };

  const loadAllData = async () => {
    try {
      setLoading(true);
      const dashboardStats = await adminAPI.getDashboard();
      setStats(dashboardStats);

      const allComplaints = await complaintAPI.getAll();
      setComplaints(allComplaints);

      const allDepts = await departmentAPI.getAll();
      setDepartments(allDepts);
      if (allDepts.length > 0) {
        setOfficerDeptId(allDepts[0]._id);
        setOverrideDept(allDepts[0]._id);
        setReassignDeptId(allDepts[0]._id);
      }

      const allOfficers = await adminAPI.getOfficers();
      setOfficers(allOfficers);

      const logs = await adminAPI.getAiLogs();
      setAiLogs(logs);
    } catch (err) {
      console.error('Failed to load admin dataset:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllData();
  }, []);

  useEffect(() => {
    if (activeTab === 'analytics') {
      loadAnalytics();
    } else if (activeTab === 'reports') {
      loadReports();
    }
  }, [activeTab, reportStatus, reportDept, reportWard, reportPriority, reportSeverity]);

  const handleOverrideSubmit = async (e) => {
    e.preventDefault();
    setOverrideError('');
    try {
      await adminAPI.manualOverride(selectedComplaint._id, {
        category: overrideCategory,
        departmentId: overrideDept,
        priority: overridePriority,
        officerId: assignedOfficerId
      });
      setSelectedComplaint(null);
      setAssignedOfficerId('');
      await loadAllData();
    } catch (err) {
      setOverrideError(err.message || 'Manual override failed.');
    }
  };

  const handleRegisterOfficer = async (e) => {
    e.preventDefault();
    setOfficerError('');
    setOfficerSuccess('');
    try {
      await adminAPI.createOfficer({
        name: officerName,
        email: officerEmail,
        password: officerPassword,
        departmentId: officerDeptId,
        phone: officerPhone,
        address: officerAddress
      });
      setOfficerSuccess('Officer registered successfully!');
      setOfficerName('');
      setOfficerEmail('');
      setOfficerPassword('');
      setOfficerPhone('');
      setOfficerAddress('');
      await loadAllData();
    } catch (err) {
      setOfficerError(err.message || 'Officer registration failed.');
    }
  };

  const handleCreateDepartment = async (e) => {
    e.preventDefault();
    setDeptError('');
    setDeptSuccess('');
    try {
      await adminAPI.createDepartment({
        name: deptName,
        description: deptDesc
      });
      setDeptSuccess('Department created successfully!');
      setDeptName('');
      setDeptDesc('');
      await loadAllData();
    } catch (err) {
      setDeptError(err.message || 'Department creation failed.');
    }
  };

  const handleReassignOfficer = async (e) => {
    e.preventDefault();
    setReassignSuccess('');
    try {
      await adminAPI.reassignOfficer(reassignOfficerId, reassignDeptId);
      setReassignSuccess('Officer department updated successfully.');
      setReassignOfficerId('');
      await loadAllData();
    } catch (err) {
      console.error(err);
    }
  };

  // Export report to CSV (client-side generation, lightweight)
  const handleExportCSV = () => {
    let csvContent = 'data:text/csv;charset=utf-8,';
    csvContent += 'Complaint ID,Title,Category,Department,Priority,Severity,Ward,Status,Created At\n';

    complaints.forEach((c) => {
      const id = c._id;
      const title = `"${c.title.replace(/"/g, '""')}"`;
      const category = c.category || 'Unassigned';
      const dept = c.department ? c.department.name : 'Unassigned';
      const priority = c.priority || 'Unassigned';
      const severity = c.severity || 'Unassigned';
      const ward = c.wardNumber || 'Unknown';
      const status = c.status;
      const date = new Date(c.createdAt).toLocaleDateString();

      csvContent += `${id},${title},${category},${dept},${priority},${severity},${ward},${status},${date}\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `CivicPulse_Report_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Filter complaints list
  const filteredComplaints = complaints.filter(c => {
    if (monitorStatus && c.status !== monitorStatus) return false;
    if (monitorDept && (!c.department || c.department._id !== monitorDept)) return false;
    if (monitorWard && c.wardNumber !== monitorWard) return false;
    if (monitorPriority && c.priority !== monitorPriority) return false;
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 relative z-10">
      
      {/* Top Admin Dashboard Tab Selectors */}
      <div className="flex flex-wrap gap-2 mb-8 border-b border-white/5 pb-4">
        {[
          { id: 'overview', label: 'Dashboard', icon: BarChart2 },
          { id: 'officers', label: 'Officer Management', icon: Users },
          { id: 'departments', label: 'Department Management', icon: Settings },
          { id: 'complaints', label: 'Complaint Monitoring', icon: FileText },
          { id: 'analytics', label: 'Analytics', icon: BarChart2 },
          { id: 'reports', label: 'Reports', icon: FileText }
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                setSelectedComplaint(null);
              }}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border transition-all ${
                activeTab === tab.id
                  ? 'bg-violet-600 border-violet-500 text-white shadow-lg shadow-violet-600/20'
                  : 'bg-white/5 border-white/10 text-gray-400 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="py-24 text-center text-gray-400">
          <div className="w-12 h-12 border-2 border-violet-500/20 border-t-violet-500 rounded-full animate-spin mx-auto mb-4"></div>
          Loading Admin Control panel...
        </div>
      ) : (
        <div className="space-y-6">
          
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-8">
              {/* KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
                {[
                  { title: 'Total Tickets', val: stats?.totalComplaints, color: 'text-white', bg: 'bg-violet-500/10' },
                  { title: 'Resolved Cases', val: stats?.resolvedComplaints, color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
                  { title: 'Active Cases', val: stats?.activeComplaints, color: 'text-blue-400', bg: 'bg-blue-500/10' },
                  { title: 'Manual Review', val: stats?.needsReview, color: 'text-rose-400', bg: 'bg-rose-500/10', border: stats?.needsReview > 0 ? 'border-rose-500/30' : 'border-white/10' },
                  { title: 'Avg Res Time', val: `${stats?.avgResolutionTimeHours} hrs`, color: 'text-amber-400', bg: 'bg-amber-500/10' },
                  { title: 'AI Success Rate', val: `${stats?.aiSuccessRate}%`, color: 'text-purple-400', bg: 'bg-purple-500/10' }
                ].map((kpi, idx) => (
                  <div key={idx} className={`glass-panel p-5 rounded-2xl border ${kpi.border || 'border-white/10'} ${kpi.bg}`}>
                    <p className="text-gray-400 text-[10px] uppercase font-bold tracking-wider">{kpi.title}</p>
                    <h3 className={`text-xl font-extrabold mt-1.5 ${kpi.color}`}>{kpi.val}</h3>
                  </div>
                ))}
              </div>

              {/* Aggregation charts (HTML-based sleek bars to prevent Chart.js script load issues) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                
                {/* Department Counts Bar Grid */}
                <div className="glass-panel p-6 rounded-2xl border border-white/10">
                  <h3 className="text-sm font-bold text-white mb-6 flex items-center gap-2">
                    <BarChart2 className="w-5 h-5 text-violet-400" />
                    Complaint Volumes by Department
                  </h3>
                  <div className="space-y-4">
                    {stats?.departmentVolumes.map((vol, idx) => (
                      <div key={idx} className="space-y-1.5">
                        <div className="flex justify-between text-xs font-medium">
                          <span className="text-gray-300">{vol.name}</span>
                          <span className="text-white font-semibold">{vol.count}</span>
                        </div>
                        <div className="w-full bg-white/5 h-2 rounded-full overflow-hidden">
                          <div 
                            className="bg-gradient-to-r from-violet-600 to-indigo-500 h-full rounded-full"
                            style={{ width: `${stats.totalComplaints > 0 ? (vol.count / stats.totalComplaints) * 100 : 0}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Ward Counts Bar Grid */}
                <div className="glass-panel p-6 rounded-2xl border border-white/10">
                  <h3 className="text-sm font-bold text-white mb-6 flex items-center gap-2">
                    <MapPin className="w-5 h-5 text-violet-400" />
                    Grievance Distribution by City Ward
                  </h3>
                  {stats?.wardVolumes.length === 0 ? (
                    <p className="text-gray-500 text-xs py-8 text-center">No ward data recorded.</p>
                  ) : (
                    <div className="space-y-4">
                      {stats?.wardVolumes.map((vol, idx) => (
                        <div key={idx} className="space-y-1.5">
                          <div className="flex justify-between text-xs font-medium">
                            <span className="text-gray-300">Ward Number {vol.ward}</span>
                            <span className="text-white font-semibold">{vol.count}</span>
                          </div>
                          <div className="w-full bg-white/5 h-2 rounded-full overflow-hidden">
                            <div 
                              className="bg-gradient-to-r from-purple-600 to-violet-500 h-full rounded-full"
                              style={{ width: `${stats.totalComplaints > 0 ? (vol.count / stats.totalComplaints) * 100 : 0}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

              </div>

              {/* Action Buttons Panel */}
              <div className="flex justify-between items-center bg-white/5 border border-white/5 p-4 rounded-2xl">
                <div>
                  <h4 className="text-sm font-bold text-white">Generate Performance Reports</h4>
                  <p className="text-gray-400 text-xs mt-0.5">Export platform analytics parameters to CSV spreadsheets</p>
                </div>
                <button
                  onClick={handleExportCSV}
                  className="px-5 py-2.5 bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold rounded-xl transition-all shadow-md shadow-violet-600/20"
                >
                  Export Data to CSV
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: COMPLAINTS MONITOR */}
          {activeTab === 'complaints' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              
              {/* Left Column: Complaints list and Filters */}
              <div className="lg:col-span-5 space-y-4">
                <div className="glass-panel p-5 rounded-2xl border border-white/10 flex flex-col h-[650px]">
                  <h3 className="text-base font-bold text-white pb-3 border-b border-white/5 mb-4">Grievances Registry</h3>
                  
                  {/* Filters Grid */}
                  <div className="grid grid-cols-2 gap-2 mb-4">
                    <select
                      value={monitorStatus}
                      onChange={(e) => setMonitorStatus(e.target.value)}
                      className="bg-white/5 border border-white/10 rounded-xl px-2 py-1.5 text-xs text-gray-300 outline-none focus:border-violet-500"
                    >
                      <option value="" className="bg-gray-900 text-white">All Statuses</option>
                      <option value="submitted" className="bg-gray-900 text-white">Submitted</option>
                      <option value="assigned" className="bg-gray-900 text-white">Assigned</option>
                      <option value="in_progress" className="bg-gray-900 text-white">In Progress</option>
                      <option value="resolved" className="bg-gray-900 text-white">Resolved</option>
                      <option value="closed" className="bg-gray-900 text-white">Closed</option>
                      <option value="needs_manual_review" className="bg-gray-900 text-white">Needs Review</option>
                    </select>

                    <select
                      value={monitorDept}
                      onChange={(e) => setMonitorDept(e.target.value)}
                      className="bg-white/5 border border-white/10 rounded-xl px-2 py-1.5 text-xs text-gray-300 outline-none focus:border-violet-500"
                    >
                      <option value="" className="bg-gray-900 text-white">All Depts</option>
                      {departments.map((d) => (
                        <option key={d._id} value={d._id} className="bg-gray-900 text-white">{d.name}</option>
                      ))}
                    </select>
                  </div>

                  {/* Scrollable list */}
                  <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                    {filteredComplaints.length === 0 ? (
                      <p className="text-gray-500 text-xs py-8 text-center">No matching complaints found.</p>
                    ) : (
                      filteredComplaints.map((c) => (
                        <div
                          key={c._id}
                          onClick={() => { 
                            setSelectedComplaint(c); 
                            setOverrideCategory(c.category || ''); 
                            setOverrideDept(c.department?._id || ''); 
                            setOverridePriority(c.priority || 'medium'); 
                            setAssignedOfficerId(c.assignedOfficer?._id || c.assignedOfficer || ''); 
                          }}
                          className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                            selectedComplaint?._id === c._id
                              ? 'bg-violet-600/10 border-violet-500'
                              : 'bg-white/[0.02] border-white/5 hover:border-white/10'
                          }`}
                        >
                          <div className="flex justify-between items-start gap-2">
                            <span className="text-[9px] font-bold text-gray-400 bg-white/5 border border-white/5 px-2 py-0.5 rounded">
                              Ward {c.wardNumber}
                            </span>
                            <span className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded border ${
                              c.status === 'needs_manual_review' ? 'bg-rose-500/10 text-rose-400 border-rose-500/20 animate-pulse' :
                              c.status === 'resolved' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' :
                              'bg-white/5 text-gray-400 border-white/5'
                            }`}>
                              {c.status.replace('_', ' ')}
                            </span>
                          </div>
                          <h4 className="font-semibold text-xs text-white mt-2 line-clamp-1">{c.title}</h4>
                          <div className="flex justify-between text-[9px] text-gray-500 mt-2">
                            <span>{c.category || 'Unassigned Category'}</span>
                            <span>{new Date(c.createdAt).toLocaleDateString()}</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* Right Column: Complaint detailed review panel with override tools */}
              <div className="lg:col-span-7">
                {selectedComplaint ? (
                  <div className="glass-panel p-6 rounded-2xl border border-white/10 space-y-6">
                    <div className="flex justify-between items-start pb-4 border-b border-white/5">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-gray-400 bg-white/5 border border-white/10 px-2 py-0.5 rounded">
                            Ward {selectedComplaint.wardNumber}
                          </span>
                          <span className="text-xs text-violet-300 font-semibold">{selectedComplaint.category || 'Unassigned Category'}</span>
                        </div>
                        <h2 className="text-lg font-bold text-white mt-2">{selectedComplaint.title}</h2>
                      </div>
                      <span className="text-[10px] font-mono text-gray-500">ID: {selectedComplaint._id}</span>
                    </div>

                    <div className="text-xs text-gray-300 leading-relaxed bg-white/[0.01] border border-white/5 p-4 rounded-xl space-y-2">
                      <span className="font-bold text-white block">Citizen grievance description:</span>
                      <p>{selectedComplaint.description}</p>
                    </div>

                    {/* Geolocation Details */}
                    <div className="text-xs text-gray-400 space-y-1">
                      <p><span className="text-gray-500">Coordinate Pin:</span> {selectedComplaint.location.latitude.toFixed(6)}, {selectedComplaint.location.longitude.toFixed(6)}</p>
                      {selectedComplaint.location.address && <p><span className="text-gray-500">Landmark Address:</span> {selectedComplaint.location.address}</p>}
                      {selectedComplaint.gpsLocation?.latitude && <p><span className="text-emerald-500">GPS Locked:</span> {selectedComplaint.gpsLocation.latitude.toFixed(6)}, {selectedComplaint.gpsLocation.longitude.toFixed(6)}</p>}
                    </div>

                    {/* BEFORE / AFTER Photo proof displays */}
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <span className="text-[9px] text-gray-500 block mb-1">Attached photo:</span>
                        {selectedComplaint.imageUrl ? (
                          <img src={selectedComplaint.imageUrl} alt="Before" className="h-28 w-full object-cover rounded-lg border border-white/10" />
                        ) : (
                          <div className="h-28 bg-white/[0.02] border border-white/5 rounded-lg flex items-center justify-center text-[10px] text-gray-500">No Image</div>
                        )}
                      </div>
                      <div>
                        <span className="text-[9px] text-gray-500 block mb-1">Resolution photo proof:</span>
                        {selectedComplaint.resolutionProofImageUrl ? (
                          <img src={selectedComplaint.resolutionProofImageUrl} alt="After" className="h-28 w-full object-cover rounded-lg border border-white/10" />
                        ) : (
                          <div className="h-28 bg-white/[0.02] border border-white/5 rounded-lg flex items-center justify-center text-[10px] text-gray-500">Not Resolved</div>
                        )}
                      </div>
                    </div>

                    {/* AI Monitor details inside details panel */}
                    <div className="bg-white/5 border border-white/5 p-4 rounded-xl space-y-2 text-xs">
                      <span className="font-bold text-white flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-violet-400" />
                        AI Pipeline Analysis
                      </span>
                      <p><span className="text-gray-500">Extracted Summary:</span> {selectedComplaint.summary || 'Awaiting Analysis'}</p>
                      <p><span className="text-gray-500">Department Hint:</span> {selectedComplaint.department ? selectedComplaint.department.name : 'Unassigned'}</p>
                      <p><span className="text-gray-500">Priority Level:</span> <span className="capitalize font-semibold text-violet-400">{selectedComplaint.priority || 'None'}</span></p>
                      {selectedComplaint.aiSuggestedResolution && <p><span className="text-gray-500">AI Suggested Steps:</span> <code className="text-violet-300 font-mono text-[10px]">{selectedComplaint.aiSuggestedResolution}</code></p>}
                    </div>

                    {/* Citizen Feedback display for Admin */}
                    {selectedComplaint.feedback && (
                      <div className="bg-amber-950/20 border border-amber-500/20 p-4 rounded-xl space-y-2 text-xs">
                        <span className="font-bold text-amber-300 flex items-center gap-1.5">
                          <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                          Citizen Feedback Review
                        </span>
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
                          <p className="text-gray-300 italic">
                            "{selectedComplaint.feedback.comment}"
                          </p>
                        )}
                      </div>
                    )}

                    {/* MANUAL ROUTING / REVIEW OVERRIDE CARD */}
                    <div className="border-t border-white/5 pt-5 space-y-4">
                      <div className="bg-violet-600/5 border border-violet-500/20 p-4 rounded-xl">
                        <span className="font-bold text-white text-xs block mb-3 flex items-center gap-1.5">
                          <AlertTriangle className="w-4 h-4 text-violet-400" />
                          Manual Review Rerouting Override
                        </span>
                        
                        {overrideError && (
                          <div className="bg-red-950/40 border border-red-500/30 text-red-300 p-2 rounded-lg text-xs mb-3 text-center">
                            {overrideError}
                          </div>
                        )}

                        <form onSubmit={handleOverrideSubmit} className="space-y-3">
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[10px] text-gray-400 mb-1">Override Category</label>
                              <select
                                value={overrideCategory}
                                onChange={(e) => setOverrideCategory(e.target.value)}
                                required
                                className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-xs text-white outline-none"
                              >
                                <option value="" className="bg-gray-900 text-white">Select Category</option>
                                <option value="Road Damage" className="bg-gray-900 text-white">Road Damage</option>
                                <option value="Water Leakage" className="bg-gray-900 text-white">Water Leakage</option>
                                <option value="Street Light Failure" className="bg-gray-900 text-white">Street Light Failure</option>
                                <option value="Garbage Overflow" className="bg-gray-900 text-white">Garbage Overflow</option>
                                <option value="Drainage Issue" className="bg-gray-900 text-white">Drainage Issue</option>
                                <option value="Public Health Issue" className="bg-gray-900 text-white">Public Health Issue</option>
                                <option value="Tree Fall" className="bg-gray-900 text-white">Tree Fall</option>
                                <option value="Park Maintenance" className="bg-gray-900 text-white">Park Maintenance</option>
                              </select>
                            </div>

                            <div>
                              <label className="block text-[10px] text-gray-400 mb-1">Override routed Department</label>
                              <select
                                value={overrideDept}
                                onChange={(e) => setOverrideDept(e.target.value)}
                                required
                                className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-xs text-white outline-none"
                              >
                                {departments.map((d) => (
                                  <option key={d._id} value={d._id} className="bg-gray-900 text-white">{d.name}</option>
                                ))}
                              </select>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[10px] text-gray-400 mb-1">Override Priority level</label>
                              <select
                                value={overridePriority}
                                onChange={(e) => setOverridePriority(e.target.value)}
                                className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-xs text-white outline-none"
                              >
                                <option value="low" className="bg-gray-900 text-white">Low</option>
                                <option value="medium" className="bg-gray-900 text-white">Medium</option>
                                <option value="high" className="bg-gray-900 text-white">High</option>
                                <option value="critical" className="bg-gray-900 text-white">Critical</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-[10px] text-gray-400 mb-1">Assign Officer (Optional)</label>
                              <select
                                value={assignedOfficerId}
                                onChange={(e) => setAssignedOfficerId(e.target.value)}
                                className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-xs text-white outline-none"
                              >
                                <option value="" className="bg-gray-900 text-white">Auto-Assign via AI Workload</option>
                                {officers
                                  .filter((o) => o.department?._id === overrideDept && o.status === 'active')
                                  .map((o) => (
                                    <option key={o._id} value={o.user?._id} className="bg-gray-900 text-white">
                                      {o.user?.name} (Active: {o.activeComplaintsCount})
                                    </option>
                                  ))}
                              </select>
                            </div>
                          </div>

                          <div className="flex justify-end pt-2">
                            <button
                              type="submit"
                              className="w-full sm:w-auto px-6 py-2 bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>Save & Route Ticket</span>
                            </button>
                          </div>
                        </form>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="glass-panel p-12 rounded-2xl border border-white/10 h-full flex flex-col items-center justify-center text-center text-gray-500">
                    <FileText className="w-12 h-12 text-gray-600 mb-3 animate-pulse" />
                    <p className="text-sm">Select a complaint item from the registry registry list to audit detail metadata or manually override category routing parameters.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: OFFICER MANAGEMENT */}
          {activeTab === 'officers' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              
              {/* Left Side: Officers Register Form */}
              <div className="lg:col-span-5 space-y-6">
                <div className="glass-panel p-6 rounded-2xl border border-white/10">
                  <h3 className="text-base font-bold text-white mb-4 flex items-center gap-2">
                    <Plus className="w-4 h-4 text-violet-400" />
                    Register New Department Officer
                  </h3>

                  {officerError && <div className="bg-red-950/40 border border-red-500/30 text-red-300 p-2 rounded-lg text-xs mb-3 text-center">{officerError}</div>}
                  {officerSuccess && <div className="bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 p-2 rounded-lg text-xs mb-3 text-center">{officerSuccess}</div>}

                  <form onSubmit={handleRegisterOfficer} className="space-y-3">
                    <input
                      type="text" required placeholder="Full Name" value={officerName} onChange={(e) => setOfficerName(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-xs text-white outline-none focus:border-violet-500"
                    />
                    <input
                      type="email" required placeholder="Email Address" value={officerEmail} onChange={(e) => setOfficerEmail(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-xs text-white outline-none focus:border-violet-500"
                    />
                    <input
                      type="password" required placeholder="Password" value={officerPassword} onChange={(e) => setOfficerPassword(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-xs text-white outline-none focus:border-violet-500"
                    />
                    <select
                      value={officerDeptId} onChange={(e) => setOfficerDeptId(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-xs text-white outline-none"
                    >
                      {departments.map((d) => (
                        <option key={d._id} value={d._id} className="bg-gray-900 text-white">{d.name}</option>
                      ))}
                    </select>
                    <input
                      type="tel" placeholder="Phone Number (Optional)" value={officerPhone} onChange={(e) => setOfficerPhone(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-xs text-white outline-none focus:border-violet-500"
                    />
                    <textarea
                      placeholder="Officer Station / Address (Optional)" value={officerAddress} onChange={(e) => setOfficerAddress(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-xs text-white outline-none focus:border-violet-500 resize-none h-16"
                    />
                    <button type="submit" className="w-full py-2 bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold rounded-lg">
                      Register Officer
                    </button>
                  </form>
                </div>

                {/* Reassign Officer Department Card */}
                <div className="glass-panel p-6 rounded-2xl border border-white/10">
                  <h3 className="text-base font-bold text-white mb-4 flex items-center gap-2">
                    <Edit className="w-4 h-4 text-violet-400" />
                    Reassign Officer Department
                  </h3>

                  {reassignSuccess && <div className="bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 p-2 rounded-lg text-xs mb-3 text-center">{reassignSuccess}</div>}

                  <form onSubmit={handleReassignOfficer} className="space-y-3">
                    <select
                      value={reassignOfficerId} onChange={(e) => setReassignOfficerId(e.target.value)} required
                      className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-xs text-white outline-none"
                    >
                      <option value="" className="bg-gray-900 text-white">Select Officer</option>
                      {officers.map((o) => (
                        <option key={o._id} value={o._id} className="bg-gray-900 text-white">{o.user?.name} ({o.department?.name})</option>
                      ))}
                    </select>

                    <select
                      value={reassignDeptId} onChange={(e) => setReassignDeptId(e.target.value)} required
                      className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-xs text-white outline-none"
                    >
                      {departments.map((d) => (
                        <option key={d._id} value={d._id} className="bg-gray-900 text-white">{d.name}</option>
                      ))}
                    </select>

                    <button type="submit" className="w-full py-2 bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold rounded-lg">
                      Reassign Department
                    </button>
                  </form>
                </div>
              </div>

              {/* Right Side: Officers List */}
              <div className="lg:col-span-7">
                <div className="glass-panel p-6 rounded-2xl border border-white/10 h-[600px] flex flex-col">
                  <h3 className="text-base font-bold text-white pb-3 border-b border-white/5 mb-4">Active Municipal Officers</h3>
                  <div className="flex-1 overflow-y-auto space-y-4 pr-1">
                    {officers.map((o) => (
                      <div key={o._id} className="bg-white/[0.01] border border-white/5 p-4 rounded-xl flex items-center justify-between gap-4">
                        <div>
                          <h4 className="font-semibold text-xs text-white">{o.user?.name || 'Unknown Officer'}</h4>
                          <span className="text-[9px] text-violet-300 font-semibold">{o.department?.name || 'Unassigned Dept'}</span>
                          <div className="flex items-center gap-4 mt-2 text-[10px] text-gray-500">
                            <span>Pending: {o.activeComplaintsCount}</span>
                            <span>Resolved: {o.resolvedComplaintsCount}</span>
                            <span className="flex items-center gap-0.5 text-amber-400 font-bold">
                              <Star className="w-3 h-3 fill-current" />
                              {o.rating}
                            </span>
                          </div>
                        </div>
                        <span className="text-[10px] font-mono text-gray-500">{o.user?.email}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

            </div>
          )}

          {/* TAB 4: DEPARTMENTS MANAGER */}
          {activeTab === 'departments' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              
              {/* Left Column: Create Dept form */}
              <div className="lg:col-span-5">
                <div className="glass-panel p-6 rounded-2xl border border-white/10">
                  <h3 className="text-base font-bold text-white mb-4 flex items-center gap-2">
                    <Plus className="w-4 h-4 text-violet-400" />
                    Create Department Profile
                  </h3>

                  {deptError && <div className="bg-red-950/40 border border-red-500/30 text-red-300 p-2 rounded-lg text-xs mb-3 text-center">{deptError}</div>}
                  {deptSuccess && <div className="bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 p-2 rounded-lg text-xs mb-3 text-center">{deptSuccess}</div>}

                  <form onSubmit={handleCreateDepartment} className="space-y-4">
                    <div>
                      <label className="block text-[10px] text-gray-400 mb-1">Department Title Name</label>
                      <input
                        type="text" required value={deptName} onChange={(e) => setDeptName(e.target.value)}
                        placeholder="e.g. Drainage Department"
                        className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-xs text-white outline-none focus:border-violet-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-gray-400 mb-1">Description / Responsibility Area</label>
                      <textarea
                        value={deptDesc} onChange={(e) => setDeptDesc(e.target.value)}
                        placeholder="Detail responsibility focus areas..."
                        className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-xs text-white outline-none focus:border-violet-500 resize-none h-20"
                      />
                    </div>
                    <button type="submit" className="w-full py-2 bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold rounded-lg">
                      Create Department
                    </button>
                  </form>
                </div>
              </div>

              {/* Right Column: Departments list */}
              <div className="lg:col-span-7">
                <div className="glass-panel p-6 rounded-2xl border border-white/10 h-[500px] flex flex-col">
                  <h3 className="text-base font-bold text-white pb-3 border-b border-white/5 mb-4">Configured Departments</h3>
                  <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                    {departments.map((d) => (
                      <div key={d._id} className="bg-white/[0.01] border border-white/5 p-4 rounded-xl flex items-center justify-between gap-4">
                        <div>
                          <h4 className="font-semibold text-xs text-white">{d.name}</h4>
                          <p className="text-[10px] text-gray-400 mt-1">{d.description || 'No description listed.'}</p>
                        </div>
                        <span className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded border ${
                          d.status === 'active' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-gray-500/10 text-gray-400 border-white/5'
                        }`}>
                          {d.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

            </div>
          )}

          {/* TAB 5: ANALYTICS */}
          {activeTab === 'analytics' && (
            <div className="space-y-6">
              <div className="glass-panel p-6 rounded-2xl border border-white/10 flex flex-col">
                <div className="flex items-center justify-between pb-3 border-b border-white/5 mb-6">
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <BarChart2 className="w-5 h-5 text-violet-400" />
                    Civic Analytics & Department Performance
                  </h3>
                  <span className="text-[10px] bg-white/5 px-2.5 py-1 rounded text-gray-400">
                    Live database aggregation query
                  </span>
                </div>

                {analyticsLoading ? (
                  <div className="py-12 text-center text-gray-400">
                    <div className="w-8 h-8 border-2 border-violet-500/20 border-t-violet-500 rounded-full animate-spin mx-auto mb-2"></div>
                    Loading analytics...
                  </div>
                ) : analyticsData.length === 0 ? (
                  <p className="text-gray-500 text-xs py-8 text-center">No analytics data records available.</p>
                ) : (
                  <div className="space-y-6">
                    {/* Performance Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      {analyticsData.slice(0, 3).map((item, idx) => (
                        <div key={idx} className="bg-white/[0.02] border border-white/5 p-4 rounded-xl flex flex-col justify-between">
                          <div>
                            <span className="text-xs text-gray-400 font-bold block mb-1">
                              {item.department ? item.department.name : 'General'}
                            </span>
                            <h4 className="text-lg font-bold text-white">Daily Registered: {item.totalComplaints}</h4>
                            <p className="text-xs text-gray-500 mt-1">Resolved: {item.resolvedComplaints}</p>
                          </div>
                          <div className="text-[10px] text-violet-300 font-mono mt-3 border-t border-white/5 pt-2">
                            Avg Resolution Time: <span className="font-bold">{(item.avgResolutionTimeMs / (1000 * 60 * 60)).toFixed(1)} hrs</span>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Tabular breakdown */}
                    <div className="border border-white/5 rounded-xl overflow-hidden">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-white/5 text-gray-400 border-b border-white/10">
                            <th className="p-3">Date</th>
                            <th className="p-3">Department</th>
                            <th className="p-3 text-center">Registered</th>
                            <th className="p-3 text-center">Resolved</th>
                            <th className="p-3 text-right">Avg Resolution Time</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5 text-gray-200">
                          {analyticsData.map((item, idx) => (
                            <tr key={idx} className="hover:bg-white/[0.01]">
                              <td className="p-3">{new Date(item.date).toLocaleDateString()}</td>
                              <td className="p-3 font-semibold">{item.department ? item.department.name : 'Unassigned/Manual Review'}</td>
                              <td className="p-3 text-center">{item.totalComplaints}</td>
                              <td className="p-3 text-center">{item.resolvedComplaints}</td>
                              <td className="p-3 text-right font-mono text-violet-300">{(item.avgResolutionTimeMs / (1000 * 60 * 60)).toFixed(1)} hrs</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 6: REPORTS */}
          {activeTab === 'reports' && (
            <div className="space-y-6">
              <div className="glass-panel p-6 rounded-2xl border border-white/10 flex flex-col">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/5 mb-6">
                  <div>
                    <h3 className="text-base font-bold text-white flex items-center gap-2">
                      <FileText className="w-5 h-5 text-violet-400" />
                      Civic Intelligence Reports Generator
                    </h3>
                    <p className="text-xs text-gray-400 mt-1">Export filtered lists of grievances to CSV for external auditing</p>
                  </div>

                  <button
                    onClick={() => {
                      let csvContent = 'data:text/csv;charset=utf-8,';
                      csvContent += 'Complaint ID,Title,Category,Department,Priority,Severity,Ward,Status,Created At\n';

                      reportsData.forEach((c) => {
                        const id = c._id;
                        const title = `"${c.title.replace(/"/g, '""')}"`;
                        const category = c.category || 'Unassigned';
                        const dept = c.department ? c.department.name : 'Unassigned';
                        const priority = c.priority || 'Unassigned';
                        const severity = c.severity || 'Unassigned';
                        const ward = c.wardNumber || 'Unknown';
                        const status = c.status;
                        const date = new Date(c.createdAt).toLocaleDateString();

                        csvContent += `${id},${title},${category},${dept},${priority},${severity},${ward},${status},${date}\n`;
                      });

                      const encodedUri = encodeURI(csvContent);
                      const link = document.createElement('a');
                      link.setAttribute('href', encodedUri);
                      link.setAttribute('download', `CivicPulse_Report_${new Date().toISOString().slice(0,10)}.csv`);
                      document.body.appendChild(link);
                      link.click();
                      document.body.removeChild(link);
                    }}
                    disabled={reportsData.length === 0}
                    className="px-4 py-2 bg-violet-600 hover:bg-violet-705 disabled:opacity-50 text-white text-xs font-semibold rounded-xl transition-all"
                  >
                    Export Report to CSV
                  </button>
                </div>

                {/* Filters grid */}
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6 bg-white/[0.01] border border-white/5 p-4 rounded-xl">
                  {/* Status */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Status</label>
                    <select
                      value={reportStatus}
                      onChange={(e) => setReportStatus(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-xs text-gray-300 outline-none"
                    >
                      <option value="" className="bg-gray-900">All Statuses</option>
                      <option value="submitted" className="bg-gray-900">Submitted</option>
                      <option value="assigned" className="bg-gray-900">Assigned</option>
                      <option value="in_progress" className="bg-gray-900">In Progress</option>
                      <option value="Completed" className="bg-gray-900">Completed</option>
                      <option value="closed" className="bg-gray-900">Closed</option>
                    </select>
                  </div>

                  {/* Department */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Department</label>
                    <select
                      value={reportDept}
                      onChange={(e) => setReportDept(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-xs text-gray-300 outline-none"
                    >
                      <option value="" className="bg-gray-900">All Departments</option>
                      {departments.map((d) => (
                        <option key={d._id} value={d._id} className="bg-gray-900">{d.name}</option>
                      ))}
                    </select>
                  </div>

                  {/* Ward */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Ward Number</label>
                    <input
                      type="number"
                      value={reportWard}
                      onChange={(e) => setReportWard(e.target.value)}
                      placeholder="e.g. 4"
                      className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-xs text-gray-300 outline-none"
                    />
                  </div>

                  {/* Priority */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Priority</label>
                    <select
                      value={reportPriority}
                      onChange={(e) => setReportPriority(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-xs text-gray-300 outline-none"
                    >
                      <option value="" className="bg-gray-900">All Priorities</option>
                      <option value="low" className="bg-gray-900">Low</option>
                      <option value="medium" className="bg-gray-900">Medium</option>
                      <option value="high" className="bg-gray-900">High</option>
                      <option value="critical" className="bg-gray-900">Critical</option>
                    </select>
                  </div>

                  {/* Severity */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Severity</label>
                    <select
                      value={reportSeverity}
                      onChange={(e) => setReportSeverity(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-xs text-gray-300 outline-none"
                    >
                      <option value="" className="bg-gray-900">All Severities</option>
                      <option value="low" className="bg-gray-900">Low</option>
                      <option value="medium" className="bg-gray-900">Medium</option>
                      <option value="high" className="bg-gray-900">High</option>
                    </select>
                  </div>
                </div>

                {reportsLoading ? (
                  <div className="py-12 text-center text-gray-400">
                    <div className="w-8 h-8 border-2 border-violet-500/20 border-t-violet-500 rounded-full animate-spin mx-auto mb-2"></div>
                    Loading reports...
                  </div>
                ) : reportsData.length === 0 ? (
                  <p className="text-gray-500 text-xs py-8 text-center">No reports match the active filters.</p>
                ) : (
                  <div className="border border-white/5 rounded-xl overflow-hidden">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-white/5 text-gray-400 border-b border-white/10">
                          <th className="p-3">Complaint</th>
                          <th className="p-3">Department</th>
                          <th className="p-3">Citizen</th>
                          <th className="p-3 text-center">Ward</th>
                          <th className="p-3 text-center">Priority</th>
                          <th className="p-3 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5 text-gray-200">
                        {reportsData.map((c) => (
                          <tr key={c._id} className="hover:bg-white/[0.01]">
                            <td className="p-3">
                              <span className="font-semibold block">{c.title}</span>
                              <span className="text-[10px] text-gray-500">{c.category || 'Uncategorized'}</span>
                            </td>
                            <td className="p-3">{c.department ? c.department.name : 'Unassigned/Manual Review'}</td>
                            <td className="p-3">
                              <span className="block">{c.citizen ? c.citizen.name : 'Unknown'}</span>
                              <span className="text-[10px] text-gray-500">{c.citizen ? c.citizen.phone : ''}</span>
                            </td>
                            <td className="p-3 text-center font-bold text-violet-300">{c.wardNumber}</td>
                            <td className="p-3 text-center">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                c.priority === 'critical' ? 'bg-red-500/10 text-red-400 border border-red-500/20' :
                                c.priority === 'high' ? 'bg-orange-500/10 text-orange-400 border border-orange-500/20' :
                                'bg-gray-500/10 text-gray-400'
                              }`}>{c.priority}</span>
                            </td>
                            <td className="p-3 text-right">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                c.status === 'Completed' ? 'bg-emerald-500/10 text-emerald-400' :
                                c.status === 'in_progress' ? 'bg-blue-500/10 text-blue-400' :
                                'bg-gray-500/10 text-gray-400'
                              }`}>{c.status}</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

        </div>
      )}

    </div>
  );
}
