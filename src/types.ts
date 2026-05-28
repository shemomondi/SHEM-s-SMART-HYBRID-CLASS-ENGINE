export interface Student {
  admissionNumber: string;
  name: string;
  department: string;
  course: string;
  yearOfStudy: string;
  phoneNumber: string;
  profilePic?: string;
}

export interface Lecturer {
  staffNumber: string;
  name: string;
  department: string;
  unitsAssigned: string[]; // Unit codes
}

export interface Unit {
  code: string;
  name: string;
}

export interface Semester {
  id: string;
  academicYear: string;
  semesterNumber: number; // e.g., 1, 2
  isActive: boolean;
  startDate: string;
  endDate?: string;
}

export interface AttendanceRecord {
  studentAdmission: string;
  studentName: string;
  sessionId: string;
  timestamp: string; // ISO string
  status: 'PRESENT' | 'ABSENT' | 'FLAGGED';
  mode: 'PHYSICAL' | 'ONLINE';
  deviceId?: string;
  durationMinutes?: number; // for online duration tracking
}

export interface AttendanceSession {
  id: string;
  unitCode: string;
  unitName: string;
  lecturerName: string;
  venue: string;
  mode: 'PHYSICAL' | 'ONLINE';
  startTime: string; // ISO string
  durationMinutes: number; // e.g., 120 (2 hours)
  attendanceWindowMinutes: number; // e.g., 20
  status: 'ACTIVE' | 'PAUSED' | 'COMPLETED';
}

export interface CourseMaterial {
  id: string;
  unitCode: string;
  title: string;
  type: 'note' | 'video' | 'pdf' | 'assignment';
  url: string;
  uploadedAt: string;
  dueDate?: string; // for assignments
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  unitCode?: string; // global or space-specific
  postedBy: string;
  postedAt: string;
}

export interface FlaggedStudent {
  admissionNumber: string;
  name: string;
  unitCode: string;
  missedCount: number;
  lastMissedDates: string[];
  status: 'WARNING' | 'FOLLOWING_UP' | 'RESOLVED';
  flaggedDate: string;
}

export interface TimelineEvent {
  id: string;
  type: 'check_in' | 'absent' | 'session_start' | 'session_end' | 'flagged';
  title: string;
  description: string;
  timestamp: string;
}

export interface LiveStateResponse {
  activeSession: AttendanceSession | null;
  students: Student[];
  lecturers: Lecturer[];
  units: Unit[];
  activeSemester: Semester | null;
  sessions: AttendanceSession[];
  attendanceRecords: AttendanceRecord[];
  materials: CourseMaterial[];
  announcements: Announcement[];
  flaggedStudents: FlaggedStudent[];
  timeline: TimelineEvent[];
}
