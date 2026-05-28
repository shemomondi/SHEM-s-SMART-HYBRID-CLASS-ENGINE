import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Users, BookOpen, Sparkles, QrCode, ShieldAlert, FileText, Plus, 
  Download, Monitor, Signal, Calendar, Wifi, AlertTriangle, FileUp, 
  FileCheck, Play, Pause, UserCheck, RefreshCw, Layers, ArrowLeft, 
  Clock, CheckCircle, HelpCircle, Phone, Award, LogOut, ChevronRight
} from "lucide-react";
import { generateAttendancePDF } from "./components/ReportGenerator";
import AIAssistant from "./components/AIAssistant";
import { 
  Student, Lecturer, Unit, Semester, AttendanceRecord, 
  AttendanceSession, CourseMaterial, Announcement, FlaggedStudent, 
  TimelineEvent, LiveStateResponse 
} from "./types";

const INSTITUTION = "PC KINYANJUI TECHNICAL TRAINING INSTITUTE";
const DEVELOPER = "SHEM";

export default function App() {
  // App navigation entry flow states
  const [learningMode, setLearningMode] = useState<"PHYSICAL" | "ONLINE" | null>(null);
  const [role, setRole] = useState<"student" | "representative" | "lecturer" | null>(null);
  const [isEntered, setIsEntered] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  
  // Profile Editable States
  const [lecturerProfile, setLecturerProfile] = useState({
    staffNumber: "LEC/4531",
    name: "Dr. Albert Einstein",
    department: "Computer Science & IT",
    unitsAssigned: "CS101, CS104"
  });

  const [repProfile, setRepProfile] = useState({
    id: "REP/2023/102",
    name: "SHEM",
    department: "ICT & Computing Department",
    course: "BSc. Software Engineering",
    phoneNumber: "+254 700 111 222"
  });

  // Live state from server
  const [servState, setServState] = useState<LiveStateResponse>({
    activeSession: null,
    students: [],
    lecturers: [],
    units: [],
    activeSemester: null,
    sessions: [],
    attendanceRecords: [],
    materials: [],
    announcements: [],
    flaggedStudents: [],
    timeline: []
  });
  const [currentQrToken, setCurrentQrToken] = useState("");

  // Loading indicator on action
  const [syncing, setSyncing] = useState(false);

  // Client forms input state
  const [activeSessionInputs, setActiveSessionInputs] = useState({
    unitCode: "",
    venue: "",
    lecturerStaffNumber: "",
    durationMinutes: "120",
    attendanceWindowMinutes: "20"
  });

  const [newStudentInput, setNewStudentInput] = useState({
    admissionNumber: "",
    name: "",
    department: "Computer Science",
    course: "",
    yearOfStudy: "Year 3",
    phoneNumber: ""
  });

  const [newLecturerInput, setNewLecturerInput] = useState({
    staffNumber: "",
    name: "",
    department: "Computer Science",
    unitsAssigned: [] as string[]
  });

  const [newUnitInput, setNewUnitInput] = useState({
    code: "",
    name: ""
  });

  const [announcementInput, setAnnouncementInput] = useState({
    title: "",
    content: "",
    unitCode: ""
  });

  const [materialInput, setMaterialInput] = useState({
    title: "",
    unitCode: "",
    type: "note" as "note" | "video" | "pdf" | "assignment",
    dueDate: ""
  });

  const [selectedStudentForMarking, setSelectedStudentForMarking] = useState("");
  const [studentTokenInput, setStudentTokenInput] = useState("");
  const [onlineSessionDuration, setOnlineSessionDuration] = useState<number>(0);
  const [isOnlineActive, setIsOnlineActive] = useState(false);

  // Error notifications or successes
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Fetch complete state from our express server
  const fetchState = async () => {
    try {
      const resp = await fetch("/api/state");
      const data = await resp.json();
      setServState(data);
      if (data.currentQrToken) {
        setCurrentQrToken(data.currentQrToken);
      }
    } catch (err) {
      console.error("Failed syncing live status:", err);
    }
  };

  // Poll state every 3 seconds to keep dashboards 100% synchronized
  useEffect(() => {
    fetchState();
    const interval = setInterval(fetchState, 3000);
    return () => clearInterval(interval);
  }, []);

  const triggerToast = (type: "success" | "error", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  // Backend Calls
  const handleStartSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSessionInputs.unitCode || !activeSessionInputs.lecturerStaffNumber) {
      triggerToast("error", "Please configure the Unit and Lecturer to start.");
      return;
    }

    setSyncing(true);
    try {
      const resp = await fetch("/api/session/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          unitCode: activeSessionInputs.unitCode,
          venue: activeSessionInputs.venue,
          mode: learningMode,
          lecturerStaffNumber: activeSessionInputs.lecturerStaffNumber,
          durationMinutes: Number(activeSessionInputs.durationMinutes),
          attendanceWindowMinutes: Number(activeSessionInputs.attendanceWindowMinutes)
        })
      });
      const data = await resp.json();
      if (resp.ok) {
        triggerToast("success", "Active Class session initiated! Attendance tracking live.");
        fetchState();
      } else {
        triggerToast("error", data.error || "Execution error starting session.");
      }
    } catch (err) {
      triggerToast("error", "Connection error with cloud server.");
    } finally {
      setSyncing(false);
    }
  };

  const handleEndSession = async () => {
    setSyncing(true);
    try {
      const resp = await fetch("/api/session/end", { method: "POST" });
      if (resp.ok) {
        triggerToast("success", "Class completed. Post-lecture reports and absenteeism logged.");
        fetchState();
      } else {
        triggerToast("error", "Could not complete session.");
      }
    } catch (err) {
      triggerToast("error", "Connection error.");
    } finally {
      setSyncing(false);
    }
  };

  const handleTogglePause = async () => {
    try {
      const resp = await fetch("/api/session/pause", { method: "POST" });
      if (resp.ok) {
        triggerToast("success", "Attendance logging state toggled.");
        fetchState();
      }
    } catch (err) {
      triggerToast("error", "Connection error.");
    }
  };

  const handleMarkPresent = async () => {
    if (!selectedStudentForMarking) {
      triggerToast("error", "Please select your student identity first.");
      return;
    }

    const matchedStd = servState.students.find(s => s.admissionNumber === selectedStudentForMarking);
    if (!matchedStd) return;

    try {
      const resp = await fetch("/api/student/mark", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          admissionNumber: matchedStd.admissionNumber,
          name: matchedStd.name,
          token: studentTokenInput,
          mode: learningMode
        })
      });
      const data = await resp.json();
      if (resp.ok) {
        triggerToast("success", `Excellent, ${matchedStd.name}. Your attendance has been securely registered!`);
        fetchState();
        setIsOnlineActive(true);
      } else {
        triggerToast("error", data.error || "Failed marking present.");
      }
    } catch (err) {
      triggerToast("error", "Network authentication error.");
    }
  };

  // Simulating an Online Student leaving classroom early
  const handleExitOnline = async () => {
    if (!selectedStudentForMarking || !servState.activeSession) return;
    try {
      const resp = await fetch("/api/student/exit-online", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          admissionNumber: selectedStudentForMarking,
          sessionId: servState.activeSession.id,
          durationMinutes: onlineSessionDuration
        })
      });
      if (resp.ok) {
        setIsOnlineActive(false);
        triggerToast("success", "Session paused/logged. You exited the live lesson.");
        fetchState();
      }
    } catch (err) {
      triggerToast("error", "Error exiting online.");
    }
  };

  // Add items via Super Admin / CR
  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const resp = await fetch("/api/students/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newStudentInput)
      });
      const data = await resp.json();
      if (resp.ok) {
        triggerToast("success", "Student registered successfully!");
        setNewStudentInput({
          admissionNumber: "",
          name: "",
          department: "Computer Science",
          course: "",
          yearOfStudy: "Year 3",
          phoneNumber: ""
        });
        fetchState();
      } else {
        triggerToast("error", data.error);
      }
    } catch (err) {
      triggerToast("error", "API Error.");
    }
  };

  const handleAddLecturer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const resp = await fetch("/api/lecturers/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newLecturerInput)
      });
      if (resp.ok) {
        triggerToast("success", "Lecturer registered securely!");
        setNewLecturerInput({ staffNumber: "", name: "", department: "Computer Science", unitsAssigned: [] });
        fetchState();
      }
    } catch (err) {
      triggerToast("error", "API error.");
    }
  };

  const handleAddUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const resp = await fetch("/api/units/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newUnitInput)
      });
      if (resp.ok) {
        triggerToast("success", "New Academic Unit/Course Code saved.");
        setNewUnitInput({ code: "", name: "" });
        fetchState();
      }
    } catch (err) {
      triggerToast("error", "API error.");
    }
  };

  const handlePostAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const resp = await fetch("/api/announcement/post", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...announcementInput, postedBy: role === "lecturer" ? "Lecturer Office" : "Class Representative" })
      });
      if (resp.ok) {
        triggerToast("success", "Notice posted onto class board.");
        setAnnouncementInput({ title: "", content: "", unitCode: "" });
        fetchState();
      }
    } catch (err) {
      triggerToast("error", "Post error.");
    }
  };

  const handleUploadMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const resp = await fetch("/api/material/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(materialInput)
      });
      if (resp.ok) {
        triggerToast("success", "Educational resource material published.");
        setMaterialInput({ title: "", unitCode: "", type: "note", dueDate: "" });
        fetchState();
      }
    } catch (err) {
      triggerToast("error", "Upload error.");
    }
  };

  const handleEndSemester = async () => {
    if (!window.confirm("CR Warn: Ending the academic semester will completely archive operational reports and wipe active records for the next cycle. Continue?")) return;
    try {
      const resp = await fetch("/api/semester/end", { method: "POST" });
      if (resp.ok) {
        triggerToast("success", "Semester closed. Databases auto-cleared, historical records preserved.");
        fetchState();
      }
    } catch (err) {
      triggerToast("error", "Error ending semester.");
    }
  };

  // Track online join duration increment simulation
  useEffect(() => {
    let interval: any;
    if (isOnlineActive && servState.activeSession) {
      interval = setInterval(() => {
        setOnlineSessionDuration(prev => prev + 1);
      }, 1000); // 1s increments simulate 1 min duration of classroom active presence
    }
    return () => clearInterval(interval);
  }, [isOnlineActive, servState.activeSession]);

  // Calculate live classroom values
  const sessionStartTimeStr = servState.activeSession?.startTime;
  const attendanceWindowMin = servState.activeSession?.attendanceWindowMinutes || 20;
  
  const [countdownMinutes, setCountdownMinutes] = useState("");
  const [sessionElapsedMinutes, setSessionElapsedMinutes] = useState("");

  useEffect(() => {
    if (!sessionStartTimeStr) return;
    const interval = setInterval(() => {
      const startMs = new Date(sessionStartTimeStr).getTime();
      const diffMs = Date.now() - startMs;
      
      // Attendance countdown
      const windowRemainingMs = (attendanceWindowMin * 60 * 1000) - diffMs;
      if (windowRemainingMs > 0) {
        const remainingMin = Math.floor(windowRemainingMs / (60 * 1000));
        const remainingSec = Math.floor((windowRemainingMs % (60 * 1000)) / 1000);
        setCountdownMinutes(`${remainingMin}:${remainingSec < 10 ? "0" : ""}${remainingSec}`);
      } else {
        setCountdownMinutes("CLOSED (Marked Late)");
      }

      // Session Duration Tracker
      const elapsedMin = Math.floor(diffMs / (60 * 1000));
      const elapsedSec = Math.floor((diffMs % (60 * 1000)) / 1000);
      setSessionElapsedMinutes(`${elapsedMin}:${elapsedSec < 10 ? "0" : ""}${elapsedSec}`);
    }, 1000);
    return () => clearInterval(interval);
  }, [sessionStartTimeStr, attendanceWindowMin]);

  // Handle PDF trigger exports
  const downloadSessionReport = () => {
    if (!servState.activeSession) {
      triggerToast("error", "No active session to generate reports for.");
      return;
    }
    const filteredRecords = servState.attendanceRecords.filter(r => r.sessionId === servState.activeSession?.id);
    generateAttendancePDF(
      "Lecture Attendance Record Audit",
      servState.activeSession,
      filteredRecords,
      servState.students,
      servState.flaggedStudents
    );
    triggerToast("success", "Download triggered for Lecture Attendance PDF.");
  };

  const downloadFlaggedReport = () => {
    const fakeSession: Partial<AttendanceSession> = {
      unitCode: "ALL UNITS",
      unitName: "Attendance Watchlist",
      lecturerName: "Dean of Academic Affairs",
      venue: "Main Campus Hub",
      mode: "PHYSICAL",
      attendanceWindowMinutes: 20
    };
    generateAttendancePDF(
      "Flagged Student Academic Follow-Up Report",
      fakeSession,
      [],
      servState.students,
      servState.flaggedStudents
    );
    triggerToast("success", "Download triggered for Flagged Absentees report.");
  };

  // Entry check
  const handleProceedPortal = () => {
    if (!learningMode || !role) {
      triggerToast("error", "Please configure both the Environment style and select your role.");
      return;
    }
    if (role === "representative") {
      if (passwordInput !== "shem123" && passwordInput !== "rep123") {
        triggerToast("error", "Unauthorized Representative access code! Check default keys.");
        return;
      }
    }
    if (role === "lecturer") {
      if (passwordInput !== "lecture123" && passwordInput !== "lecturer123") {
        triggerToast("error", "Unauthorized Lecturer access code! Check default keys.");
        return;
      }
    }
    setIsEntered(true);
    triggerToast("success", `Authorized successfully. Welcome to ${DEVELOPER}'s Smart Hybrid Portal!`);
  };

  const handleLogout = () => {
    setIsEntered(false);
    setRole(null);
    setLearningMode(null);
    setPasswordInput("");
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-purple-500 selection:text-white pb-12 relative overflow-hidden">
      
      {/* Visual background decoration grid & particles */}
      <div className="absolute inset-x-0 top-0 h-[600px] bg-gradient-to-b from-purple-900/10 via-cyan-900/5 to-transparent pointer-events-none" />
      <div className="absolute top-10 left-10 w-96 h-96 bg-purple-600/10 rounded-full filter blur-[100px] animate-pulse-slow pointer-events-none" />
      <div className="absolute bottom-20 right-10 w-[400px] h-[400px] bg-cyan-600/10 rounded-full filter blur-[120px] animate-pulse-slow [animation-delay:2s] pointer-events-none" />

      {/* Floating toast notification banner */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -40, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95, y: -20 }}
            className={`fixed top-4 left-1/2 transform -translate-x-1/2 z-50 px-6 py-3 rounded-2xl flex items-center gap-3 backdrop-blur-xl border shadow-xl ${
              toast.type === "success" 
                ? "bg-emerald-950/90 border-emerald-500/30 text-emerald-300" 
                : "bg-rose-950/90 border-rose-500/30 text-rose-300"
            }`}
          >
            {toast.type === "success" ? <CheckCircle className="h-4.5 w-4.5 text-emerald-400" /> : <AlertTriangle className="h-4.5 w-4.5 text-rose-400" />}
            <span className="text-xs font-semibold leading-relaxed tracking-wide font-mono">{toast.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Primary Top Bar */}
      <header className="w-full max-w-7xl mx-auto px-6 py-4 border-b border-white/5 flex items-center justify-between relative z-10 bg-slate-950/40 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-500 to-purple-600 flex items-center justify-center shadow-lg shadow-purple-900/30 animate-pulse">
            <Layers className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="font-sans font-bold text-white text-[11px] sm:text-sm md:text-base leading-none glow-text uppercase font-sans">{DEVELOPER}'s SMART HYBRID CLASS ENGINE</h1>
            <span className="text-[9px] font-semibold text-cyan-400 tracking-wider font-mono">SMART HYBRID CLASS ENGINE • PORTAL DEVELOPER: {DEVELOPER}</span>
          </div>
        </div>

        {isEntered && (
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex flex-col text-right">
              <span className="text-[11px] text-slate-400 font-mono">PORTAL ROLE:</span>
              <span className="text-xs font-bold text-purple-400 tracking-wide uppercase">{role}</span>
            </div>
            
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 px-3 py-1.5 bg-slate-900 hover:bg-slate-850 rounded-xl text-xs text-slate-300 border border-white/5 font-semibold transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Portal Select
            </button>
          </div>
        )}
      </header>

      {/* Main Content Sections with Framer Motion Layout Changes */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-6 mt-6 relative z-10">
        <AnimatePresence mode="wait">
          {!isEntered ? (
            /* ================= Portal Selection Form ================= */
            <motion.div
              key="selection"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="max-w-xl mx-auto mt-12 bg-slate-900/50 rounded-3xl border border-white/5 p-8 backdrop-blur-2xl shadow-2xl relative"
            >
              <div className="text-center space-y-3 mb-8">
                <span className="px-3 py-1 bg-purple-500/10 border border-purple-500/20 rounded-full text-[10px] font-mono font-bold tracking-widest text-purple-400 uppercase">
                  Hybrid Classroom Suite
                </span>
                <h2 className="font-sans font-extrabold text-2xl text-white tracking-tight">Access Class Node</h2>
                <p className="font-sans text-xs text-slate-400 max-w-sm mx-auto">
                  Configure environment filters and select your academic authorization role below to enter.
                </p>
              </div>

              {/* FIRST QUESTION: ENVIRONMENT MODE */}
              <div className="space-y-3 mb-6">
                <label className="text-xs font-mono font-semibold text-slate-400 block tracking-wider uppercase">
                  1. Classroom Connection Class Style:
                </label>
                <div className="grid grid-cols-2 gap-4">
                  <button
                    onClick={() => setLearningMode("PHYSICAL")}
                    className={`p-4 rounded-xl border flex flex-col items-center justify-center gap-2 text-center transition group relative overflow-hidden ${
                      learningMode === "PHYSICAL"
                        ? "bg-cyan-500/15 border-cyan-400 text-white shadow-lg shadow-cyan-900/20"
                        : "bg-slate-950 border-white/5 text-slate-400 hover:text-slate-350 hover:bg-slate-900"
                    }`}
                  >
                    <Wifi className="h-5 w-5 text-cyan-400" />
                    <span className="font-sans text-xs font-semibold">Physical - Offline Mode</span>
                    <span className="text-[9px] text-slate-500 font-mono">LAN Router WiFi Network</span>
                  </button>

                  <button
                    onClick={() => setLearningMode("ONLINE")}
                    className={`p-4 rounded-xl border flex flex-col items-center justify-center gap-2 text-center transition group relative overflow-hidden ${
                      learningMode === "ONLINE"
                        ? "bg-purple-500/15 border-purple-400 text-white shadow-lg shadow-purple-900/20"
                        : "bg-slate-950 border-white/5 text-slate-400 hover:text-slate-350 hover:bg-slate-900"
                    }`}
                  >
                    <Monitor className="h-5 w-5 text-purple-400" />
                    <span className="font-sans text-xs font-semibold">Online Classroom</span>
                    <span className="text-[9px] text-slate-500 font-mono">Internet Access Portal</span>
                  </button>
                </div>
              </div>

              {/* SECOND QUESTION: ACADEMIC ROLE */}
              <div className="space-y-3 mb-6">
                <label className="text-xs font-mono font-semibold text-slate-400 block tracking-wider uppercase">
                  2. Authorize Academic Role:
                </label>
                <div className="grid grid-cols-3 gap-3">
                  <button
                    onClick={() => { setRole("student"); setPasswordInput(""); }}
                    className={`p-3 rounded-lg border text-center transition ${
                      role === "student"
                        ? "bg-purple-500/20 border-purple-400 text-white font-bold"
                        : "bg-slate-950 border-white/5 text-slate-400 hover:bg-slate-900"
                    }`}
                  >
                    <span className="font-mono text-xs block">Student</span>
                  </button>

                  <button
                    onClick={() => { setRole("representative"); setPasswordInput(""); }}
                    className={`p-3 rounded-lg border text-center transition ${
                      role === "representative"
                        ? "bg-purple-500/20 border-purple-400 text-white font-bold"
                        : "bg-slate-950 border-white/5 text-slate-400 hover:bg-slate-900"
                    }`}
                  >
                    <span className="font-mono text-xs block">Class Rep</span>
                  </button>

                  <button
                    onClick={() => { setRole("lecturer"); setPasswordInput(""); }}
                    className={`p-3 rounded-lg border text-center transition ${
                      role === "lecturer"
                        ? "bg-purple-500/20 border-purple-400 text-white font-bold"
                        : "bg-slate-950 border-white/5 text-slate-400 hover:bg-slate-900"
                    }`}
                  >
                    <span className="font-mono text-xs block">Lecturer</span>
                  </button>
                </div>
              </div>

              {/* SECURITY CR / LECTURER PIN GATE */}
              {role && role !== "student" && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  className="space-y-2 mb-6 bg-slate-950/80 p-4 rounded-xl border border-white/5"
                >
                  <label className="text-[10px] font-mono font-bold text-cyan-400 block tracking-wider uppercase">
                    3. Authorization Key Required:
                  </label>
                  <input
                    type="password"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder={role === "representative" ? "Enter representative key (shem123 or rep123)" : "Enter lecturer staff key (lecture123)"}
                    className="w-full px-3 py-2 bg-slate-900 border border-white/10 rounded-lg text-white font-mono text-xs focus:outline-none focus:border-cyan-400"
                    required
                  />
                  <p className="text-[10px] text-slate-400 font-sans italic">
                    🔐 Access Key for testing: <b className="text-purple-300 font-mono">{role === "representative" ? "shem123" : "lecture123"}</b>. You may modify the profiles once logged in.
                  </p>
                </motion.div>
              )}

              {/* SUBMIT */}
              <button
                onClick={handleProceedPortal}
                className="w-full py-3.5 bg-gradient-to-r from-purple-600 to-cyan-500 hover:opacity-90 active:scale-[0.99] text-white text-xs font-bold rounded-xl tracking-wider uppercase shadow-xl transition"
              >
                PROCEED TO CLASSROOM SUITE
              </button>

              {/* DYNAMIC SYSTEM GUIDE PANEL (HOW TO RUN HYBRID ONLINE/OFFLINE) */}
              <div className="mt-8 pt-6 border-t border-white/5 space-y-4">
                <div className="flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-cyan-400" />
                  <span className="font-sans font-bold text-xs text-white">📚 DYNAMIC HYBRID DEPLOYMENT & OPERATION GUIDE</span>
                </div>
                <div className="text-[11px] leading-relaxed text-slate-400 space-y-4 bg-slate-950/60 p-4 rounded-2xl border border-white/5">
                  <div>
                    <span className="text-xs font-bold text-cyan-400 block mb-1">🔌 RUNNING OFFLINE (PHYSICAL CLASSROOM LAN)</span>
                    <p className="pl-2 border-l border-cyan-500/30">
                      1. <b>Host Server Locally</b>: Run the backend node service (Express on PORT 3000) on a laptop using standard local WiFi sharing or local routers. No Internet connection is required.<br/>
                      2. <b>Classroom Local Connect</b>: Students & Lecturer connect to same Local LAN Wireless router. Disables cellular data costs completely!<br/>
                      3. <b>Dynamic Token Check-in</b>: The server generates anti-cheat tokens (e.g., <b>{currentQrToken}</b>) changing every 3 seconds. Students check-in by scanning or typing the live token from the front screen projector.
                    </p>
                  </div>
                  <div>
                    <span className="text-xs font-bold text-purple-400 block mb-1">☁️ RUNNING ONLINE (VIRTUAL CAMPUS CLOUD)</span>
                    <p className="pl-2 border-l border-purple-500/30">
                      1. <b>Cloud Deployment</b>: Host server in secure cloud container (like Google Cloud Run) mapped to external domain address.<br/>
                      2. <b>Virtual Stream Check-in</b>: Accessing via "Online Mode" bypasses the physical classroom dynamic token validator. Instead, starting lessons automatically creates digital audio/video streams & Zoom meet nodes.<br/>
                      3. <b>Continuous Presence Tracking</b>: Interactive background connection heartbeats track students' cumulative session duration. Exiting before minimum percentage converts status instantly to <b>ABSENT</b>.
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          ) : (
            /* ================= PRIMARY ENTERED SYSTEM PANELS ================= */
            <motion.div
              key="portal-suite"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-8"
            >
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between pb-4 border-b border-white/5 gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[10px] font-mono bg-cyan-500/15 border border-cyan-500/30 px-2 py-0.5 rounded-full text-cyan-400">
                      {learningMode === "PHYSICAL" ? "PHYSICAL CLASS (OFFLINE LAN)" : "ONLINE CAMPUS (INTERNET CLOUD)"}
                    </span>
                    <span className="text-slate-500 font-mono text-xs">•</span>
                    <span className="text-xs text-slate-400 font-mono">Spring Semester 2</span>
                  </div>
                  <h2 className="font-sans font-bold text-2xl text-white">
                    {role === "student" && "Student Attendance Desk"}
                    {role === "representative" && "Class Rep Control Tower"}
                    {role === "lecturer" && "Lecturer Academic Office"}
                  </h2>
                </div>

                <div className="flex items-center gap-2 bg-slate-900 px-4 py-2 rounded-2xl border border-white/5 shadow-inner">
                  <div className={`w-2 h-2 rounded-full animate-pulse ${servState.activeSession ? "bg-emerald-500" : "bg-zinc-500"}`} />
                  <span className="text-xs font-mono font-semibold text-slate-300">
                    {servState.activeSession ? "LECTURE ACTIVE NOW" : "STANDBY (SESSION CLOSED)"}
                  </span>
                </div>
              </div>

              {/* Grid layout containing Portal Dashboards and Left side AI Tools */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
                
                {/* Dashboards Panels (Takes up 2 Columns) */}
                <div className="lg:col-span-2 space-y-8">
                  
                  {/* Active lecture billboard banner */}
                  {servState.activeSession ? (
                    <div className="p-6 bg-gradient-to-r from-purple-950/60 to-slate-950 border border-white/10 rounded-3xl space-y-4 shadow-xl">
                      <div className="flex items-center justify-between border-b border-white/10 pb-4">
                        <div className="space-y-1">
                          <span className="text-[10px] font-mono text-purple-400 uppercase tracking-wider block">Currently Running Unit:</span>
                          <span className="font-sans font-bold text-lg text-white block">{servState.activeSession.unitCode} - {servState.activeSession.unitName}</span>
                          <span className="font-sans text-xs text-slate-400 block">Lecturer: {lecturerProfile.name} | Mode: <b className="text-cyan-400">{servState.activeSession.mode}</b></span>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] text-slate-400 font-mono block">ROOM / VENUE</span>
                          <span className="font-sans text-xs font-bold text-cyan-400 uppercase">{servState.activeSession.venue}</span>
                        </div>
                      </div>

                      {/* Timers display section */}
                      <div className="grid grid-cols-2 gap-4">
                        <div className="bg-slate-950/80 p-3 rounded-xl border border-white/5 flex items-center gap-3">
                          <Clock className="h-5 w-5 text-purple-400" />
                          <div>
                            <span className="text-[9px] text-slate-400 block tracking-wide font-mono uppercase">Window Remaining (20m limit)</span>
                            <span className="font-mono font-bold text-sm text-purple-300">{countdownMinutes || "Checking timer..."}</span>
                          </div>
                        </div>

                        <div className="bg-slate-950/80 p-3 rounded-xl border border-white/5 flex items-center gap-3">
                          <Monitor className="h-5 w-5 text-cyan-400" />
                          <div>
                            <span className="text-[9px] text-slate-400 block tracking-wide font-mono uppercase">Full Session Elapsed</span>
                            <span className="font-mono font-bold text-sm text-cyan-300">{sessionElapsedMinutes || "Calculating..."}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="p-6 bg-slate-900/10 border border-dashed border-white/10 rounded-3xl text-center space-y-2 h-40 flex flex-col items-center justify-center">
                      <AlertTriangle className="h-6 w-6 text-slate-500" />
                      <h4 className="text-sm font-semibold text-slate-300">No Active Lecture Scheduled</h4>
                      <p className="text-xs text-slate-500 max-w-sm">
                        Class sessions are started by lecturers or class reps, which triggers dynamic QR code updates.
                      </p>
                    </div>
                  )}

                  {/* ================================= STUDENT DASHBOARD ================================= */}
                  {role === "student" && (
                    <div className="bg-slate-900/20 border border-white/5 p-6 rounded-2xl space-y-6 shadow-md">
                      <div className="flex items-center justify-between">
                        <h4 className="font-sans font-bold text-white text-base">Roster Check-In</h4>
                        <span className="text-[11px] font-mono font-semibold text-slate-400 bg-slate-800 px-3 py-1 rounded-full border border-white/5">
                          SECURE PORTAL
                        </span>
                      </div>

                      <div className="p-4 bg-slate-950/80 rounded-2xl border border-white/5 space-y-4">
                        <div className="space-y-1">
                          <label className="text-xs font-mono text-slate-400 block italic">1. Choose your registered identity:</label>
                          <select 
                            value={selectedStudentForMarking}
                            onChange={(e) => setSelectedStudentForMarking(e.target.value)}
                            className="w-full px-3 py-2 bg-slate-900 text-white text-xs rounded-lg border border-white/5 focus:outline-none focus:border-purple-500"
                          >
                            <option value="">-- Click to choose admission index --</option>
                            {servState.students.map(s => (
                              <option key={s.admissionNumber} value={s.admissionNumber}>
                                {s.name} ({s.admissionNumber}) - {s.course}
                              </option>
                            ))}
                          </select>
                        </div>

                        {learningMode === "PHYSICAL" && (
                          <div className="space-y-1">
                            <label className="text-xs font-mono text-slate-400 block italic">
                              2. Read Current Classroom Projected Token:
                            </label>
                            <div className="flex gap-2">
                              <input 
                                type="text"
                                value={studentTokenInput}
                                onChange={(e) => setStudentTokenInput(e.target.value)}
                                placeholder="Enter current projected QR key"
                                className="flex-1 px-3 py-2 bg-slate-900 text-white font-mono text-xs rounded-lg border border-white/5"
                              />
                              <button 
                                type="button" 
                                onClick={() => setStudentTokenInput(currentQrToken)}
                                className="px-3 py-1 bg-slate-800 border border-white/5 hover:bg-slate-700 text-[10px] font-semibold text-purple-300 rounded-lg"
                              >
                                Auto-Scan Code
                              </button>
                            </div>
                            <span className="text-[10px] text-slate-500 leading-relaxed font-mono block">
                              *Anti-cheat tokens cycle every 3 seconds on the screen.
                            </span>
                          </div>
                        )}

                        {learningMode === "ONLINE" && isOnlineActive && (
                          <div className="p-4 bg-purple-500/10 border border-purple-500/20 rounded-xl space-y-2">
                            <div className="flex items-center gap-2 font-mono text-[11px] text-purple-300">
                              <Signal className="h-4 w-4 animate-ping text-purple-400" />
                              ONLINE ACTIVE PRESENCE RUNNING
                            </div>
                            <p className="text-[10px] text-slate-400 leading-relaxed">
                              You joined the Zoom. Active duration elapsed: <b>{onlineSessionDuration} minutes</b>. Exiting before completion risks flagging absent ratios.
                            </p>
                            <button
                              onClick={handleExitOnline}
                              className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-bold rounded"
                            >
                              Exit Online Session Room
                            </button>
                          </div>
                        )}

                        <button
                          onClick={handleMarkPresent}
                          disabled={!servState.activeSession}
                          className="w-full py-2.5 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 text-white text-xs font-medium rounded-xl flex items-center justify-center gap-2 transition"
                        >
                          <UserCheck className="h-4 w-4" />
                          MARK MY ATTENDANCE PRESENT
                        </button>
                      </div>

                      {/* Display Class announcements and learning resources */}
                      <div className="space-y-4">
                        <h5 className="text-xs font-bold text-white tracking-widest uppercase block mb-2">Class Bulletin News</h5>
                        {servState.announcements.length === 0 ? (
                          <p className="text-xs text-slate-500 font-mono">No board posts published.</p>
                        ) : (
                          <div className="space-y-3">
                            {servState.announcements.map(ann => (
                              <div key={ann.id} className="p-3.5 bg-slate-950 rounded-xl border border-white/5 space-y-1">
                                <div className="flex justify-between items-center">
                                  <span className="font-sans font-bold text-xs text-white block">{ann.title}</span>
                                  <span className="text-[9px] text-slate-500 font-mono">{new Date(ann.postedAt).toLocaleDateString()}</span>
                                </div>
                                <p className="text-slate-400 text-[11px] leading-relaxed block">{ann.content}</p>
                                <span className="text-[9px] text-slate-500 font-mono">Posted By: {ann.postedBy}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="space-y-4">
                        <h5 className="text-xs font-bold text-white tracking-widest uppercase block mb-2">Academic Files & Assignments</h5>
                        {servState.materials.length === 0 ? (
                          <p className="text-xs text-slate-500 font-mono">No syllabus resources saved yet.</p>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {servState.materials.map(mat => (
                              <div key={mat.id} className="p-3 bg-slate-950 border border-white/5 rounded-xl flex items-center justify-between">
                                <div className="space-y-0.5">
                                  <span className="font-sans text-xs text-white block truncate max-w-[150px]">{mat.title}</span>
                                  <span className="text-[9px] text-purple-400 uppercase font-mono block font-bold">{mat.type}</span>
                                </div>
                                <a 
                                  href={mat.url} 
                                  target="_blank" 
                                  rel="noreferrer"
                                  className="px-2 py-1 bg-slate-900 border border-white/5 hover:text-white text-[9px] font-semibold text-slate-400 rounded"
                                >
                                  View / Download
                                </a>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* ================================= CLASS REPRESENATIVE (SUPER ADMIN) DASHBOARD ================================= */}
                  {role === "representative" && (
                     <div className="bg-slate-900/20 border border-white/5 p-6 rounded-2xl space-y-6 shadow-md">
                       <h4 className="font-bold text-white text-base">Administration controls</h4>
                       
                       <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                         {/* CR Start class block */}
                         <div className="p-4 bg-slate-950 rounded-xl border border-white/5 space-y-3">
                           <span className="text-xs font-bold text-slate-300 block">Class Session Activator</span>
                           <form onSubmit={handleStartSession} className="space-y-2">
                             <div>
                               <label className="text-[10px] text-slate-400 font-mono block">Syllabus Unit Code:</label>
                               <select
                                 value={activeSessionInputs.unitCode}
                                 onChange={e => setActiveSessionInputs({...activeSessionInputs, unitCode: e.target.value})}
                                 className="w-full px-2 py-1.5 bg-slate-900 border border-white/5 text-xs text-white rounded focus:outline-none"
                               >
                                 <option value="">-- Choose Course --</option>
                                 {servState.units.map(u => (
                                   <option key={u.code} value={u.code}>{u.code} - {u.name}</option>
                                 ))}
                               </select>
                             </div>

                             <div>
                               <label className="text-[10px] text-slate-400 font-mono block">Active Lecturer Staff Number:</label>
                               <select
                                 value={activeSessionInputs.lecturerStaffNumber}
                                 onChange={e => setActiveSessionInputs({...activeSessionInputs, lecturerStaffNumber: e.target.value})}
                                 className="w-full px-2 py-1.5 bg-slate-900 border border-white/5 text-xs text-white rounded focus:outline-none"
                               >
                                 <option value="">-- Verify Lecturer checkin --</option>
                                 {servState.lecturers.map(l => (
                                   <option key={l.staffNumber} value={l.staffNumber}>{l.name} ({l.staffNumber})</option>
                                 ))}
                               </select>
                             </div>

                             <div className="grid grid-cols-2 gap-2">
                               <div>
                                 <label className="text-[10px] text-cyan-400 font-mono block">{learningMode === "PHYSICAL" ? "Classroom / Room No:" : "Live stream Meet link:"}</label>
                                 <input
                                   type="text"
                                   placeholder={learningMode === "PHYSICAL" ? "e.g. Lab 3A" : "e.g. Zoom CS-101"}
                                   value={activeSessionInputs.venue}
                                   onChange={e => setActiveSessionInputs({...activeSessionInputs, venue: e.target.value})}
                                   className="w-full px-2 py-1 bg-slate-900 border border-white/5 text-xs text-white rounded"
                                 />
                               </div>
                               <div>
                                 <label className="text-[10px] text-slate-400 font-mono block">Window (min):</label>
                                 <input
                                   type="number"
                                   value={activeSessionInputs.attendanceWindowMinutes}
                                   onChange={e => setActiveSessionInputs({...activeSessionInputs, attendanceWindowMinutes: e.target.value})}
                                   className="w-full px-2 py-1 bg-slate-900 border border-white/5 text-xs text-white rounded"
                                 />
                               </div>
                             </div>

                             <button
                               type="submit"
                               disabled={syncing || !!servState.activeSession}
                               className="w-full py-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-40 text-white text-xs font-bold rounded tracking-wide transition"
                             >
                               START CLASS SESSION
                             </button>
                           </form>

                           {servState.activeSession && (
                             <div className="pt-2 border-t border-white/5 space-y-2">
                               <div className="flex gap-2">
                                 <button
                                   onClick={handleTogglePause}
                                   className="flex-1 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs rounded transition"
                                 >
                                   {servState.activeSession.status === "ACTIVE" ? "Pause Window" : "Resume Window"}
                                 </button>
                                 <button
                                   onClick={handleEndSession}
                                   className="flex-1 py-1.5 bg-rose-950 text-rose-300 text-xs rounded border border-rose-500/20"
                                 >
                                   End Session
                                 </button>
                               </div>
                             </div>
                           )}
                         </div>

                         {/* Register Student form */}
                         <div className="p-4 bg-slate-950 rounded-xl border border-white/5 space-y-3">
                           <span className="text-xs font-bold text-slate-300 block">Register Student</span>
                           <form onSubmit={handleAddStudent} className="space-y-1.5">
                             <input
                               type="text"
                               placeholder="Admission Code (CS/2023/xxxx)"
                               value={newStudentInput.admissionNumber}
                               onChange={e => setNewStudentInput({...newStudentInput, admissionNumber: e.target.value})}
                               className="w-full px-2 py-1 bg-slate-900 border border-white/5 text-xs text-white rounded"
                               required
                             />
                             <input
                               type="text"
                               placeholder="Student Full Name"
                               value={newStudentInput.name}
                               onChange={e => setNewStudentInput({...newStudentInput, name: e.target.value})}
                               className="w-full px-2 py-1 bg-slate-900 border border-white/5 text-xs text-white rounded"
                               required
                             />
                             <input
                               type="text"
                               placeholder="Degree Course Name"
                               value={newStudentInput.course}
                               onChange={e => setNewStudentInput({...newStudentInput, course: e.target.value})}
                               className="w-full px-2 py-1 bg-slate-900 border border-white/5 text-xs text-white rounded"
                               required
                             />
                             <input
                               type="text"
                               placeholder="Phone +254 7xx..."
                               value={newStudentInput.phoneNumber}
                               onChange={e => setNewStudentInput({...newStudentInput, phoneNumber: e.target.value})}
                               className="w-full px-2 py-1 bg-slate-900 border border-white/5 text-xs text-white rounded"
                             />
                             <button
                               type="submit"
                               className="w-full py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold rounded transition"
                             >
                               REGISTER STUDENT
                             </button>
                           </form>
                         </div>
                       </div>

                       {/* Semester Management and Historical Summaries */}
                       <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                         <div className="p-4 bg-slate-950 border border-white/5 rounded-xl space-y-3">
                           <span className="text-xs font-bold text-slate-300 block">System Semester Actions</span>
                           <p className="text-[10px] text-slate-400">
                             Starting/ending semesters archives summaries under permanent files and completely resets operational student states.
                           </p>
                           <div className="flex gap-2">
                             <button
                               onClick={() => {
                                 const year = prompt("Enter Academic Year code:", "2026/2027");
                                 const num = prompt("Enter Semester indexNumber:", "1");
                                 if (year && num) {
                                   fetch("/api/semester/create", {
                                     method: "POST",
                                     headers: { "Content-Type": "application/json" },
                                     body: JSON.stringify({ academicYear: year, semesterNumber: Number(num) })
                                   }).then(() => {
                                     triggerToast("success", "Active Semester initialized.");
                                     fetchState();
                                   });
                                 }
                               }}
                               className="flex-1 py-2 bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold rounded"
                             >
                               Create Semester
                             </button>
                             <button
                               onClick={handleEndSemester}
                               className="flex-1 py-2 bg-rose-950 text-rose-300 border border-rose-500/20 text-xs font-bold rounded"
                             >
                               End Semester
                             </button>
                           </div>
                         </div>

                         {/* Unit Registration */}
                         <div className="p-4 bg-slate-950 border border-white/5 rounded-xl space-y-3">
                           <span className="text-xs font-bold text-slate-300 block">Add Classroom syllabus Unit</span>
                           <form onSubmit={handleAddUnit} className="space-y-1.5">
                             <input
                               type="text"
                               placeholder="Unit Code (e.g. CS101)"
                               value={newUnitInput.code}
                               onChange={e => setNewUnitInput({...newUnitInput, code: e.target.value})}
                               className="w-full px-2 py-1 bg-slate-900 border border-white/5 text-xs text-white rounded"
                             />
                             <input
                               type="text"
                               placeholder="Unit Title"
                               value={newUnitInput.name}
                               onChange={e => setNewUnitInput({...newUnitInput, name: e.target.value})}
                               className="w-full px-2 py-1 bg-slate-900 border border-white/5 text-xs text-white rounded"
                             />
                             <button
                               type="submit"
                               className="w-full py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs rounded transition"
                             >
                               REGISTER UNIT
                             </button>
                           </form>
                         </div>
                       </div>

                       {/* REPRESENTATIVE PROFILE WORKSTATION CARD */}
                      <div className="p-5 bg-gradient-to-br from-slate-950 to-slate-900 border border-slate-800 rounded-2xl space-y-4">
                        <div className="flex items-center gap-2 border-b border-white/5 pb-2">
                          <span className="p-1.5 bg-cyan-400/10 rounded-lg text-cyan-400 animate-pulse">
                            <UserCheck className="h-4.5 w-4.5" />
                          </span>
                          <div>
                            <span className="text-xs font-bold text-slate-200 block">👤 Class Rep Profile Editor</span>
                            <p className="text-[10px] text-slate-550 font-mono">Real-time customizable identification fields</p>
                          </div>
                        </div>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="space-y-3">
                            <div>
                              <label className="text-[9px] text-slate-400 font-mono uppercase tracking-wider block mb-1">Representative Full Name:</label>
                              <input
                                type="text"
                                value={repProfile.name}
                                onChange={e => setRepProfile({...repProfile, name: e.target.value})}
                                className="w-full px-3 py-1.5 bg-slate-900 border border-white/10 rounded-lg text-xs text-white focus:outline-none focus:border-cyan-500"
                              />
                            </div>
                            <div>
                              <label className="text-[9px] text-slate-400 font-mono uppercase tracking-wider block mb-1">Representative ID Index:</label>
                              <input
                                type="text"
                                value={repProfile.id}
                                onChange={e => setRepProfile({...repProfile, id: e.target.value})}
                                className="w-full px-3 py-1.5 bg-slate-900 border border-white/10 rounded-lg text-xs text-white font-mono focus:outline-none focus:border-cyan-500"
                              />
                            </div>
                          </div>

                          <div className="space-y-3">
                            <div>
                              <label className="text-[9px] text-slate-400 font-mono uppercase tracking-wider block mb-1">Degree Course Branch:</label>
                              <input
                                type="text"
                                value={repProfile.course}
                                onChange={e => setRepProfile({...repProfile, course: e.target.value})}
                                className="w-full px-3 py-1.5 bg-slate-905 border border-white/10 rounded-lg text-xs text-white focus:outline-none focus:border-cyan-500"
                              />
                            </div>
                            <div>
                              <label className="text-[9px] text-slate-400 font-mono uppercase tracking-wider block mb-1">Phone Contact (SMS):</label>
                              <input
                                type="text"
                                value={repProfile.phoneNumber}
                                onChange={e => setRepProfile({...repProfile, phoneNumber: e.target.value})}
                                className="w-full px-3 py-1.5 bg-slate-905 border border-white/10 rounded-lg text-xs text-white font-mono focus:outline-none focus:border-cyan-500"
                              />
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Attendance analytics list (Real time checked in list) */}
                       <div className="p-4 bg-slate-950 rounded-xl border border-white/5 space-y-3">
                         <div className="flex items-center justify-between">
                           <span className="text-xs font-bold text-slate-200">Active Live Attendance Roster</span>
                           <button 
                             onClick={downloadSessionReport}
                             className="flex items-center gap-1 text-[10px] bg-slate-800 hover:text-white px-2 py-1 border border-white/5 rounded text-slate-300 transition"
                           >
                             <Download className="h-3 w-3" />
                             PDF Report
                           </button>
                         </div>

                         {servState.activeSession ? (
                           <div className="overflow-x-auto max-h-48 overflow-y-auto scrollbar">
                             <table className="w-full text-left text-xs text-slate-300">
                               <thead className="bg-slate-900 text-slate-400 font-mono text-[10px]">
                                 <tr>
                                   <th className="p-2">Name</th>
                                   <th className="p-2">Admission ID</th>
                                   <th className="p-2">Time Marked</th>
                                   <th className="p-2">Device ID</th>
                                   <th className="p-2">Status</th>
                                 </tr>
                               </thead>
                               <tbody className="divide-y divide-white/5">
                                 {servState.attendanceRecords.filter(r => r.sessionId === servState.activeSession?.id).map(r => (
                                   <tr key={r.studentAdmission} className="hover:bg-slate-900/40">
                                     <td className="p-2 font-semibold text-white">{r.studentName}</td>
                                     <td className="p-2 font-mono">{r.studentAdmission}</td>
                                     <td className="p-2 font-mono">{new Date(r.timestamp).toLocaleTimeString()}</td>
                                     <td className="p-2 font-mono text-slate-500">{r.deviceId || "Sim browser"}</td>
                                     <td className="p-2">
                                       <span className="px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[10px] font-mono rounded-full">
                                         PRESENT
                                       </span>
                                     </td>
                                   </tr>
                                 ))}
                                 {servState.attendanceRecords.filter(r => r.sessionId === servState.activeSession?.id).length === 0 && (
                                   <tr>
                                     <td colSpan={5} className="p-3 text-center text-slate-500 font-mono text-[11px]">
                                       No student checked in yet for this session.
                                     </td>
                                   </tr>
                                 )}
                               </tbody>
                             </table>
                           </div>
                         ) : (
                           <p className="text-xs text-slate-500 font-mono">Initiate class session to view live logs checkins.</p>
                         )}
                       </div>
                     </div>
                  )}

                  {/* ================================= LECTURER DASHBOARD ================================= */}
                  {role === "lecturer" && (
                    <div className="bg-slate-900/20 border border-white/5 p-6 rounded-2xl space-y-6 shadow-md">
                      <div className="flex justify-between items-center flex-wrap gap-2">
                        <h4 className="font-bold text-white text-base">Lecturer Command Office</h4>
                        <button
                          onClick={downloadSessionReport}
                          disabled={!servState.activeSession}
                          className="flex items-center gap-1 px-3 py-1 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white text-xs font-bold rounded tracking-wide transition"
                        >
                          <Download className="h-4 w-4" />
                          Download Attendance PDF Sheet
                        </button>
                      </div>

                      {/* Lecturer Actions Grid */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {/* Publish assignments */}
                        <div className="p-4 bg-slate-950 rounded-xl border border-white/5 space-y-3">
                          <span className="text-xs font-bold text-slate-300 block">Publish Class Resources</span>
                          <form onSubmit={handleUploadMaterial} className="space-y-2">
                            <div>
                              <select
                                value={materialInput.unitCode}
                                onChange={e => setMaterialInput({...materialInput, unitCode: e.target.value})}
                                className="w-full px-2 py-1.5 bg-slate-900 border border-white/5 text-xs text-white rounded"
                              >
                                <option value="">-- Choose Unit --</option>
                                {servState.units.map(u => (
                                  <option key={u.code} value={u.code}>{u.code} - {u.name}</option>
                                ))}
                              </select>
                            </div>
                            <input
                              type="text"
                              placeholder="Resource / Assignment Title"
                              value={materialInput.title}
                              onChange={e => setMaterialInput({...materialInput, title: e.target.value})}
                              className="w-full px-2 py-1 bg-slate-900 border border-white/5 text-xs text-white rounded"
                            />
                            <div className="grid grid-cols-2 gap-2">
                              <select
                                value={materialInput.type}
                                onChange={e => setMaterialInput({...materialInput, type: e.target.value as any})}
                                className="w-full px-2 py-1.5 bg-slate-900 border border-white/5 text-xs text-white rounded"
                              >
                                <option value="note">Notes PDF</option>
                                <option value="assignment">Assignment</option>
                                <option value="video">Lect Video Link</option>
                              </select>
                              <input
                                type="date"
                                value={materialInput.dueDate}
                                onChange={e => setMaterialInput({...materialInput, dueDate: e.target.value})}
                                className="w-full px-2 py-1 bg-slate-900 border border-white/5 text-xs text-white rounded"
                              />
                            </div>
                            <button
                              type="submit"
                              className="w-full py-1.5 bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold rounded"
                            >
                              Publish Materials
                            </button>
                          </form>
                        </div>

                        {/* Bulletin post */}
                        <div className="p-4 bg-slate-950 rounded-xl border border-white/5 space-y-3">
                          <span className="text-xs font-bold text-slate-300 block">Post Board Notice</span>
                          <form onSubmit={handlePostAnnouncement} className="space-y-2">
                            <input
                              type="text"
                              placeholder="Notice Title"
                              value={announcementInput.title}
                              onChange={e => setAnnouncementInput({...announcementInput, title: e.target.value})}
                              className="w-full px-2 py-1 bg-slate-900 border border-white/5 text-xs text-white rounded"
                            />
                            <textarea
                              placeholder="Type brief announcement description..."
                              value={announcementInput.content}
                              onChange={e => setAnnouncementInput({...announcementInput, content: e.target.value})}
                              rows={2}
                              className="w-full px-2 py-1 bg-slate-900 border border-white/5 text-xs text-white rounded focus:outline-none"
                            />
                            <button
                              type="submit"
                              className="w-full py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold rounded"
                            >
                              Post Notice on Portal
                            </button>
                          </form>
                        </div>

                        {/* LECTURER PROFILE DETAILS (col-span-1 sm:col-span-2) */}
                        <div className="p-4 bg-slate-950 rounded-xl border border-white/5 space-y-3 col-span-1 sm:col-span-2">
                          <span className="text-xs font-bold text-slate-300 block">👤 Academic Staff Profile Details ({lecturerProfile.name})</span>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="space-y-2">
                              <div>
                                <label className="text-[10px] text-slate-400 font-mono block">Lecturer Full Name:</label>
                                <input
                                  type="text"
                                  value={lecturerProfile.name}
                                  onChange={e => setLecturerProfile({...lecturerProfile, name: e.target.value})}
                                  className="w-full px-2 py-1 bg-slate-900 border border-white/5 text-xs text-white rounded font-sans focus:outline-none focus:border-cyan-500"
                                />
                              </div>
                              <div>
                                <label className="text-[10px] text-slate-400 font-mono block">Staff Number ID:</label>
                                <input
                                  type="text"
                                  value={lecturerProfile.staffNumber}
                                  onChange={e => setLecturerProfile({...lecturerProfile, staffNumber: e.target.value})}
                                  className="w-full px-2 py-1 bg-slate-900 border border-white/5 text-xs text-white font-mono rounded focus:outline-none focus:border-cyan-500"
                                />
                              </div>
                            </div>

                            <div className="space-y-2">
                              <div>
                                <label className="text-[10px] text-slate-400 font-mono block">Academic Department:</label>
                                <input
                                  type="text"
                                  value={lecturerProfile.department}
                                  onChange={e => setLecturerProfile({...lecturerProfile, department: e.target.value})}
                                  className="w-full px-2 py-1 bg-slate-900 border border-white/5 text-xs text-white rounded focus:outline-none focus:border-cyan-500"
                                />
                              </div>
                              <div>
                                <label className="text-[10px] text-slate-400 font-mono block">Units Assigned:</label>
                                <input
                                  type="text"
                                  value={lecturerProfile.unitsAssigned}
                                  onChange={e => setLecturerProfile({...lecturerProfile, unitsAssigned: e.target.value})}
                                  className="w-full px-2 py-1 bg-slate-900 border border-white/5 text-xs text-white rounded focus:outline-none focus:border-cyan-500"
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Punctuality Audit Summary */}
                      <div className="p-4 bg-slate-950 border border-white/5 rounded-xl space-y-3">
                        <h5 className="text-xs font-mono font-bold text-white uppercase tracking-wider">Attendance Punctuality Heatmap</h5>
                        <p className="text-[11px] text-slate-400">
                          Live visual graph representing checked-in student stats against the 20-minute secure validation limit.
                        </p>
                        
                        {/* Custom SVG Attendance Heatmap Graph */}
                        <div className="w-full h-24 bg-slate-900 rounded-lg p-2 border border-white/5 flex items-end justify-between pr-4 gap-2">
                          <div className="h-full flex flex-col justify-between text-[8px] font-mono text-slate-500">
                            <span>100%</span>
                            <span>50%</span>
                            <span>0%</span>
                          </div>
                          {[
                            { name: "Lec 1", rate: 95 },
                            { name: "Lec 2", rate: 82 },
                            { name: "Lec 3", rate: 92 },
                            { name: "Lec 4", rate: 76 },
                            { name: "Lec 5", rate: 88 },
                            { name: "Lec 6", rate: 91 },
                            { name: "Lec 7", rate: 100 }
                          ].map((bar, idx) => (
                            <div key={idx} className="flex-1 flex flex-col items-center h-full justify-end group relative">
                              <div className="w-full rounded-t bg-gradient-to-t from-purple-500 to-cyan-400 transition-all hover:brightness-110" style={{ height: `${bar.rate}%` }} />
                              <span className="text-[8px] font-mono text-slate-400 mt-1">{bar.name}</span>
                              <div className="absolute bottom-full mb-1 left-12 transform -translate-x-1/2 hidden group-hover:block bg-slate-950 text-white text-[8px] font-mono p-1 rounded border border-white/10 whitespace-nowrap z-20">
                                {bar.rate}% Present
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Absentees flagged critical track */}
                      <div className="p-4 bg-slate-950 border border-white/5 rounded-xl space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 text-rose-400">
                            <ShieldAlert className="h-4.5 w-4.5" />
                            <span className="text-xs font-bold">Flagged Student Absentees Watchlist</span>
                          </div>
                          <button 
                            onClick={downloadFlaggedReport}
                            className="text-[10px] bg-rose-950 text-rose-300 font-bold border border-rose-500/20 hover:bg-rose-900 px-2 py-1 rounded"
                          >
                            Download Audit Sheet
                          </button>
                        </div>

                        <div className="space-y-2 max-h-40 overflow-y-auto scrollbar">
                          {servState.flaggedStudents.map(f => (
                            <div key={f.admissionNumber} className="p-3 bg-red-950/20 border border-red-500/15 rounded-xl flex items-center justify-between flex-wrap gap-2">
                              <div>
                                <span className="font-sans font-bold text-xs text-white block">{f.name}</span>
                                <span className="text-[10px] text-slate-400 font-mono italic block">{f.admissionNumber}</span>
                              </div>
                              <div className="text-right">
                                <span className="text-[10px] font-mono font-bold text-rose-400 block">Missed: {f.missedCount} lectures</span>
                                <span className="text-[8px] text-slate-500 font-mono block">Registered warning lock</span>
                              </div>
                            </div>
                          ))}
                          {servState.flaggedStudents.length === 0 && (
                            <p className="text-xs text-slate-500 font-mono text-center py-4">No absentees flagged yet. Perfect attendance recorded.</p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Operational Timeline audit trail log */}
                  <div className="p-6 bg-slate-900/10 border border-white/5 rounded-3xl space-y-4">
                    <h4 className="text-xs font-mono font-bold text-white uppercase tracking-wider block">Operational Timeline Audit Trail</h4>
                    <div className="space-y-3 max-h-56 overflow-y-auto pr-2 scrollbar">
                      {servState.timeline.map((event) => (
                        <div key={event.id} className="flex gap-3 text-xs">
                          <div className="pt-0.5">
                            <div className={`w-2.5 h-2.5 rounded-full mt-1 ${
                              event.type === 'session_start' ? 'bg-purple-500' :
                              event.type === 'check_in' ? 'bg-cyan-400' :
                              event.type === 'flagged' ? 'bg-rose-500' : 'bg-slate-600'
                            }`} />
                          </div>
                          <div>
                            <span className="font-bold text-slate-200 block">{event.title}</span>
                            <p className="text-slate-450 leading-relaxed block text-[11px]">{event.description}</p>
                            <span className="text-[9px] text-slate-550 font-mono">{new Date(event.timestamp).toLocaleString()}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                </div>

                {/* Right Column containing Projectors & Chat Systems */}
                <div className="space-y-8">
                  
                  {/* PROJECTOR SCREEN PANEL FOR CLASS REPRESENTATIVE/LECTURER */}
                  {(role === "representative" || role === "lecturer") && learningMode === "PHYSICAL" && (
                    <div className="p-6 bg-slate-900/40 rounded-3xl border border-white/5 space-y-4 shadow-xl">
                      <div className="flex items-center gap-2 border-b border-white/5 pb-2">
                        <QrCode className="h-4.5 w-4.5 text-cyan-400" />
                        <h4 className="font-bold text-white text-sm">Projector QR Code Display</h4>
                      </div>
                      <p className="text-slate-400 text-xs leading-relaxed">
                        Project this dynamic key onto the class screen. Student browser signatures scan/read this token in real-time.
                      </p>

                      <div className="bg-white p-4 rounded-2xl flex flex-col items-center justify-center space-y-3 max-w-[200px] mx-auto glow-border">
                        {/* Elegant custom dynamic mock matrix QR layout */}
                        <div className="w-32 h-32 bg-slate-950 rounded p-2 grid grid-cols-4 gap-2 relative">
                          <div className="bg-cyan-500 rounded" />
                          <div className="bg-purple-600 rounded" />
                          <div className="bg-slate-800 rounded" />
                          <div className="bg-cyan-300 rounded" />

                          <div className="bg-slate-800 rounded" />
                          <div className="bg-cyan-400 rounded animate-pulse" />
                          <div className="bg-cyan-500 rounded" />
                          <div className="bg-purple-500 rounded" />

                          <div className="bg-purple-400 rounded" />
                          <div className="bg-slate-700 rounded" />
                          <div className="bg-purple-600 rounded animate-pulse" />
                          <div className="bg-cyan-500 rounded" />

                          <div className="bg-cyan-500 rounded" />
                          <div className="bg-purple-600 rounded" />
                          <div className="bg-slate-800 rounded" />
                          <div className="bg-cyan-400 rounded" />
                        </div>
                        <div className="w-full text-center">
                          <span className="text-[9px] font-mono text-slate-500 uppercase tracking-widest block leading-none">DYNAMIC SIGNATURE KEY:</span>
                          <span className="font-mono text-xs font-bold text-slate-900 block mt-1 tracking-wider leading-none bg-slate-100 p-1.5 rounded">{currentQrToken || "GENERATING..."}</span>
                        </div>
                      </div>

                      <div className="p-3 bg-cyan-950/30 border border-cyan-500/15 rounded-xl flex items-center gap-2">
                        <Signal className="h-4 w-4 animate-ping text-cyan-400" />
                        <span className="text-[10px] text-cyan-300 font-mono">Dynamic signatures auto-rolling...</span>
                      </div>
                    </div>
                  )}

                  {/* AIAssistant Component Block */}
                  <AIAssistant unitCode={servState.activeSession?.unitCode} />

                  {/* Registered System Overview widget stats */}
                  <div className="p-6 bg-slate-900/20 rounded-3xl border border-white/5 space-y-4">
                    <h4 className="text-xs font-mono font-bold text-white uppercase tracking-wider block">Academic Roster directory</h4>
                    <div className="space-y-2">
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-slate-400">Total Registered Roster:</span>
                        <span className="font-bold text-white font-mono">{servState.students.length} students</span>
                      </div>
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-slate-400">Lecturer Headcount:</span>
                        <span className="font-bold text-white font-mono">{servState.lecturers.length} professors</span>
                      </div>
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-slate-400">Units Tracked:</span>
                        <span className="font-bold text-white font-mono">{servState.units.length} unit codes</span>
                      </div>
                    </div>
                  </div>

                </div>

              </div>

            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Humble educational footer block */}
      <footer className="mt-16 text-center text-slate-500 text-[10px] font-mono tracking-wider max-w-7xl mx-auto px-6 border-t border-white/5 pt-6 w-full relative z-10 flex flex-col sm:flex-row justify-between items-center gap-2">
        <span>© {new Date().getFullYear()} {DEVELOPER}</span>
        <span className="text-cyan-400">SMART CLASS PORTAL DESIGNED, COMPILED & INTEGRATED BY DEVELOPER: SHEM</span>
        <span>PORT: 3000 • HYBRID ROUTING STATUS: OPERATIONAL</span>
      </footer>
    </div>
  );
}
