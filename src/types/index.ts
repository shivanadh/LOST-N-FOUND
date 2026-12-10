export type UserRole = "student" | "admin";

export type ItemCategory =
  | "college_id"
  | "smartphone"
  | "laptop"
  | "wallet"
  | "earbuds_headphones"
  | "watch"
  | "books_notebooks"
  | "bag"
  | "keys"
  | "accessories"
  | "other";

export type InvestigationStatus =
  | "SUBMITTED"
  | "ANALYSING"
  | "CANDIDATES_FOUND"
  | "MATCH_PENDING"
  | "VERIFICATION_PENDING"
  | "VERIFIED"
  | "ADMIN_REVIEW"
  | "RECOVERY_SCHEDULED"
  | "RECOVERED"
  | "REJECTED"
  | "CLOSED";

export type AgentExecutionMode = "gemini" | "deterministic_fallback";

export type CandidateBand = "HIGH_PRIORITY" | "POTENTIAL" | "LOW_PRIORITY";

export type AgentId =
  | "image_intelligence"
  | "description_analysis"
  | "location_time"
  | "match_detection"
  | "ownership_verification"
  | "notification_agent"
  | "recovery_coordinator";

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  department?: string;
  studentId?: string;
  avatarUrl?: string;
  createdAt: string;
  updatedAt: string;
  suspended?: boolean;
}

export interface ImageIntelligenceOutput {
  mode: AgentExecutionMode;
  probableCategory: ItemCategory;
  colors: string[];
  brands: string[];
  shape: string;
  material: string;
  patterns: string[];
  distinctiveFeatures: string[];
  qualityIssues: string[];
  summary: string;
  confidence: number;
  retries?: number;
  error?: string;
}

export interface DescriptionAnalysisOutput {
  mode: AgentExecutionMode;
  keywords: string[];
  attributes: {
    brand?: string;
    color?: string;
    model?: string;
    condition?: string;
    identifiers: string[];
  };
  normalizedTokens: string[];
  conflicts: string[];
  semanticSummary: string;
  retries?: number;
  error?: string;
}

export type AgentStructuredOutput = ImageIntelligenceOutput | DescriptionAnalysisOutput;

export interface LocationTimeOutput {
  mode: AgentExecutionMode;
  locationScore: number; // 0-100
  timeScore: number; // 0-100
  combinedRelevance: number; // 0-100
  campusZoneMatch: boolean;
  timeDeltaHours: number;
  explanation: string;
}

export interface MatchingWeights {
  visual: number; // default 0.35
  description: number; // default 0.30
  location: number; // default 0.15
  time: number; // default 0.15
  category: number; // default 0.05
}

export interface MatchScoreBreakdown {
  visualSimilarity: number;
  descriptionSimilarity: number;
  locationRelevance: number;
  timeRelevance: number;
  categoryCompatibility: number;
  overallScore: number;
  band: CandidateBand;
  weightsUsed: MatchingWeights;
}

export interface LostReport {
  id: string;
  userId: string;
  userName: string;
  itemName: string;
  category: ItemCategory;
  description: string;
  dateLost: string;
  timeLost: string;
  location: string;
  campusZone: string;
  imageUrls: string[];
  distinguishingFeatures: string[];
  rewardInfo?: string;
  status: InvestigationStatus;
  imageAnalysis?: ImageIntelligenceOutput;
  descriptionAnalysis?: DescriptionAnalysisOutput;
  createdAt: string;
  updatedAt: string;
}

export interface PrivateVerificationDetail {
  questionHint: string;
  expectedAnswer: string;
}

export interface FoundReport {
  id: string;
  userId: string;
  userName: string;
  itemName: string;
  category: ItemCategory;
  description: string;
  dateFound: string;
  timeFound: string;
  location: string;
  campusZone: string;
  imageUrls: string[];
  visibleCharacteristics: string[];
  additionalObservations?: string;
  /** Strictly server-side / admin / finder only. Never returned to claimants. */
  privateVerificationDetails: PrivateVerificationDetail[];
  status: InvestigationStatus;
  imageAnalysis?: ImageIntelligenceOutput;
  descriptionAnalysis?: DescriptionAnalysisOutput;
  createdAt: string;
  updatedAt: string;
}

export type PublicFoundReport = Omit<FoundReport, "privateVerificationDetails"> & {
  hasPrivateVerification: boolean;
};

export interface MatchRecord {
  id: string;
  investigationId: string;
  lostReportId: string;
  foundReportId: string;
  lostUserId: string;
  foundUserId: string;
  breakdown: MatchScoreBreakdown;
  explanation: string;
  matchingAttributes: string[];
  status: "CANDIDATE" | "VERIFICATION_REQUESTED" | "VERIFIED" | "REJECTED" | "DISPUTED";
  mode: AgentExecutionMode;
  createdAt: string;
  updatedAt: string;
}

export interface AgentTimelineEvent {
  id: string;
  agentId: AgentId;
  agentName: string;
  mode: AgentExecutionMode;
  status: "COMPLETED" | "RUNNING" | "FAILED" | "SKIPPED";
  summary: string;
  durationMs: number;
  retries?: number;
  error?: string;
  timestamp: string;
  structuredOutput?: AgentStructuredOutput;
}

export interface Investigation {
  id: string;
  primaryReportId: string;
  primaryReportType: "lost" | "found";
  participantIds: string[];
  status: InvestigationStatus;
  matchIds: string[];
  timeline: AgentTimelineEvent[];
  fraudFlags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface VerificationQuestion {
  id: string;
  prompt: string;
  category: "feature" | "contents" | "context" | "identifier";
}

export interface VerificationAnswer {
  questionId: string;
  answer: string;
}

export interface VerificationSession {
  id: string;
  matchId: string;
  investigationId: string;
  lostReportId: string;
  foundReportId: string;
  claimantUserId: string;
  questions: VerificationQuestion[];
  answers: VerificationAnswer[];
  evaluationScore?: number;
  inconsistentFlags: string[];
  suspiciousClaim: boolean;
  aiRecommendation?: "APPROVE_RECOMMENDED" | "MANUAL_REVIEW" | "REJECT_RECOMMENDED";
  aiEvaluationNotes?: string;
  status: "PENDING" | "SUBMITTED" | "APPROVED" | "REJECTED" | "ADMIN_REVIEW";
  reviewedBy?: string;
  reviewNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export type NotificationType =
  | "POTENTIAL_MATCH"
  | "VERIFICATION_REQUESTED"
  | "VERIFICATION_COMPLETED"
  | "RECOVERY_APPROVED"
  | "RECOVERY_REJECTED"
  | "ITEM_RECOVERED"
  | "SUSPICIOUS_ACTIVITY";

export interface NotificationItem {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedInvestigationId?: string;
  relatedMatchId?: string;
  relatedSessionId?: string;
  read: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RecoveryRecord {
  id: string;
  investigationId: string;
  matchId: string;
  lostReportId: string;
  foundReportId: string;
  claimantUserId: string;
  finderUserId: string;
  approvedByAdminId: string;
  handoverLocation: string;
  scheduledAt: string;
  recoveredAt?: string;
  handoverCode: string;
  status: "SCHEDULED" | "RECOVERED" | "CANCELLED";
  createdAt: string;
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorRole: UserRole | "system";
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt: string;
}

export interface GoogleServicesStatus {
  demoMode: boolean;
  repositoryMode: "firestore" | "local_demo_json";
  geminiConfigured: boolean;
  firebaseConfigured: boolean;
  firestoreConfigured: boolean;
  storageConfigured: boolean;
  fcmConfigured: boolean;
  mapsConfigured: boolean;
}
