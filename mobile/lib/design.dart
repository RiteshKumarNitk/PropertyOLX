import 'package:flutter/material.dart';

const plum = Color(0xff251a34);
const ink = Color(0xff271e31);
const muted = Color(0xff66566f);
const line = Color(0xffe6dce9);
const wash = Color(0xffeee7f1);
const canvas = Color(0xfffaf8f4);
const accent = Color(0xffe0fa87);
const demoTone = Color(0xff674783);
const plumRaised = Color(0xff3b2c4c);

const villaArtwork = 'assets/villa-deck.jpg';
const interiorArtwork = 'assets/living-sofa.jpg';

class EditorialTitle extends StatelessWidget {
  const EditorialTitle(
    this.title, {
    super.key,
    this.emphasis,
    this.light = false,
  });

  final String title;
  final String? emphasis;
  final bool light;

  @override
  Widget build(BuildContext context) => Text.rich(
    TextSpan(
      text: title,
      children: [
        if (emphasis != null)
          TextSpan(
            text: emphasis,
            style: TextStyle(
              color: light ? accent : demoTone,
              fontStyle: FontStyle.italic,
            ),
          ),
      ],
    ),
    style: TextStyle(
      fontFamily: 'Georgia',
      fontFamilyFallback: const ['serif'],
      fontSize: 38,
      height: 1.04,
      letterSpacing: -1.2,
      color: light ? canvas : plum,
    ),
  );
}

class PlumPanel extends StatelessWidget {
  const PlumPanel({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) => Container(
    width: double.infinity,
    padding: const EdgeInsets.all(18),
    decoration: BoxDecoration(
      color: plum,
      borderRadius: BorderRadius.circular(22),
    ),
    child: DefaultTextStyle.merge(
      style: const TextStyle(color: canvas),
      child: child,
    ),
  );
}

class ImageBackdrop extends StatelessWidget {
  const ImageBackdrop({super.key, required this.asset, required this.child});

  final String asset;
  final Widget child;

  @override
  Widget build(BuildContext context) => Stack(
    fit: StackFit.expand,
    children: [
      Image.asset(asset, fit: BoxFit.cover, excludeFromSemantics: true),
      const DecoratedBox(
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [Color(0x55251a34), Color(0x60251a34), plum],
            stops: [0, .35, 1],
          ),
        ),
      ),
      child,
    ],
  );
}
