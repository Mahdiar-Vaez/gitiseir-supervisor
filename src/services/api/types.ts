/**
 * Generic standard backend response wrapper
 */
export interface ApiResponse<T> {
  statusCode: number;
  success: boolean;
  message: string | null;
  result: T;
}

export interface SendOtpRequest {
  mobile: string;
}

export interface LoginRequest {
  mobile: string;
  code: string;
}

export interface UserRole {
  userId: number;
  roleId: number;
  role: {
    id: number;
    name: string;
    roleClaims?: any[];
  };
}

export interface AuthUser {
  id: number;
  name: string;
  family: string;
  phoneNumber: string;
  createDate: string;
  nationalCode: string;
  isActive: boolean;
  otpExpire: string | null;
  company: any | null;
  driverId: number | null;
  companyServiceId?: number | null;
  facePhotoPath?: string | null;
  userRoles: UserRole[];
}

export interface LoginResult {
  token: string;
  user: AuthUser;
  isDriver: boolean;
  isAdmin: boolean;
  isLeadDriver: boolean;
  companyServiceId?: number | null;
  tokenExpireDate: string;
}

/**
 * Active trip information returned by /api/driversMobile/Trip/active
 */
export interface ActiveTrip {
  tripId: number;
  calendarDayId?: string;
  name: string;
  serviceLocationTitle: string;
  outboundStart: string;
  outboundEnd: string;
  totalStations: number;
  visitedStations: number;
  status: number;
  entering: boolean;
}

/**
 * Single today's trip entry returned by /api/driversMobile/Trip/today
 */
export interface TodayTrip {
  calendarDayId: string;
  tripId: number;
  tripName: string;
  serviceLocationTitle: string;
  scheduledStartTime: string;
  scheduledEndTime: string;
  status: number;
  startedAtUtc: string | null;
  endedAtUtc: string | null;
  isReplacementAssigned: boolean;
  canStartTrip: boolean;
  canEndTrip: boolean;
}

/**
 * Single station entry returned by /api/driversMobile/Trip/{tripId}/stations
 */
export interface TripStation {
  tripStationId: number;
  stopOrder: number;
  title: string;
  latitude: number;
  longitude: number;
  geofenceRadiusMeters: number;
  description?: string | null;
  estimatedArrivalTime?: string | null;
  expectedPassengerCount?: number;
  isVisited: boolean;
  visitedAt?: string | null;
}

export interface VisitStationPayload {
  actualLatitude?: number;
  actualLongitude?: number;
  visitedAt?: string;
}

export interface DriverPerformanceSummary {
  driverId: number;
  totalTrips: number;
  successfulTrips: number;
  absentTrips: number;
  delayedTrips: number;
  successRate: number;
}

/**
 * Detailed trip summary returned by /api/driversMobile/Trip/{tripId}/summary
 */
export interface TripSummary {
  tripId: number;
  name: string;
  status: number;
  executionStatus: number;
  outboundStart: string;
  outboundEnd: string;
  outboundPrice: number;
  totalStations: number;
  visitedStations: number;
  remainingStations: number;
  totalExpectedPassengers: number;
  processedPassengers: number;
  startedAtUtc: string | null;
  endedAtUtc: string | null;
  vehicleId: number | null;
  licensePlate: string | null;
  isStartedByDriver: boolean;
  isEndedByDriver: boolean;
  nextStation: TripStation | string | null;
}

export interface TripLegInfo {
  start: string;
  end: string;
  maxSurveyTime?: string;
  price: number;
}

export interface TemporaryDriverInfo {
  id: string;
  tripWorkCalendarDayId: string;
  writerId: number;
  name: string;
  family: string;
  nationalCode: string;
  cardAccountNumber: string | null;
  cardNumber: string | null;
  creationTimePersian: string | null;
  phoneNumber: string;
  reason: string | null;
  price: number | null;
  acceptOrRejectStep1?: boolean | null;
  acceptOrRejectStep2?: boolean | null;
  acceptOrRejectStep3?: boolean | null;
  payCode?: string | null;
  readyForPay?: boolean;
  fullyAcceptedAndPayed?: boolean;
  hasAnyAcceptOrReject?: boolean;
  canEdit?: boolean;
}

export interface WorkCalendarTrip {
  tripWorkCalendarId: string;
  tripId: number;
  tripName: string;
  outbound: TripLegInfo | null;
  inbound: TripLegInfo | null;
  driverFullName: string;
  driverId: number;
  passengerId: number | null;
  temporaryDriverId: string | null;
  temporaryDriver: TemporaryDriverInfo | null;
  hasTemporaryDriver: boolean;
  canSetTemporaryDriver: boolean;
}

