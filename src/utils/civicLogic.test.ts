import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDashboardMetrics,
  filterComplaints,
  geoToMapPercent,
  mapCategoryToDefaultDepartment,
  sanitizePublicComplaint,
  validateComplaintInput,
} from './civicLogic';
import { DEMO_COMPLAINTS } from '../data/demoSeed';

test('computeDashboardMetrics totals statuses and resolution rate accurately', () => {
  const metrics = computeDashboardMetrics(DEMO_COMPLAINTS);
  assert.equal(metrics.total, DEMO_COMPLAINTS.length);
  assert.equal(metrics.pending + metrics.inProgress + metrics.resolved, metrics.total);
  assert.equal(metrics.pending, 2);
  assert.equal(metrics.inProgress, 3);
  assert.equal(metrics.resolved, 3);
  assert.equal(metrics.resolutionRate, Math.round((3 / 8) * 100));
  assert.equal(metrics.criticalOpen, 2);
});

test('filterComplaints filters by status, department, urgency, ward, and search query', () => {
  const pendingSanitation = filterComplaints(DEMO_COMPLAINTS, {
    status: 'Pending',
    department: 'Sanitation & Solid Waste',
    urgency: 'All',
    ward: 'All',
    searchQuery: '',
  });
  assert.equal(pendingSanitation.length, 1);
  assert.equal(pendingSanitation[0].trackingCode, 'CF-2026-1039');

  const searchResult = filterComplaints(DEMO_COMPLAINTS, {
    status: 'All',
    department: 'All',
    urgency: 'All',
    ward: 'All',
    searchQuery: 'Crosswalk',
  });
  assert.equal(searchResult.length, 1);
  assert.equal(searchResult[0].trackingCode, 'CF-2026-1042');
});

test('validateComplaintInput rejects invalid/empty fields and accepts valid blueprint payloads', () => {
  const invalid = validateComplaintInput({
    title: 'ab',
    description: 'short',
    category: 'Unknown',
    department: 'Roads & Civil Works',
    urgency: 'High',
    ward: '',
    locationLabel: 'a',
    imageUrl: '',
    lat: 200,
    lng: -122.4,
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.length >= 5);

  const valid = validateComplaintInput({
    title: 'Collapsed curb drain on Pine Street',
    description: 'Storm drain grate is sunken by 4 inches creating a hazard for cyclists and pedestrians.',
    category: 'Drainage & Flooding',
    department: 'Stormwater & Drainage',
    urgency: 'High',
    ward: 'Ward 2 - Northbridge Transit Corridor',
    locationLabel: 'Pine St & 3rd Ave',
    imageUrl: '/api/uploads/sample-123.jpg',
    lat: 37.79,
    lng: -122.42,
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, []);
});

test('sanitizePublicComplaint strips all citizen PII fields', () => {
  const raw = {
    id: 'cmp-1',
    title: 'Broken street lamp',
    reporterName: 'Jane Citizen',
    reporterEmail: 'jane@example.com',
    citizenEmail: 'jane@example.com',
    phone: '555-0199',
    contactNote: 'Call after 5pm',
    status: 'Pending',
  };
  const sanitized = sanitizePublicComplaint(raw) as Record<string, unknown>;
  assert.equal(sanitized.id, 'cmp-1');
  assert.equal('reporterName' in sanitized, false);
  assert.equal('reporterEmail' in sanitized, false);
  assert.equal('citizenEmail' in sanitized, false);
  assert.equal('phone' in sanitized, false);
  assert.equal('contactNote' in sanitized, false);
});

test('mapCategoryToDefaultDepartment maps all 6 civic categories deterministically', () => {
  assert.equal(mapCategoryToDefaultDepartment('Garbage & Sanitation'), 'Sanitation & Solid Waste');
  assert.equal(mapCategoryToDefaultDepartment('Road & Pothole'), 'Roads & Civil Works');
  assert.equal(mapCategoryToDefaultDepartment('Water Leakage'), 'Water Supply & Sewerage');
  assert.equal(mapCategoryToDefaultDepartment('Drainage & Flooding'), 'Stormwater & Drainage');
  assert.equal(mapCategoryToDefaultDepartment('Streetlight & Electrical'), 'Street Lighting & Power');
  assert.equal(mapCategoryToDefaultDepartment('Public Infrastructure'), 'Municipal Engineering');
});

test('geoToMapPercent bounds city coordinates inside map canvas safe margins', () => {
  const center = geoToMapPercent(37.77, -122.42);
  assert.ok(center.x >= 8 && center.x <= 92);
  assert.ok(center.y >= 10 && center.y <= 90);
});
