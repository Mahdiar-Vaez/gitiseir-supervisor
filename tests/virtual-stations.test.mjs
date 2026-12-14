import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { buildVirtualBoardProgress } from '../src/utils/virtual-stations.ts';
import { extractPersianStreetDescription } from '../src/services/location/reverse-geocode.ts';

describe('ایستگاه اول و دوم مجازی در اپلیکیشن سرشوفر', () => {
  test('وقتی ایستگاه واقعی در سرور تعریف شده باشد، پیشرفت واقعی بدون تغییر برمی‌گردد', () => {
    const realProgress = {
      totalStations: 3,
      visitedStations: 1,
      remainingStations: 2,
      progressPercent: 33,
      stations: [
        {
          tripStationId: 10,
          stationId: 5,
          stationTitle: 'ایستگاه واقعی ۱',
          stopOrder: 1,
          isVisited: true,
          visitedAt: '2026-12-14T06:10:00Z',
          actualLatitude: 35.7,
          actualLongitude: 51.4,
        },
      ],
      nextStationId: 6,
      nextStationTitle: 'ایستگاه واقعی ۲',
      nextStopOrder: 2,
    };

    const out = buildVirtualBoardProgress({
      realProgress,
      executionStatus: 1,
      startedAtUtc: '2026-12-14T06:00:00Z',
      startLatitude: 35.79,
      startLongitude: 51.45,
    });
    assert.strictEqual(out, realProgress);
  });

  test('قبل از شروع یا در وضعیت غیبت/لغو نباید ایستگاه مجازی بسازد', () => {
    assert.equal(
      buildVirtualBoardProgress({
        realProgress: null,
        executionStatus: 0,
        startedAtUtc: null,
      }),
      null
    );
    assert.equal(
      buildVirtualBoardProgress({
        realProgress: null,
        executionStatus: 4,
        startedAtUtc: '2026-12-14T06:00:00Z',
      }),
      null
    );
  });

  test('پس از شروع (۵۰٪) و پس از پایان (۱۰۰٪) باید ایستگاه اول و دوم با نام خیابان ساخته شوند', () => {
    const started = buildVirtualBoardProgress({
      realProgress: null,
      executionStatus: 1,
      startedAtUtc: '2026-12-14T06:00:00Z',
      startLatitude: 35.792,
      startLongitude: 51.453,
      startAddress: 'خیابان چیذری',
    });
    assert.ok(started);
    assert.equal(started.totalStations, 2);
    assert.equal(started.visitedStations, 1);
    assert.equal(started.progressPercent, 50);
    assert.equal(started.nextStationTitle, 'ایستگاه دوم');
    assert.equal(started.stations[0].stationTitle, 'ایستگاه اول');
    assert.equal(started.stations[0].description, 'خیابان چیذری');
    assert.equal(started.stations[0].isVisited, true);
    assert.equal(started.stations[1].stationTitle, 'ایستگاه دوم');
    assert.equal(started.stations[1].isVisited, false);

    const ended = buildVirtualBoardProgress({
      realProgress: null,
      executionStatus: 3,
      startedAtUtc: '2026-12-14T06:00:00Z',
      endedAtUtc: '2026-12-14T07:10:00Z',
      startLatitude: 35.792,
      startLongitude: 51.453,
      endLatitude: 35.757,
      endLongitude: 51.41,
      startAddress: 'خیابان چیذری',
      endAddress: 'میدان ونک',
    });
    assert.ok(ended);
    assert.equal(ended.visitedStations, 2);
    assert.equal(ended.remainingStations, 0);
    assert.equal(ended.progressPercent, 100);
    assert.equal(ended.stations[1].description, 'میدان ونک');
    assert.equal(ended.stations[1].isVisited, true);
  });

  test('extractPersianStreetDescription باید خیابان و محله فارسی را دقیق استخراج کند', () => {
    assert.equal(
      extractPersianStreetDescription({
        route_name: 'بلوار شهید رستمی',
        neighbourhood: 'کوی امیر',
      }),
      'بلوار شهید رستمی، کوی امیر'
    );
  });
});