export interface WorkCalendarDay {
  year: number;
  month: number;
  day: number;
  dayOfWheek: string;
  isHoliday: boolean;
  isToday: boolean;
  isWorkingDay: boolean;
  isSelectableForLeadDriver: boolean;
  isSelectableInCalendarSet: boolean;
  isSelectableInReadOnly: boolean;
  trips: WorkCalendarTrip[];
}

export interface WorkCalendarResult {
  days: WorkCalendarDay[];
}

export interface DayTripGridItem {
  tripWorkCalendarId: string;
  tripId: number;
  tripName: string;
  status: number;
  statusDisplay: string;
  passengerId: number | null;
  passengerFullName: string | null;
  driverId: number;
  driverFullName: string;
  driverTel: string | null;
  licensePlate: string | null;
  carBodyColor: string | null;
  carModelYear: number | null;
  carType: string | null;
  outbound: TripLegInfo | null;
  inbound: TripLegInfo | null;
  temporaryDriverId: string | null;
  temporaryDriver: TemporaryDriverInfo | null;
  hasTemporaryDriver: boolean;
  canSetTemporaryDriver: boolean;
}

export interface MyServiceLocationItem {
  companyServiceLocationId: number;
  title: string;
}

export interface CompanyServiceLocation {
  id: number;
  companyServiceLocationId?: number;
  title: string;
  companyName?: string | null;
  isActive?: boolean;
}

export interface DailyBoardStationProgressItem {
  tripStationId: number;
  stationId: number;
  stationTitle: string;
  description?: string | null;
  stopOrder: number;
  isVisited: boolean;
  visitedAt: string | null;
  actualLatitude: number | null;
  actualLongitude: number | null;
  isVirtual?: boolean;
}

export interface DailyBoardTripProgress {
  totalStations: number;
  visitedStations: number;
  remainingStations: number;
  progressPercent: number;
  stations: DailyBoardStationProgressItem[];
  nextStationId: number | null;
  nextStationTitle: string | null;
  nextStopOrder: number | null;
}

export interface SupervisorDailyBoardItem {
  calendarDayId?: string;
  tripWorkCalendarId?: string;
  tripId: number;
  tripName: string;
  companyServiceLocationId?: number;
  companyServiceLocationTitle?: string;
  entering?: boolean;
  directionTitle?: string;
  plannedDriverId?: number | null;
  plannedDriverFullName?: string | null;
  plannedDriverMobile?: string | null;
  plannedDriverIsActiveForLocation?: boolean;
  hasTemporaryDriver?: boolean;
  temporaryDriverId?: string | null;
  temporaryDriverFullName?: string | null;
  temporaryDriverPhone?: string | null;
  actualDriverFullName?: string | null;
  actualDriverMobile?: string | null;
  executionStatus?: number;
  executionStatusTitle?: string | null;
  vehicleId?: number | null;
  vehicleLicensePlate?: string | null;
  startedAtUtc?: string | null;
  endedAtUtc?: string | null;
  startLatitude?: number | null;
  startLongitude?: number | null;
  endLatitude?: number | null;
  endLongitude?: number | null;
  startAddress?: string | null;
  endAddress?: string | null;
  isConfirmedBySupervisor?: boolean;
  supervisorUserId?: number | null;
  supervisorConfirmedAtUtc?: string | null;
  supervisorNote?: string | null;
  isDelayed?: boolean;
  delayMinutes?: number | null;
  driverConfirmedArrival?: boolean;
  progress?: DailyBoardTripProgress | null;
  driverId?: number | null;
  driverFullName?: string | null;
  driverTel?: string | null;
  licensePlate?: string | null;
  carType?: string | null;
  carBodyColor?: string | null;
  carModelYear?: number | null;
  scheduledStartTime?: string | null;
  scheduledEndTime?: string | null;
  outbound?: TripLegInfo | null;
  inbound?: TripLegInfo | null;
  price?: number | null;
  status?: number;
  statusDisplay?: string | null;
  isAttendanceConfirmed?: boolean;
  attendanceConfirmedAtUtc?: string | null;
  attendanceNote?: string | null;
  temporaryDriver?: TemporaryDriverInfo | null;
  canSetTemporaryDriver?: boolean;
}

export interface SupervisorDailyBoardResult {
  companyServiceLocationId: number;
  companyServiceLocationTitle: string;
  entering: boolean;
  directionTitle: string;
  filterSource: string;
  iranLocalTime: string;
  totalCount: number;
  scheduledCount: number;
  startedCount: number;
  completedCount: number;
  items: SupervisorDailyBoardItem[];
}

export interface ConfirmAttendanceRequest {
  calendarDayId: string;
  note?: string | null;
  isDelayed?: boolean;
  delayMinutes?: number;
  latitude?: number | null;
  longitude?: number | null;
}

export interface MarkDriverAbsentRequest {
  calendarDayId: string;
  reason: string;
}

