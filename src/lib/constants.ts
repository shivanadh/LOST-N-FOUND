import type { InvestigationStatus, ItemCategory, MatchingWeights } from "@/types";

export const ITEM_CATEGORIES: { value: ItemCategory; label: string }[] = [
  { value: "college_id", label: "College ID Card" },
  { value: "smartphone", label: "Smartphone" },
  { value: "laptop", label: "Laptop" },
  { value: "wallet", label: "Wallet" },
  { value: "earbuds_headphones", label: "Earbuds & Headphones" },
  { value: "watch", label: "Watch" },
  { value: "books_notebooks", label: "Books & Notebooks" },
  { value: "bag", label: "Bag / Backpack" },
  { value: "keys", label: "Keys" },
  { value: "accessories", label: "Accessories" },
  { value: "other", label: "Other Personal Belongings" },
];

export interface CampusZoneInfo {
  id: string;
  name: string;
  shortName: string;
  x: number; // percentage 0-100 on campus map
  y: number; // percentage 0-100 on campus map
  adjacentZones: string[];
}

export const CAMPUS_ZONES: CampusZoneInfo[] = [
  {
    id: "central_library",
    name: "Central Library & Study Commons",
    shortName: "Library",
    x: 48,
    y: 34,
    adjacentZones: ["engineering_block", "student_union", "quad_plaza"],
  },
  {
    id: "engineering_block",
    name: "Engineering & CS Block",
    shortName: "Eng. Block",
    x: 24,
    y: 28,
    adjacentZones: ["central_library", "innovation_lab", "quad_plaza"],
  },
  {
    id: "student_union",
    name: "Student Union & Cafeteria",
    shortName: "Cafeteria",
    x: 72,
    y: 42,
    adjacentZones: ["central_library", "quad_plaza", "sports_complex"],
  },
  {
    id: "quad_plaza",
    name: "Main Quad & Lecture Halls",
    shortName: "Main Quad",
    x: 46,
    y: 56,
    adjacentZones: ["central_library", "engineering_block", "student_union", "hostel_north"],
  },
  {
    id: "innovation_lab",
    name: "Robotics & Innovation Lab",
    shortName: "Tech Lab",
    x: 18,
    y: 58,
    adjacentZones: ["engineering_block", "quad_plaza"],
  },
  {
    id: "sports_complex",
    name: "Sports Complex & Gym",
    shortName: "Sports",
    x: 80,
    y: 68,
    adjacentZones: ["student_union", "hostel_north"],
  },
  {
    id: "hostel_north",
    name: "North Residence Halls",
    shortName: "Hostels",
    x: 52,
    y: 80,
    adjacentZones: ["quad_plaza", "sports_complex", "main_gate"],
  },
  {
    id: "main_gate",
    name: "Main Campus Gate & Bus Bay",
    shortName: "Main Gate",
    x: 22,
    y: 82,
    adjacentZones: ["hostel_north", "innovation_lab"],
  },
];

export const DEFAULT_MATCHING_WEIGHTS: MatchingWeights = {
  visual: 0.35,
  description: 0.3,
  location: 0.15,
  time: 0.15,
  category: 0.05,
};

export const INVESTIGATION_STATE_ORDER: InvestigationStatus[] = [
  "SUBMITTED",
  "ANALYSING",
  "CANDIDATES_FOUND",
  "MATCH_PENDING",
  "VERIFICATION_PENDING",
  "VERIFIED",
  "ADMIN_REVIEW",
  "RECOVERY_SCHEDULED",
  "RECOVERED",
];

export const ALLOWED_STATUS_TRANSITIONS: Record<InvestigationStatus, InvestigationStatus[]> = {
  SUBMITTED: ["ANALYSING", "CLOSED"],
  ANALYSING: ["CANDIDATES_FOUND", "MATCH_PENDING", "CLOSED"],
  CANDIDATES_FOUND: ["MATCH_PENDING", "VERIFICATION_PENDING", "CLOSED"],
  MATCH_PENDING: ["VERIFICATION_PENDING", "REJECTED", "CLOSED"],
  VERIFICATION_PENDING: ["VERIFIED", "ADMIN_REVIEW", "REJECTED"],
  VERIFIED: ["ADMIN_REVIEW", "RECOVERY_SCHEDULED", "RECOVERED"],
  ADMIN_REVIEW: ["RECOVERY_SCHEDULED", "VERIFIED", "RECOVERED", "REJECTED"],
  RECOVERY_SCHEDULED: ["RECOVERED", "REJECTED"],
  RECOVERED: ["CLOSED"],
  REJECTED: ["CLOSED", "ADMIN_REVIEW"],
  CLOSED: [],
};

export const DEMO_ACCOUNTS = {
  student: {
    id: "user-student-1",
    email: "aarav.sharma@university.edu",
    password: "DemoStudent!2026",
    name: "Aarav Sharma",
    role: "student" as const,
    department: "Computer Science",
    studentId: "CS2026-0412",
  },
  finder: {
    id: "user-student-2",
    email: "maya.patel@university.edu",
    password: "DemoFinder!2026",
    name: "Maya Patel",
    role: "student" as const,
    department: "Electrical Engineering",
    studentId: "EE2026-0198",
  },
  admin: {
    id: "user-admin-1",
    email: "security.admin@university.edu",
    password: "DemoAdmin!2026",
    name: "Officer Vikram Rao",
    role: "admin" as const,
    department: "Campus Security & Lost Property",
  },
};
