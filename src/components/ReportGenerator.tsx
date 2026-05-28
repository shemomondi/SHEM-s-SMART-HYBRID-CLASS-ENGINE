import { jsPDF } from "jspdf";
import { AttendanceRecord, Student, AttendanceSession, FlaggedStudent } from "../types";

// Easily editable configurations
export const ACADEMIC_INSTITUTION = "PC KINYANJUI TECHNICAL TRAINING INSTITUTE";
export const REPORT_AUTHOR = "SHEM";

export const generateAttendancePDF = (
  title: string,
  sessionInfo: Partial<AttendanceSession> & { academicYear?: string; semester?: string },
  records: AttendanceRecord[],
  studentList: Student[],
  flaggedList?: FlaggedStudent[]
) => {
  const doc = new jsPDF("p", "mm", "a4");
  
  // Set fonts and colors
  doc.setFont("Helvetica", "bold");
  doc.setFillColor(15, 23, 42); // slate-900 header
  doc.rect(0, 0, 210, 42, "F");

  // University Header Banner
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.text(ACADEMIC_INSTITUTION.toUpperCase(), 15, 16);
  doc.setFont("Helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text("SMART HYBRID CLASS ATTENDANCE & LEARNING PORTAL", 15, 24);
  doc.text(`Lead System Developer: ${REPORT_AUTHOR}`, 15, 29);
  doc.text("Offline LAN Access Router Mode / Online Cloud Synced Systems", 15, 34);

  // Logo Stamp watermark placeholder (SVG simulated)
  doc.setDrawColor(20, 184, 166); // teal
  doc.setLineWidth(1);
  doc.rect(172, 8, 26, 26);
  doc.setFontSize(8);
  doc.setFont("Helvetica", "bold");
  doc.text("OFFICIAL", 175, 17);
  doc.text("VERIFIED", 175, 22);
  doc.text("SHEM", 175, 27);
  doc.setFont("Helvetica", "normal");

  // Main Title
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(12);
  doc.setFont("Helvetica", "bold");
  doc.text(title.toUpperCase(), 15, 52);
  
  // Document Context Meta Table
  doc.setDrawColor(226, 232, 240); // slate-200
  doc.line(15, 56, 195, 56);
  
  doc.setFontSize(9);
  doc.setFont("Helvetica", "normal");
  doc.setTextColor(71, 85, 105); // slate-600
  
  doc.text(`Academic Session: ${sessionInfo.academicYear || "2025/2026 Sem 2"}`, 15, 62);
  doc.text(`Lecturer Name: ${sessionInfo.lecturerName || "Dr. Albert Einstein"}`, 15, 67);
  doc.text(`Unit Code/Name: ${sessionInfo.unitCode || "CS101"} - ${sessionInfo.unitName || "Intro to AI"}`, 15, 72);

  doc.text(`Generated On: ${new Date().toLocaleString()}`, 115, 62);
  doc.text(`Venue / Mode: ${sessionInfo.venue || "Lab 3A"} (Mode: ${sessionInfo.mode || "PHYSICAL"})`, 115, 67);
  doc.text(`Attendance Window: ${sessionInfo.attendanceWindowMinutes || 20} min (Auto Absenteeism)`, 115, 72);

  doc.line(15, 76, 195, 76);

  // List of Attendees Table Headers
  doc.setFillColor(241, 245, 249); // slate-100 table header
  doc.rect(15, 82, 180, 8, "F");
  doc.setFont("Helvetica", "bold");
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9);
  doc.text("ADM NO", 18, 87);
  doc.text("STUDENT FULL NAME", 50, 87);
  doc.text("TIMESTAMP", 115, 87);
  doc.text("STATUS", 165, 87);
  doc.text("PLATFORM", 180, 87);

  doc.setFont("Helvetica", "normal");
  let y = 96;

  // Add individual records
  if (records.length === 0) {
    doc.setTextColor(100, 116, 139);
    doc.text("No student attendance registered in this active lecture.", 20, y);
  } else {
    records.forEach((rec, idx) => {
      if (y > 260) {
        doc.addPage();
        y = 30;
      }
      
      // Zebra stripping
      if (idx % 2 === 0) {
        doc.setFillColor(248, 250, 252);
        doc.rect(15, y - 5, 180, 7, "F");
      }

      doc.setTextColor(15, 23, 42);
      doc.text(rec.studentAdmission, 18, y);
      
      // Resolve student name
      const stdName = rec.studentName || studentList.find(s => s.admissionNumber === rec.studentAdmission)?.name || "Unknown Student";
      doc.text(stdName.length > 25 ? stdName.substring(0, 25) + "..." : stdName, 50, y);
      
      const timeStr = rec.timestamp !== "ABSENT" ? new Date(rec.timestamp).toLocaleTimeString() : "-";
      doc.text(rec.status === "PRESENT" ? timeStr : "N/A", 115, y);
      
      if (rec.status === "PRESENT") {
        doc.setTextColor(16, 185, 129); // green
        doc.text("PRESENT", 165, y);
      } else {
        doc.setTextColor(239, 68, 68); // red
        doc.text("ABSENT", 165, y);
      }
      
      doc.setTextColor(71, 85, 105);
      doc.text(rec.mode || "PHYSICAL", 180, y);

      y += 8;
    });
  }

  // Section for Flagged Students if requested
  if (flaggedList && flaggedList.length > 0) {
    y += 10;
    if (y > 240) {
      doc.addPage();
      y = 30;
    }

    doc.setFillColor(254, 242, 242); // high danger light red
    doc.rect(15, y, 180, 8, "F");
    doc.setFont("Helvetica", "bold");
    doc.setTextColor(185, 28, 28); // red-700
    doc.text("CRITICAL WATCHLIST AUDIT (FLAGGED ABSENTEES > 3 LESSONS)", 18, y + 5);

    doc.setFont("Helvetica", "normal");
    doc.setFontSize(8.5);
    y += 14;

    flaggedList.forEach((flag, idx) => {
      if (y > 260) {
        doc.addPage();
        y = 30;
      }
      doc.setTextColor(15, 23, 42);
      doc.text(`${flag.admissionNumber} - ${flag.name}`, 18, y);
      doc.setTextColor(185, 28, 28);
      doc.text(`Missed Consecutive Classes: ${flag.missedCount}`, 115, y);
      doc.setTextColor(100, 116, 139);
      doc.text(`Status: WARNING - FOLLOW-UP REQUIRED`, 155, y);
      y += 7;
    });
  }

  // Footer / Verification Stamp
  y = 265;
  doc.setDrawColor(203, 213, 225);
  doc.line(15, y - 5, 195, y - 5);
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(`Academic Authenticator: Cryptographic Dynamic QR Network. Lead Developer: ${REPORT_AUTHOR}.`, 15, y);
  
  // Signature Lines
  doc.setTextColor(15, 23, 42);
  doc.setFont("Helvetica", "normal");
  doc.text("Lecturer Signature: ______________________", 15, y - 12);
  doc.text("Super Admin Seal: ______________________", 115, y - 12);

  // Download Output
  doc.save(`${title.toLowerCase().replace(/\s+/g, "_")}_report.pdf`);
};