export interface TodayExecutionSummaryResult {
  persianDate: string;
  supervisorUserId: number;
  totalExecutions: number;
  completedTrips: number;
  absentTrips: number;
  requiresReviewTrips: number;
  cancelledExecutions: number;
  langiTrips: number;
  activeLangiTrips: number;
  supervisorConfirmedTrips: number;
  supervisorGpsConfirmedTrips: number;
  supervisorConfirmedWithoutGpsTrips: number;
  startedTrips: number;
  driverStartedTrips: number;
  driverStartsWithGps: number;
  endedTrips: number;
  driverEndedTrips: number;
  driverEndsWithGps: number;
  tripsWithAnyGps: number;
  delayedTrips: number;
  totalRecordedDelayMinutes: number;
  adminOverriddenTrips: number;
}

export type TodayExecutionSummary = TodayExecutionSummaryResult;

export interface AssignTemporaryDriverRequest {
  calendarDayId: string;
  name: string;
  family: string;
  phoneNumber: string;
  nationalCode: string;
  cardNumber: string;
  cardAccountNumber?: string;
  reason: string;
  price: number;
}

/**
 * Sarshoofer (Lead Driver) Domain Types - MOB-06
 */
export type ArrivalStatus = 'pending' | 'arrived' | 'not_arrived';

export interface GpsVerificationStamp {
  latitude: number;
  longitude: number;
  verifiedAtTime: string;
  note?: string;
}

export interface LangiApprovalStep {
  accepted: boolean | null;
  reason?: string | null;
  creationDate?: string | null;
  approverName?: string | null;
}

export interface LangiRequestItem {
  id: string;
  tripWorkCalendarId: string;
  tripId: number;
  tripName: string;
  serviceLocationTitle: string;
  scheduledTime: string;
  originalDriverName: string;
  originalDriverPhone: string;
  name: string;
  family: string;
  nationalCode: string;
  phoneNumber: string;
  price: number;
  paymentType: 'shaba' | 'card';
  cardAccountNumber: string;
  cardNumber: string;
  reason: string;
  creationTimePersian: string;
  step1: LangiApprovalStep;
  step2: LangiApprovalStep;
  step3: LangiApprovalStep;
  payCode: string | null;
  readyForPay: boolean;
  fullyAcceptedAndPayed: boolean;
}

export interface TodayDriverItem {
  tripWorkCalendarId: string;
  tripId: number;
  tripName: string;
  serviceLocationTitle: string;
  shiftLabel: string;
  scheduledStartTime: string;
  scheduledEndTime: string;
  driverId: number;
  driverFullName: string;
  driverPhone: string;
  plannedDriverFullName?: string;
  plannedDriverMobile?: string;
  actualDriverFullName?: string;
  actualDriverMobile?: string;
  vehicleType: string;
  vehicleColor: string;
  licensePlate: string;
  passengersCount: number;
  stationsCount: number;
  price: number;
  arrivalStatus: ArrivalStatus;
  isConfirmedBySupervisor: boolean;
  supervisorNote: string | null;
  supervisorConfirmedAtUtc?: string | null;
  isDelayed?: boolean;
  delayMinutes?: number | null;
  driverConfirmedArrival: boolean;
  executionStatus: number;
  executionStatusTitle: string;
  startedAtUtc: string | null;
  endedAtUtc: string | null;
  startLatitude?: number | null;
  startLongitude?: number | null;
  endLatitude?: number | null;
  endLongitude?: number | null;
  startAddress?: string | null;
  endAddress?: string | null;
  entering?: boolean;
  directionTitle?: string;
  progress: DailyBoardTripProgress | null;
  gpsStamp: GpsVerificationStamp | null;
  hasLangi: boolean;
  canRequestLangi: boolean;
  langi: LangiRequestItem | null;
}

export interface CreateLangiPayload {
  tripWorkCalendarId: string;
  tripId: number;
  tripName: string;
  serviceLocationTitle: string;
  scheduledTime: string;
  originalDriverName: string;
  originalDriverPhone: string;
  name: string;
  family: string;
  nationalCode: string;
  phoneNumber: string;
  price: number;
  paymentType: 'shaba' | 'card';
  cardAccountNumber: string;
  cardNumber: string;
  reason: string;
}

/**
 * Request body for POST /api/Contacts (ارتباط با مدیر سایت)
 */
export interface CreateContactPayload {
  name: string;
  family: string;
  content: string;
  phoneNumber?: string;
  email?: string;
}

/**
 * Response payload for GET /api/SupervisorsMobile/SupervisorsProfile
 */
export interface SupervisorMobileProfileResult {
  name: string;
  family: string;
  phoneNumber: string;
  facePhotoPath?: string | null;
  locationIds?: number[];
}

/**
 * Normalized picked image asset across Android, iOS, and Web
 */
export interface PickedImageAsset {
  uri: string;
  fileName?: string | null;
  mimeType?: string | null;
  fileSize?: number | null;
  file?: any;
}
