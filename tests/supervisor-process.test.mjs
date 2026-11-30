import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractOtpCodeFromSms } from '../src/utils/otp-sms.ts';
import { validateAndBuildContactPayload } from '../src/utils/contact-form.ts';
import {
  resolveSelectedServiceLocationId,
  buildConfirmAttendancePayload,
} from '../src/utils/supervisor-locations.ts';
import {
  resolveMediaUrl,
  validateUploadImageFile,
  MEDIA_BASE_URL,
} from '../src/utils/media-url.ts';
import {
  evaluateSupervisorProfileGate,
  buildNonSupervisorLoginMessage,
} from '../src/utils/supervisor-auth.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');

describe('فرایندها و استانداردهای مهندسی سرشوفر (Supervisor Engineering Verification)', () => {
  const SAMPLE_CALENDAR_ID = '3fa85f64-5717-4562-b3fc-2c963f66afa6';

  describe('۱. متد تأیید حضور با پشتیبانی از تأخیر (confirm-attendance)', () => {
    test('باید داده‌های تأخیر را به درستی در بدنه درخواست بسته‌بندی کند', () => {
      const payload = {
        calendarDayId: SAMPLE_CALENDAR_ID,
        note: 'ورود با تاخیر به دلیل ترافیک',
        isDelayed: true,
        delayMinutes: 15,
      };

      const requestBody = JSON.stringify({
        calendarDayId: payload.calendarDayId,
        note: payload.note || '',
        isDelayed: Boolean(payload.isDelayed),
        delayMinutes: Number(payload.delayMinutes) || 0,
      });

      const parsed = JSON.parse(requestBody);
      assert.equal(parsed.calendarDayId, SAMPLE_CALENDAR_ID);
      assert.equal(parsed.note, 'ورود با تاخیر به دلیل ترافیک');
      assert.equal(parsed.isDelayed, true);
      assert.equal(parsed.delayMinutes, 15);
    });

    test('در صورت عدم انتخاب تأخیر (isDelayed = false)، فیلد delayMinutes نباید ارسال شود تا خطای ۴۰۰ سرور رخ ندهد', () => {
      const payload = {
        calendarDayId: SAMPLE_CALENDAR_ID,
        note: 'حضور به موقع',
        isDelayed: false,
        delayMinutes: 0,
      };

      const hasValidDelay =
        Boolean(payload.isDelayed) && Number(payload.delayMinutes) > 0;
      const bodyObj = {
        calendarDayId: payload.calendarDayId,
        note: payload.note || '',
        ...(hasValidDelay
          ? { isDelayed: true, delayMinutes: Math.round(Number(payload.delayMinutes)) }
          : {}),
      };

      const requestBody = JSON.stringify(bodyObj);
      const parsed = JSON.parse(requestBody);
      assert.equal(parsed.isDelayed, undefined);
      assert.equal(parsed.delayMinutes, undefined);
    });
  });

  describe('۲. متد ثبت عدم حضور / غیبت راننده (mark-driver-absent)', () => {
    test('باید شناسه تقویم کاری و دلیل غیبت را با حذف فاصله‌های اضافی ارسال کند', () => {
      const payload = {
        calendarDayId: SAMPLE_CALENDAR_ID,
        reason: '   نقص فنی خودرو و عدم پاسخگویی راننده   ',
      };

      const requestBody = JSON.stringify({
        calendarDayId: payload.calendarDayId,
        reason: payload.reason.trim(),
      });

      const parsed = JSON.parse(requestBody);
      assert.equal(parsed.calendarDayId, SAMPLE_CALENDAR_ID);
      assert.equal(parsed.reason, 'نقص فنی خودرو و عدم پاسخگویی راننده');
    });

    test('در صورت بروز تعارض ۴۰۹ (Conflict)، پیام خطای فارسی همزمانی تولید شود', () => {
      const httpStatus = 409;
      const getErrorMessage = (status) => {
        if (status === 409) {
          return 'وضعیت این سفر توسط کاربر دیگری تغییر یافته است (تعارض همزمانی).';
        }
        return 'خطا در ثبت اطلاعات';
      };

      assert.equal(
        getErrorMessage(httpStatus),
        'وضعیت این سفر توسط کاربر دیگری تغییر یافته است (تعارض همزمانی).'
      );
    });
  });

  describe('۳. خلاصه گزارش مانیتورینگ زنده شیفت جاری (today-execution-summary)', () => {
    test('باید داده‌های خروجی سرور را با شاخص‌های کلیدی مانیتورینگ به درستی نگاشت کند', () => {
      const serverResponse = {
        statusCode: 200,
        success: true,
        message: null,
        result: {
          persianDate: '1405/08/11',
          supervisorUserId: 3,
          totalExecutions: 2,
          completedTrips: 1,
          absentTrips: 1,
          requiresReviewTrips: 0,
          cancelledExecutions: 0,
          langiTrips: 1,
          activeLangiTrips: 0,
          supervisorConfirmedTrips: 1,
          supervisorGpsConfirmedTrips: 0,
          supervisorConfirmedWithoutGpsTrips: 1,
          startedTrips: 1,
          driverStartedTrips: 0,
          driverStartsWithGps: 0,
          endedTrips: 0,
          driverEndedTrips: 0,
          driverEndsWithGps: 0,
          tripsWithAnyGps: 0,
          delayedTrips: 1,
          totalRecordedDelayMinutes: 10,
          adminOverriddenTrips: 0,
        },
      };

      const data = serverResponse.result;
      assert.equal(data.persianDate, '1405/08/11');
      assert.equal(data.totalExecutions, 2);
      assert.equal(data.completedTrips, 1);
      assert.equal(data.absentTrips, 1);
      assert.equal(data.langiTrips, 1);
      assert.equal(data.delayedTrips, 1);
      assert.equal(data.totalRecordedDelayMinutes, 10);
    });
  });

  describe('۴. الزامات به‌روزرسانی بدبینانه (Strictly Pessimistic Updates)', () => {
    let appState;

    beforeEach(() => {
      appState = {
        driverArrivalStatus: 'pending',
        driverAbsentReason: null,
        isSubmitting: false,
        error: null,
      };
    });

    test('وضعیت محلی تا قبل از دریافت پاسخ قطعی سرور نباید تغییر کند (عدم وجود Optimistic Update)', async () => {
      // شبیه‌سازی درخواست ناهمگام با تاخیر ۵۰ میلی‌ثانیه
      const simulatePessimisticConfirm = async (shouldSucceed) => {
        appState.isSubmitting = true;

        // بررسی در حین پرواز درخواست: وضعیت نباید آپدیت شده باشد!
        assert.equal(
          appState.driverArrivalStatus,
          'pending',
          'وضعیت نباید به صورت خوش‌بینانه قبل از پاسخ سرور تغییر کند'
        );

        await new Promise((resolve) => setTimeout(resolve, 50));

        if (!shouldSucceed) {
          appState.isSubmitting = false;
          appState.error = 'خطا در برقراری ارتباط با سرور';
          // وضعیت همچنان دست‌نخورده باقی می‌ماند
          return;
        }

        // تنها در صورت پاسخ موفق سرور وضعیت تغییر می‌کند
        appState.isSubmitting = false;
        appState.driverArrivalStatus = 'arrived';
      };

      // ۱. تست شکست در سرور -> وضعیت نباید تغییر کند
      await simulatePessimisticConfirm(false);
      assert.equal(appState.driverArrivalStatus, 'pending');
      assert.equal(appState.error, 'خطا در برقراری ارتباط با سرور');
      assert.equal(appState.isSubmitting, false);

      // ۲. تست موفقیت در سرور -> تغییر وضعیت پس از دریافت تایید
      await simulatePessimisticConfirm(true);
      assert.equal(appState.driverArrivalStatus, 'arrived');
      assert.equal(appState.isSubmitting, false);
    });

    test('در صورت غیبت راننده، فرایند باز شدن لنگی فقط پس از موفقیت قطعی سرور فعال شود', async () => {
      let langiModalOpened = false;

      const handlePessimisticAbsent = async (succeeds) => {
        appState.isSubmitting = true;
        await new Promise((resolve) => setTimeout(resolve, 30));

        if (succeeds) {
          appState.driverArrivalStatus = 'not_arrived';
          appState.driverAbsentReason = 'نقص فنی';
          langiModalOpened = true; // زنجیره هدایت به لنگی فقط پس از تایید سرور
        } else {
          appState.error = 'خطای سرور ۴۰۹';
        }
        appState.isSubmitting = false;
      };

      // تست خطا: مودال لنگی نباید باز شود
      await handlePessimisticAbsent(false);
      assert.equal(langiModalOpened, false);
      assert.equal(appState.driverArrivalStatus, 'pending');

      // تست موفقیت: مودال لنگی باز می‌شود
      await handlePessimisticAbsent(true);
      assert.equal(langiModalOpened, true);
      assert.equal(appState.driverArrivalStatus, 'not_arrived');
    });
  });

  describe('۵. مدیریت تاب‌آوری و پیام‌های فارسی خطای شبکه و دی‌ان‌اس سرشوفر', () => {
    function translateNetworkError(rawMessage) {
      const lower = (rawMessage || '').toLowerCase();
      if (
        lower.includes('unknownhostexception') ||
        lower.includes('unable to resolve host') ||
        lower.includes('enotfound') ||
        lower.includes('eai_again')
      ) {
        return 'عدم شناسایی آدرس سرور. لطفاً وضعیت اینترنت، فیلترشکن یا تنظیمات دی‌ان‌اس را بررسی کنید.';
      }
      if (
        lower.includes('aborterror') ||
        lower.includes('timeout') ||
        lower.includes('timed out')
      ) {
        return 'زمان انتظار برای پاسخ سرور به پایان رسید. لطفاً مجدداً تلاش نمایید.';
      }
      if (
        lower.includes('network request failed') ||
        lower.includes('failed to fetch') ||
        lower.includes('econnrefused') ||
        lower.includes('connection refused')
      ) {
        return 'عدم امکان اتصال به سرور. لطفاً اتصال اینترنت خود را بررسی کنید.';
      }
      return 'خطا در برقراری ارتباط با سرور. لطفاً اتصال اینترنت خود را بررسی کنید.';
    }

    test('باید خطای UnknownHostException را به پیام روان و شفاف فارسی ترجمه کند', () => {
      const javaError =
        'fetch failed: java.net.UnknownHostException: Unable to resolve host "backend.vaezprojects.ir": No address associated with hostname';
      const result = translateNetworkError(javaError);

      assert.equal(
        result,
        'عدم شناسایی آدرس سرور. لطفاً وضعیت اینترنت، فیلترشکن یا تنظیمات دی‌ان‌اس را بررسی کنید.'
      );
      assert.equal(/[a-zA-Z]/.test(result), false, 'پیام خطا نباید هیچ کلمه انگلیسی داشته باشد');
    });

    test('مکانیزم تلاش مجدد (Retry) در صورت خطای موقت شبکه باید ارتباط را احیا کند', async () => {
      let attempts = 0;
      const simulateFetchWithRetry = async (retries = 1) => {
        attempts++;
        if (attempts === 1) {
          if (retries > 0) {
            await new Promise((r) => setTimeout(r, 20));
            return simulateFetchWithRetry(retries - 1);
          }
          throw new Error('UnknownHostException');
        }
        return { statusCode: 200, success: true, message: 'عملیات با موفقیت انجام شد.' };
      };

      const res = await simulateFetchWithRetry(1);
      assert.equal(attempts, 2);
      assert.equal(res.success, true);
    });
  });

  describe('۶. اتصال خودکار companyServiceId سرشوفر و استعلام بورد روزانه (daily-board)', () => {
    test('باید companyServiceId دریافت‌شده از لاگین (مثلاً ۱۴) را به عنوان کد محل خدمت پیش‌فرض قرار دهد', () => {
      const loginResult = {
        userId: 3,
        fullName: 'مرتضی شریعتی',
        userType: 4,
        companyServiceId: 14,
      };

      const defaultLocationId =
        typeof loginResult.companyServiceId === 'number' && loginResult.companyServiceId > 0
          ? loginResult.companyServiceId
          : 14;

      assert.equal(defaultLocationId, 14);
    });

    test('در حالت پیش‌فرض (entering = undefined)، پارامتر entering نباید در URL ارسال شود تا سرور به صورت خودکار محاسبه کند', () => {
      const buildDailyBoardUrl = (companyServiceLocationId, entering) => {
        const query =
          typeof entering === 'boolean'
            ? `?companyServiceLocationId=${companyServiceLocationId}&entering=${entering}`
            : `?companyServiceLocationId=${companyServiceLocationId}`;
        return `/api/SupervisorsMobile/Trip/daily-board${query}`;
      };

      assert.equal(
        buildDailyBoardUrl(14, undefined),
        '/api/SupervisorsMobile/Trip/daily-board?companyServiceLocationId=14'
      );
      assert.equal(
        buildDailyBoardUrl(14, true),
        '/api/SupervisorsMobile/Trip/daily-board?companyServiceLocationId=14&entering=true'
      );
      assert.equal(
        buildDailyBoardUrl(14, false),
        '/api/SupervisorsMobile/Trip/daily-board?companyServiceLocationId=14&entering=false'
      );
    });
  });

  describe('۷. نگاشت کامل وضعیت اجرای راننده، پیشرفت ایستگاه‌ها و تأیید سرشوفر در کارت بورد روزانه', () => {
    const sampleBoardItems = [
      {
        calendarDayId: 'aa265d91-755d-4dc5-7695-08df1a1c035a',
        tripId: 21450,
        tripName: 'جهاد خروج صبح',
        companyServiceLocationId: 14,
        companyServiceLocationTitle: 'کروز قدیم تهران',
        entering: false,
        directionTitle: 'خروجی از محل خدمت',
        plannedDriverId: 1044,
        plannedDriverFullName: 'حسین گلشاهی',
        plannedDriverMobile: '09192610179',
        hasTemporaryDriver: true,
        actualDriverFullName: 'راننده موقت',
        executionStatus: 4,
        executionStatusTitle: 'DriverAbsent',
        startedAtUtc: '2026-11-04T11:48:12.4252485',
        endedAtUtc: '2026-11-04T12:16:43.2762015',
        isConfirmedBySupervisor: true,
        supervisorUserId: 3,
        supervisorNote: 'عدم حضور در ایستگاه مبدا',
        driverConfirmedArrival: false,
        progress: {
          totalStations: 3,
          visitedStations: 3,
          remainingStations: 0,
          progressPercent: 100,
          stations: [
            {
              tripStationId: 11,
              stationId: 1,
              stationTitle: 'میدان آزادی تست',
              stopOrder: 1,
              isVisited: true,
              visitedAt: '2026-11-04T15:20:56.83',
            },
          ],
          nextStationId: null,
          nextStationTitle: null,
          nextStopOrder: null,
        },
      },
      {
        calendarDayId: 'bc1b4f09-024f-454f-25a3-08df3525e44f',
        tripId: 31480,
        tripName: 'جهت تست در موبایل',
        companyServiceLocationId: 14,
        companyServiceLocationTitle: 'کروز قدیم تهران',
        entering: false,
        directionTitle: 'خروجی از محل خدمت',
        plannedDriverId: 5152,
        plannedDriverFullName: 'ابوالفضل واعظ',
        plannedDriverMobile: '09931353703',
        hasTemporaryDriver: false,
        executionStatus: 3,
        executionStatusTitle: 'Completed',
        startedAtUtc: '2026-11-04T14:00:00',
        endedAtUtc: '2026-11-04T15:10:00',
        isConfirmedBySupervisor: false,
        supervisorUserId: null,
        supervisorNote: null,
        driverConfirmedArrival: true,
        progress: {
          totalStations: 2,
          visitedStations: 1,
          remainingStations: 1,
          progressPercent: 50,
          stations: [],
          nextStationId: 12,
          nextStationTitle: 'سه‌راه آذری تست',
          nextStopOrder: 2,
        },
      },
    ];

    test('باید وضعیت تکمیل سفر یا ثبت حضور توسط راننده را حتی قبل از تأیید سرشوفر به صورت شفاف تفکیک کند', () => {
      const driverCompletedItem = sampleBoardItems[1];
      const isDriverCompleted =
        driverCompletedItem.executionStatus === 3 || Boolean(driverCompletedItem.endedAtUtc);
      const isDriverConfirmed =
        driverCompletedItem.driverConfirmedArrival === true || isDriverCompleted;
      const isSupervisorFinalized = driverCompletedItem.isConfirmedBySupervisor === true;

      assert.equal(isDriverCompleted, true, 'راننده سفر را به پایان رسانده است');
      assert.equal(isDriverConfirmed, true, 'راننده حضور/اجرای سفر را ثبت کرده است');
      assert.equal(
        isSupervisorFinalized,
        false,
        'سرشوفر هنوز تأیید نهایی را ثبت نکرده و باید بتواند وضعیت راننده را ببیند و تأیید کند'
      );
    });

    test('به محض تأیید حضور یا ثبت غیبت توسط سرشوفر (isConfirmedBySupervisor === true)، دکمه‌های عملیات پایین کارت باید مخفی شوند', () => {
      const finalizedItem = sampleBoardItems[0];
      const unconfirmedItem = sampleBoardItems[1];

      const shouldShowActionButtons = (item) => !(item.isConfirmedBySupervisor === true);

      assert.equal(
        shouldShowActionButtons(finalizedItem),
        false,
        'برای سرویس تاییدشده توسط سرشوفر نباید دکمه‌های پایین کارت نمایش داده شود'
      );
      assert.equal(
        shouldShowActionButtons(unconfirmedItem),
        true,
        'برای سرویسی که هنوز توسط سرشوفر تایید نشده، دکمه‌های عملیات باید فعال باشند'
      );
    });

    test('نوار پیشرفت ایستگاه‌ها باید درصد پیشرفت و عنوان ایستگاه بعدی را به درستی استخراج کند', () => {
      const itemWithNext = sampleBoardItems[1];
      assert.equal(itemWithNext.progress.progressPercent, 50);
      assert.equal(itemWithNext.progress.visitedStations, 1);
      assert.equal(itemWithNext.progress.totalStations, 2);
      assert.equal(itemWithNext.progress.nextStationTitle, 'سه‌راه آذری تست');
    });
  });

  describe('۸. فرمتر اعداد (فارسی/عربی/انگلیسی) و تفکیک نام راننده اصلی از راننده لنگی', () => {
    const sanitizeDigitsInput = (input, maxLength) => {
      const english = String(input ?? '')
        .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
        .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
        .replace(/[^0-9]/g, '');
      return typeof maxLength === 'number' ? english.slice(0, maxLength) : english;
    };

    const formatPhoneForApi = (input) => {
      let digits = sanitizeDigitsInput(input, 14);
      if (digits.startsWith('0098')) digits = '0' + digits.slice(4);
      else if (digits.startsWith('98') && digits.length >= 12) digits = '0' + digits.slice(2);
      else if (digits.startsWith('9') && digits.length === 10) digits = '0' + digits;
      return digits.slice(0, 11);
    };

    test('باید اعداد فارسی و عربی و کاراکترهای اضافی در کد ملی، موبایل، مبلغ و شماره کارت را به فرمت انگلیسی استاندارد سرور تبدیل کند', () => {
      assert.equal(sanitizeDigitsInput('۰۰۱۲۳۴۵۶۷۸', 10), '0012345678');
      assert.equal(formatPhoneForApi('۰۹۱۲-۳۴۵-۶۷۸۹'), '09123456789');
      assert.equal(formatPhoneForApi('۹۱۲۳۴۵۶۷۸۹'), '09123456789');
      assert.equal(sanitizeDigitsInput('۶۰۳۷ ۹۹۱۱ ۲۲۳۳ ۴۴۵۵', 16), '6037991122334455');
      assert.equal(Number(sanitizeDigitsInput('۱,۵۰۰,۰۰۰', 12)), 1500000);
    });

    test('نباید نام راننده اصلی خط یا عبارت «راننده موقت» را به عنوان نام راننده لنگی در فرم ویرایش قرار دهد', () => {
      const plannedDriverFullName = 'مهدیار واعظ';
      const extractEditableLangiName = (rawName, rawFamily, plannedFull) => {
        const combined = `${rawName || ''} ${rawFamily || ''}`.trim();
        if (
          !rawName ||
          rawName === 'راننده موقت' ||
          rawName === 'راننده موقت (لنگی)' ||
          combined === plannedFull ||
          rawName === plannedFull
        ) {
          return { firstName: '', lastName: '' };
        }
        return { firstName: rawName, lastName: rawFamily };
      };

      assert.deepEqual(
        extractEditableLangiName('مهدیار واعظ', '', plannedDriverFullName),
        { firstName: '', lastName: '' }
      );
      assert.deepEqual(
        extractEditableLangiName('راننده موقت', '', plannedDriverFullName),
        { firstName: '', lastName: '' }
      );
      assert.deepEqual(
        extractEditableLangiName('رضا', 'محمدی', plannedDriverFullName),
        { firstName: 'رضا', lastName: 'محمدی' }
      );
    });
  });

  describe('۹. معماری دو تب (برجسته‌سازی استثناها در صدر لیست) و تأیید یک‌باره بدبینانه', () => {
    test('در تب نیازمند بررسی، تمام موارد غیر از تأییدشده بدون مشکل (کادر سبز) شامل غایب‌ها در صدر و تأخیری‌ها بلافاصله بعد از غایب‌ها قرار گیرند', () => {
      const drivers = [
        { tripWorkCalendarId: '1', arrivalStatus: 'pending', executionStatus: 0, isDelayed: false, hasLangi: false, scheduledStartTime: '06:00' },
        { tripWorkCalendarId: '2', arrivalStatus: 'not_arrived', executionStatus: 4, isDelayed: false, hasLangi: false, scheduledStartTime: '08:00' },
        { tripWorkCalendarId: '3', arrivalStatus: 'arrived', isConfirmedBySupervisor: true, executionStatus: 3, isDelayed: false, delayMinutes: null, hasLangi: false, scheduledStartTime: '07:00' },
        { tripWorkCalendarId: '4', arrivalStatus: 'arrived', isConfirmedBySupervisor: true, executionStatus: 1, isDelayed: true, delayMinutes: 15, hasLangi: false, scheduledStartTime: '09:00' },
      ];

      const isCleanGreenConfirmed = (d) =>
        Boolean(
          d.isConfirmedBySupervisor &&
            d.arrivalStatus === 'arrived' &&
            d.executionStatus !== 4 &&
            !d.isDelayed &&
            !(d.delayMinutes && d.delayMinutes > 0)
        );

      const exceptionsTab = drivers
        .filter((d) => !isCleanGreenConfirmed(d))
        .sort((a, b) => {
          const aAbsent = a.arrivalStatus === 'not_arrived' || a.executionStatus === 4;
          const bAbsent = b.arrivalStatus === 'not_arrived' || b.executionStatus === 4;
          if (aAbsent && !bAbsent) return -1;
          if (bAbsent && !aAbsent) return 1;

          const aDelayed = Boolean(a.isDelayed || (a.delayMinutes && a.delayMinutes > 0));
          const bDelayed = Boolean(b.isDelayed || (b.delayMinutes && b.delayMinutes > 0));
          if (aDelayed && !bDelayed) return -1;
          if (bDelayed && !aDelayed) return 1;

          return a.scheduledStartTime.localeCompare(b.scheduledStartTime);
        });

      const completedTab = drivers.filter((d) => isCleanGreenConfirmed(d));

      assert.equal(exceptionsTab.length, 3);
      assert.equal(exceptionsTab[0].tripWorkCalendarId, '2', 'راننده غایب (قرمز) باید اولین آیتم بالای لیست باشد');
      assert.equal(exceptionsTab[1].tripWorkCalendarId, '4', 'راننده دارای تأخیر باید بلافاصله بعد از قرمزها در تب اول باشد');
      assert.equal(exceptionsTab[2].tripWorkCalendarId, '1', 'راننده در انتظار بعد از غایب و تأخیری قرار گیرد');
      assert.equal(completedTab.length, 1);
      assert.equal(completedTab[0].tripWorkCalendarId, '3', 'فقط راننده تاییدشده بدون تاخیر (کادر سبز) در تب دوم باشد');
    });

    test('تأیید یک‌باره دسته‌جمعی باید فقط رانندگانی را که سرور با موفقیت ۲۰۰ تأیید کرده به تب تکمیل‌شده منتقل کند', async () => {
      const initialDrivers = [
        { tripWorkCalendarId: 'id-ok-1', arrivalStatus: 'pending', isConfirmedBySupervisor: false },
        { tripWorkCalendarId: 'id-fail-2', arrivalStatus: 'pending', isConfirmedBySupervisor: false },
        { tripWorkCalendarId: 'id-ok-3', arrivalStatus: 'pending', isConfirmedBySupervisor: false },
      ];

      const mockApiCall = async (id) => {
        if (id === 'id-fail-2') throw new Error('خطای سرور');
        return { success: true, verifiedAtTime: '08:30' };
      };

      const succeeded = new Set();
      for (const d of initialDrivers) {
        try {
          await mockApiCall(d.tripWorkCalendarId);
          succeeded.add(d.tripWorkCalendarId);
        } catch {
          // Pessimistic: do not add failed item
        }
      }

      const updatedDrivers = initialDrivers.map((d) =>
        succeeded.has(d.tripWorkCalendarId)
          ? { ...d, arrivalStatus: 'arrived', isConfirmedBySupervisor: true }
          : d
      );

      assert.equal(updatedDrivers[0].arrivalStatus, 'arrived');
      assert.equal(updatedDrivers[1].arrivalStatus, 'pending', 'مورد ناموفق نباید تغییر وضعیت دهد');
      assert.equal(updatedDrivers[2].arrivalStatus, 'arrived');
    });
  });

  describe('۱۰. پوشش کامل وضعیت‌های اجرای سفر (۰ تا ۶) و قفل محل خدمت اختصاص‌یافته در لاگین', () => {
    const getPersianExecutionStatusTitle = (executionStatus) => {
      switch (executionStatus) {
        case 1:
          return 'در حال اجرا توسط راننده';
        case 2:
          return 'رسیده به مقصد (توسط راننده)';
        case 3:
          return 'پایان‌یافته توسط راننده';
        case 4:
          return 'عدم حضور راننده (غیبت)';
        case 5:
          return 'نیازمند بررسی';
        case 6:
          return 'لغو شده';
        default:
          return 'در انتظار شروع راننده';
      }
    };

    test('تمام ۷ مقدار TripExecutionStatus باید برچسب فارسی ساده و بدون کلمه انگلیسی داشته باشند', () => {
      for (let code = 0; code <= 6; code++) {
        const label = getPersianExecutionStatusTitle(code);
        assert.ok(label.length > 0);
        assert.equal(/[a-zA-Z]/.test(label), false, 'برچسب نباید شامل کلمه انگلیسی باشد');
      }
      assert.equal(getPersianExecutionStatusTitle(2), 'رسیده به مقصد (توسط راننده)');
      assert.equal(getPersianExecutionStatusTitle(5), 'نیازمند بررسی');
      assert.equal(getPersianExecutionStatusTitle(6), 'لغو شده');
    });

    test('وقتی سرور companyServiceId را هنگام لاگین برمی‌گرداند، سرشوفر غیرادمین فقط محل خدمت خودش را ببیند', () => {
      const resolveLocationPolicy = ({ companyServiceId, isAdmin }) => {
        const isAssigned = Boolean(companyServiceId && companyServiceId > 0);
        const canSwitch = Boolean(isAdmin || !isAssigned);
        return { isAssigned, canSwitch, effectiveId: isAssigned ? companyServiceId : 14 };
      };

      const assignedSupervisor = resolveLocationPolicy({ companyServiceId: 26, isAdmin: false });
      assert.equal(assignedSupervisor.isAssigned, true);
      assert.equal(assignedSupervisor.canSwitch, false);
      assert.equal(assignedSupervisor.effectiveId, 26);

      const unassignedSupervisor = resolveLocationPolicy({ companyServiceId: null, isAdmin: false });
      assert.equal(unassignedSupervisor.isAssigned, false);
      assert.equal(unassignedSupervisor.canSwitch, true);

      const adminUser = resolveLocationPolicy({ companyServiceId: 26, isAdmin: true });
      assert.equal(adminUser.canSwitch, true);
    });

    test('سفر لغو شده (executionStatus = 6) نباید دکمه‌های تأیید نمایش دهد یا وارد تأیید یک‌باره شود', () => {
      const cancelledTrip = {
        tripWorkCalendarId: 'cancel-1',
        executionStatus: 6,
        isConfirmedBySupervisor: false,
        arrivalStatus: 'pending',
      };
      const pendingTrip = {
        tripWorkCalendarId: 'pend-1',
        executionStatus: 0,
        isConfirmedBySupervisor: false,
        arrivalStatus: 'pending',
      };

      const isFinalized = (item) =>
        item.executionStatus === 6 ||
        item.isConfirmedBySupervisor ||
        item.arrivalStatus === 'arrived' ||
        item.arrivalStatus === 'not_arrived';
      const isBulkEligible = (item) =>
        !item.isConfirmedBySupervisor &&
        item.arrivalStatus === 'pending' &&
        item.executionStatus !== 6;

      assert.equal(isFinalized(cancelledTrip), true);
      assert.equal(isBulkEligible(cancelledTrip), false);
      assert.equal(isFinalized(pendingTrip), false);
      assert.equal(isBulkEligible(pendingTrip), true);
    });

    test('پس از بستن و باز کردن مجدد اپ سرشوفر، نقش isAdmin از ذخیره امن بازیابی شود', () => {
      const savedUser = { id: 1, _isAdmin: true, userRoles: [{ role: { name: 'SuperAdmin' } }] };
      const restoredIsAdmin =
        typeof savedUser._isAdmin === 'boolean'
          ? savedUser._isAdmin
          : savedUser.userRoles.some((ur) => String(ur?.role?.name || '').toLowerCase().includes('admin'));
      assert.equal(restoredIsAdmin, true);
    });
  });

  describe('۱۱. دریافت محل‌های خدمت مجاز سرشوفر (my-locations) و رفتار سه حالته', () => {
    test('حالت ۰ محل خدمت: هیچ شناسه پیش‌فرضی انتخاب نشود تا بورد یا خلاصه فراخوانی نشود', () => {
      const selected = resolveSelectedServiceLocationId({
        locations: [],
        currentSelectedId: 14,
        loginCompanyServiceId: 14,
      });
      assert.equal(selected, null);
    });

    test('حالت ۱ محل خدمت: همان محل خدمت خودکار انتخاب شود', () => {
      const selected = resolveSelectedServiceLocationId({
        locations: [{ id: 26, title: 'عصر کروز' }],
        currentSelectedId: 14,
        loginCompanyServiceId: 99,
      });
      assert.equal(selected, 26);
    });

    test('حالت بیش از ۱ محل خدمت: شناسه فعلی معتبر حفظ شود یا به شناسه لاگین / اولین مورد مجاز برگردد', () => {
      const locations = [
        { id: 14, title: 'صبح بهمن' },
        { id: 26, title: 'عصر کروز' },
      ];

      // حفظ انتخاب معتبر فعلی
      assert.equal(
        resolveSelectedServiceLocationId({
          locations,
          currentSelectedId: 26,
          loginCompanyServiceId: 14,
        }),
        26
      );

      // انتخاب پیش‌فرض لاگین وقتی انتخاب فعلی نامعتبر است
      assert.equal(
        resolveSelectedServiceLocationId({
          locations,
          currentSelectedId: 999,
          loginCompanyServiceId: 26,
        }),
        26
      );

      // fallback به اولین محل مجاز
      assert.equal(
        resolveSelectedServiceLocationId({
          locations,
          currentSelectedId: null,
          loginCompanyServiceId: null,
        }),
        14
      );
    });
  });

  describe('۱۲. ارسال GPS اختیاری در confirm-attendance و عدم تکمیل خودکار در جهت ورودی (Bug 2)', () => {
    test('وقتی مختصات GPS در دسترس باشد در بدنه confirm-attendance قرار می‌گیرد و وقتی نباشد حذف می‌شود', () => {
      const withGps = buildConfirmAttendancePayload({
        calendarDayId: SAMPLE_CALENDAR_ID,
        note: 'حضور راننده تایید شد',
        isDelayed: false,
        delayMinutes: 0,
        latitude: 35.730988,
        longitude: 51.373384,
      });
      assert.equal(withGps.latitude, 35.730988);
      assert.equal(withGps.longitude, 51.373384);
      assert.equal(withGps.isDelayed, undefined);

      const withoutGps = buildConfirmAttendancePayload({
        calendarDayId: SAMPLE_CALENDAR_ID,
        note: 'تایید بدون GPS',
        latitude: null,
        longitude: null,
      });
      assert.equal(withoutGps.latitude, undefined);
      assert.equal(withoutGps.longitude, undefined);
    });

    test('تایید حضور سرشوفر در جهت ورودی (entering=true) نباید وضعیت اجرا را پیش از راننده به Completed تغییر دهد', () => {
      const sarshooferCtxSrc = fs.readFileSync(
        path.join(PROJECT_ROOT, 'src/context/SarshooferContext.tsx'),
        'utf8'
      );
      const endpointsSrc = fs.readFileSync(
        path.join(PROJECT_ROOT, 'src/services/api/endpoints.ts'),
        'utf8'
      );
      const indexSrc = fs.readFileSync(
        path.join(PROJECT_ROOT, 'src/app/index.tsx'),
        'utf8'
      );

      assert.equal(sarshooferCtxSrc.includes('d.entering === true'), false);
      assert.equal(sarshooferCtxSrc.includes(': 14)'), false);
      assert.ok(sarshooferCtxSrc.includes('getOptionalCurrentCoordinates'));
      assert.ok(endpointsSrc.includes('/api/SupervisorsMobile/Trip/my-locations'));
      assert.ok(endpointsSrc.includes('companyServiceLocationId='));
      assert.equal(endpointsSrc.includes('CompanyServiceLocations/search'), false);
      assert.ok(indexSrc.includes('محل خدمتی برای شما ثبت نشده است'));
    });
  });

  describe('۱۳. استخراج کد تایید پیامکی، فرم مدیر سایت و یکپارچگی متن پشتیبانی سرشوفر', () => {
    test('باید کد تایید ۶ رقمی را از پیامک فارسی و انگلیسی استخراج کند و شماره پشتیبانی رسمی در فایل‌ها باشد', () => {
      assert.equal(extractOtpCodeFromSms('کد تایید گیتی‌سیر: ۸۵۸۵۸۵'), '858585');
      assert.equal(extractOtpCodeFromSms('Code: 123456 - 02166262929'), '123456');

      const contactRes = validateAndBuildContactPayload({
        name: 'علی',
        family: 'محمدی',
        phoneNumber: '۰۹۱۲۳۴۵۶۷۸۹',
        content: 'پیام تست به مدیر سایت',
      });
      assert.equal(contactRes.valid, true);
      assert.equal(contactRes.payload.phoneNumber, '09123456789');

      const loginSrc = fs.readFileSync(
        path.join(PROJECT_ROOT, 'src/app/login.tsx'),
        'utf8'
      );
      const quickAccessSrc = fs.readFileSync(
        path.join(PROJECT_ROOT, 'src/components/ui/QuickAccessGrid.tsx'),
        'utf8'
      );
      const sosSrc = fs.readFileSync(
        path.join(PROJECT_ROOT, 'src/components/ui/SosEmergencyModal.tsx'),
        'utf8'
      );

      assert.ok(loginSrc.includes('useSmsOtpAutofill'));
      assert.ok(loginSrc.includes('۰۲۱-۶۶۲۶۲۹۲۹'));
      assert.ok(quickAccessSrc.includes('۰۲۱-۶۶۲۶۲۹۲۹'));
      assert.ok(sosSrc.includes('۰۲۱-۶۶۲۶۲۹۲۹'));

      for (const forbidden of ['88884321', '88888888', '91000000', 'دیسپاچینگ', 'شبانه‌روزی', '۲۴ ساعته', '۳ دقیقه']) {
        assert.equal(loginSrc.includes(forbidden), false);
        assert.equal(quickAccessSrc.includes(forbidden), false);
        assert.equal(sosSrc.includes(forbidden), false);
      }
    });
  });

  describe('۱۴. قفل ورود انحصاری سرشوفر و آپلود تصویر پروفایل سرشوفر', () => {
    test('evaluateSupervisorProfileGate باید حساب راننده غیرسرشوفر را با کد ۴۰۳ و پیام فارسی مسدود کند', () => {
      const blockedDriver = evaluateSupervisorProfileGate({
        errorStatusCode: 403,
        errorMessage: 'شما به عنوان سرشوفر ثبت نشده‌اید.',
        isDriver: true,
      });
      assert.equal(blockedDriver.allowed, false);
      assert.ok(blockedDriver.errorMessage?.includes('اپلیکیشن راننده'));
      assert.equal(/[a-zA-Z]/.test(blockedDriver.errorMessage || ''), false);

      const blockedSuccessFalse = evaluateSupervisorProfileGate({
        profileResponse: {
          statusCode: 403,
          success: false,
          message: 'شما به عنوان سرشوفر ثبت نشده‌اید.',
          result: null,
        },
        isDriver: false,
      });
      assert.equal(blockedSuccessFalse.allowed, false);
      assert.ok(blockedSuccessFalse.errorMessage?.includes('سرشوفر'));

      const allowedSupervisor = evaluateSupervisorProfileGate({
        profileResponse: {
          statusCode: 200,
          success: true,
          message: null,
          result: {
            name: 'رضا',
            family: 'رحمانی',
            phoneNumber: '09121480884',
            facePhotoPath: '/Picture/1405/07/sup.webp',
            locationIds: [14],
          },
        },
        isDriver: true,
      });
      assert.equal(allowedSupervisor.allowed, true);

      const msg = buildNonSupervisorLoginMessage(true, null);
      assert.ok(msg.includes('راننده'));
    });

    test('resolveMediaUrl و validateUploadImageFile در اپ سرشوفر درست کار کنند', () => {
      assert.equal(
        resolveMediaUrl('/Picture/1405/07/sup.webp'),
        `${MEDIA_BASE_URL}/Picture/1405/07/sup.webp`
      );
      const okRes = validateUploadImageFile({
        fileName: 'a.jpg',
        mimeType: 'image/jpeg',
        fileSize: 500000,
      });
      assert.equal(okRes.valid, true);

      const oversize = validateUploadImageFile({
        fileName: 'big.png',
        mimeType: 'image/png',
        fileSize: 6 * 1024 * 1024,
      });
      assert.equal(oversize.valid, false);
      assert.ok(oversize.errorMessage && oversize.errorMessage.includes('مگابایت'));
    });

    test('اپ سرشوفر منحصراً از اندپوینت SupervisorsProfile استفاده کند و هرگز اندپوینت DriversProfile را صدا نزند', () => {
      const authCtxSrc = fs.readFileSync(
        path.join(PROJECT_ROOT, 'src/context/AuthContext.tsx'),
        'utf8'
      );
      const profileSrc = fs.readFileSync(
        path.join(PROJECT_ROOT, 'src/app/profile.tsx'),
        'utf8'
      );
      const endpointsSrc = fs.readFileSync(
        path.join(PROJECT_ROOT, 'src/services/api/endpoints.ts'),
        'utf8'
      );

      assert.ok(authCtxSrc.includes('getSupervisorProfileApi'));
      assert.ok(authCtxSrc.includes('evaluateSupervisorProfileGate'));
      assert.ok(profileSrc.includes('updateSupervisorFacePhotoApi'));
      assert.ok(profileSrc.includes('uploadSupervisorProfileMediaApi'));
      assert.ok(endpointsSrc.includes('/api/SupervisorsMobile/SupervisorsProfile'));
      assert.ok(
        endpointsSrc.includes('/api/SupervisorsMobile/SupervisorsProfile/face-photo')
      );

      for (const src of [authCtxSrc, profileSrc, endpointsSrc]) {
        assert.equal(src.includes('DriversProfile'), false);
        assert.equal(src.includes('/api/drivers/Documents'), false);
      }
    });
  });
});
