import 'package:flutter_test/flutter_test.dart';
import 'package:nivara/api.dart';

void main() {
  test('formats listing prices returned by the API', () {
    expect(money('4500000.00'), '₹45 Lac');
    expect(money('12500000'), '₹1.25 Cr');
    expect(money(null), 'Price on request');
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
}
