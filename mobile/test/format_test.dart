import 'package:flutter_test/flutter_test.dart';
import 'package:nivara/api.dart';

void main() {
  test('formats listing prices returned by the API', () {
    expect(money('4500000.00'), '₹45 Lac');
    expect(money('12500000'), '₹1.25 Cr');
    expect(money('28500'), '₹28,500');
    expect(money(null), 'Price on request');
  });

  test('uses Indian digit grouping', () {
    expect(indian(999), '999');
    expect(indian(1420), '1,420');
    expect(indian(123456), '1,23,456');
    expect(indian(12345678), '1,23,45,678');
  });

  test('price per square foot and area labels', () {
    expect(perSqft('7250000', '1420'), '₹5,106 / sq ft');
    expect(perSqft('7250000', null), isNull);
    expect(perSqft('0', '1420'), isNull);
    expect(areaText('1420', 'sq ft'), '1,420 sq ft');
    expect(areaText(null), '');
  });

  test('relative and absolute dates', () {
    final now = DateTime.utc(2026, 12, 14, 12);
    expect(timeAgo('2026-12-14T08:00:00Z', now), 'Today');
    expect(timeAgo('2026-12-13T08:00:00Z', now), 'Yesterday');
    expect(timeAgo('2026-12-11T08:00:00Z', now), '3 days ago');
    expect(timeAgo('2026-11-30T08:00:00Z', now), '2 weeks ago');
    expect(shortDate('2026-12-13T20:00:00Z'), '14 Dec 2026');
    expect(capitalised('UNDER_CONSTRUCTION'), 'Under construction');
  });

  test('resolves seeded property photographs against the API origin', () {
    expect(
      photoUrl('/photos/plot.jpg'),
      '${Uri.parse(apiBase).origin}/photos/plot.jpg',
    );
    expect(
      photoUrl('https://cdn.example.test/house.jpg'),
      'https://cdn.example.test/house.jpg',
    );
  });

  test('emulator builds send the host machine origin for sign-in', () {
    // Debug test builds default to http://10.0.2.2:3000.
    expect(apiBase, 'http://10.0.2.2:3000');
    expect(requestOrigin, 'http://localhost:3000');
    expect(configurationProblem, isNull);
    expect(isLocalHost('10.0.2.2'), isTrue);
    expect(isLocalHost('api.nivara.in'), isFalse);
  });
}
