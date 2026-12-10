# Database Schema & Security Model

## Collections

1. **`users`**: `id`, `email`, `name`, `role` (`student` | `admin`), `department`, `studentId`, `suspended`, `createdAt`, `updatedAt`.
2. **`lostReports`**: `id`, `userId`, `itemName`, `category`, `description`, `dateLost`, `timeLost`, `location`, `campusZone`, `imageUrls`, `distinguishingFeatures`, `rewardInfo`, `status`, `imageAnalysis`, `descriptionAnalysis`, `createdAt`, `updatedAt`.
3. **`foundReports`**: Same public fields plus `visibleCharacteristics`, `additionalObservations`, and **`privateVerificationDetails`** (`{ questionHint, expectedAnswer }[]`).
   - **Security Rule**: `privateVerificationDetails` is stored in a restricted subcollection (`privateEvidence`) in Firestore and stripped via `sanitizeFoundReportForPublic()` in all public/claimant API responses.
4. **`matches`**: `id`, `investigationId`, `lostReportId`, `foundReportId`, `lostUserId`, `foundUserId`, `breakdown`, `explanation`, `matchingAttributes`, `status`, `mode`, `createdAt`, `updatedAt`.
5. **`investigations`**: `id`, `primaryReportId`, `primaryReportType`, `participantIds`, `status`, `matchIds`, `timeline`, `fraudFlags`, `createdAt`, `updatedAt`.
6. **`verificationSessions`**: `id`, `matchId`, `investigationId`, `lostReportId`, `foundReportId`, `claimantUserId`, `questions`, `answers`, `evaluationScore`, `inconsistentFlags`, `suspiciousClaim`, `aiRecommendation`, `aiEvaluationNotes`, `status`, `reviewedBy`, `reviewNotes`, `createdAt`, `updatedAt`.
7. **`notifications`**: `id`, `userId`, `type`, `title`, `message`, `relatedInvestigationId`, `relatedMatchId`, `relatedSessionId`, `read`, `createdAt`, `updatedAt`.
8. **`recoveryRecords`**: `id`, `investigationId`, `matchId`, `lostReportId`, `foundReportId`, `claimantUserId`, `finderUserId`, `approvedByAdminId`, `handoverLocation`, `scheduledAt`, `recoveredAt`, `handoverCode`, `status`, `createdAt`, `updatedAt`.
9. **`auditLogs`**: Immutable log of orchestration, verification, and admin review actions.
