import 'dart:async';

import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:share_plus/share_plus.dart';
import 'package:url_launcher/url_launcher.dart';

import 'api.dart';
import 'design.dart';
import 'main.dart';

final feed = FutureProvider.family<dynamic, String>(
  (ref, path) => ref.watch(apiProvider).get(path),
);
String propertyRoute(RowData p) => '/property/${p['slug']}';
String place(RowData p) => [
  p['locality']?['name'],
  p['locality']?['city']?['name'],
].whereType<String>().join(', ');
List<String> pictures(RowData p) =>
    rows(p['images'] ?? []).map((i) => i['url'] as String).toList();
Future<void> runAction(
  BuildContext context,
  Future<void> Function() action,
) async {
  try {
    await action();
  } catch (e) {
    if (context.mounted) {
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(errorMessage(e))));
    }
  }
}

/// A list with pull-to-refresh that also works when its content is shorter than the screen.
class RefreshList extends StatelessWidget {
  const RefreshList({
    super.key,
    required this.onRefresh,
    this.padding,
    required this.children,
  });
  final Future<void> Function() onRefresh;
  final EdgeInsetsGeometry? padding;
  final List<Widget> children;
  @override
  Widget build(BuildContext context) => RefreshIndicator(
    onRefresh: onRefresh,
    child: ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: padding,
      children: children,
    ),
  );
}

class MarketImage extends StatelessWidget {
  const MarketImage(this.path, {super.key, this.height, this.width});
  final String path;
  final double? height, width;
  @override
  Widget build(BuildContext context) => CachedNetworkImage(
    imageUrl: photoUrl(path),
    fit: BoxFit.cover,
    height: height,
    width: width,
    placeholder: (context, url) => ColoredBox(
      color: const Color(0xffedf2f0),
      child: SizedBox(height: height, width: width),
    ),
    errorWidget: (context, url, error) => SizedBox(
      height: height,
      width: width,
      child: const Center(child: Icon(Icons.apartment)),
    ),
  );
}

/// A small rounded label, matching the website's pills.
class Tag extends StatelessWidget {
  const Tag(
    this.text, {
    super.key,
    this.color = plum,
    this.background = const Color(0xffeee7f1),
  });
  final String text;
  final Color color, background;
  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
    decoration: BoxDecoration(
      color: background,
      borderRadius: BorderRadius.circular(4),
    ),
    child: Text(
      text,
      style: TextStyle(color: color, fontSize: 11, fontWeight: FontWeight.w700),
    ),
  );
}

const featuredTag = Tag(
  'Featured',
  color: Color(0xff2b1d00),
  background: accent,
);
const demoTag = Tag('Demo', color: demoTone, background: Color(0xfff1ecf9));

void toggleCompare(BuildContext context, WidgetRef ref, RowData property) {
  if (!ref.read(compareProvider.notifier).toggle(property)) {
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text(
          'You can compare up to three properties. Remove one first.',
        ),
      ),
    );
  }
}

Future<void> toggleSaved(
  BuildContext context,
  WidgetRef ref,
  RowData property,
  bool saved,
) async {
  if (!(ref.read(sessionProvider).value ?? false)) {
    openLogin(context);
    return;
  }
  await runAction(context, () async {
    await ref
        .read(apiProvider)
        .call('favourites/${property['id']}', saved ? 'DELETE' : 'PUT');
    ref.invalidate(feed('favourites'));
  });
}

class PropertyTile extends ConsumerWidget {
  const PropertyTile(this.property, {super.key, this.saved = false});
  final RowData property;
  final bool saved;
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final p = property;
    final pics = pictures(p);
    final signed = ref.watch(sessionProvider).value ?? false;
    final bookmarks = signed ? ref.watch(feed('favourites')).value : null;
    final isSaved = bookmarks is List
        ? rows(bookmarks).any((x) => x['id'] == p['id'])
        : saved;
    final comparing = ref
        .watch(compareProvider)
        .any((x) => x['slug'] == p['slug']);
    final rent = p['purpose'] == 'RENT';
    final rate = rent ? '/ month' : perSqft(p['price'], p['squareFeet']);
    final facts = <(IconData, String)>[
      if (p['bhk'] != null)
        (Icons.bed_outlined, '${p['bhk']} BHK')
      else if (p['category']?['name'] is String)
        (Icons.apartment_outlined, p['category']['name']),
      if (p['area'] != null)
        (Icons.straighten, areaText(p['area'], p['areaUnit']?['name'])),
      if (p['furnishing']?['name'] is String)
        (Icons.chair_outlined, p['furnishing']['name']),
    ];
    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () => context.push(propertyRoute(p)),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            AspectRatio(
              aspectRatio: 16 / 10,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  MarketImage(pics.firstOrNull ?? '/photos/house.jpg'),
                  Positioned(
                    left: 10,
                    top: 10,
                    child: Row(
                      spacing: 5,
                      children: [
                        if (p['featured'] == true) featuredTag,
                        if (p['demo'] == true) demoTag,
                      ],
                    ),
                  ),
                  Positioned(
                    right: 8,
                    top: 8,
                    child: Material(
                      color: Colors.white,
                      shape: const CircleBorder(),
                      elevation: 1,
                      child: IconButton(
                        visualDensity: VisualDensity.compact,
                        tooltip: isSaved
                            ? 'Remove from saved'
                            : 'Save property',
                        onPressed: () => toggleSaved(context, ref, p, isSaved),
                        icon: Icon(
                          isSaved ? Icons.favorite : Icons.favorite_border,
                          color: isSaved ? const Color(0xffb3261e) : ink,
                          size: 20,
                        ),
                      ),
                    ),
                  ),
                  if (pics.length > 1)
                    Positioned(
                      left: 8,
                      bottom: 8,
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 6,
                          vertical: 2,
                        ),
                        decoration: BoxDecoration(
                          color: const Color(0xb30b1620),
                          borderRadius: BorderRadius.circular(4),
                        ),
                        child: Row(
                          spacing: 3,
                          children: [
                            const Icon(
                              Icons.photo_camera_outlined,
                              size: 12,
                              color: Colors.white,
                            ),
                            Text(
                              '${pics.length}',
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 11,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(12, 10, 12, 8),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                spacing: 3,
                children: [
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.baseline,
                    textBaseline: TextBaseline.alphabetic,
                    spacing: 6,
                    children: [
                      Text(
                        money(p['price']),
                        style: const TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.w800,
                          color: ink,
                        ),
                      ),
                      if (rate != null)
                        Text(
                          rate,
                          style: const TextStyle(fontSize: 12, color: muted),
                        ),
                    ],
                  ),
                  Text(
                    '${p['title'] ?? 'Property'}',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w600,
                      color: ink,
                    ),
                  ),
                  Row(
                    spacing: 3,
                    children: [
                      const Icon(Icons.place_outlined, size: 14, color: muted),
                      Expanded(
                        child: Text(
                          place(p),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(color: muted, fontSize: 13),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Wrap(
                    spacing: 12,
                    runSpacing: 4,
                    children: facts
                        .map(
                          (f) => Row(
                            mainAxisSize: MainAxisSize.min,
                            spacing: 4,
                            children: [
                              Icon(f.$1, size: 15, color: muted),
                              Text(
                                f.$2,
                                style: const TextStyle(
                                  fontSize: 12.5,
                                  color: Color(0xff334150),
                                ),
                              ),
                            ],
                          ),
                        )
                        .toList(),
                  ),
                ],
              ),
            ),
            const Divider(height: 1),
            Padding(
              padding: const EdgeInsets.only(left: 12, right: 4),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      [
                        capitalised(p['listedBy']),
                        timeAgo(p['publishedAt']),
                      ].where((s) => s.isNotEmpty).join(' · '),
                      style: const TextStyle(color: muted, fontSize: 12),
                    ),
                  ),
                  TextButton.icon(
                    onPressed: () => toggleCompare(context, ref, p),
                    icon: Icon(
                      comparing ? Icons.check_box : Icons.view_column_outlined,
                      size: 17,
                    ),
                    label: Text(comparing ? 'Comparing' : 'Compare'),
                    style: TextButton.styleFrom(
                      foregroundColor: comparing
                          ? const Color(0xff1d7048)
                          : const Color(0xff674783),
                      visualDensity: VisualDensity.compact,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Shown above the bottom navigation while properties are picked for comparison.
class CompareBar extends ConsumerWidget {
  const CompareBar({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final picks = ref.watch(compareProvider);
    if (picks.isEmpty) return const SizedBox.shrink();
    return Material(
      color: Colors.white,
      elevation: 3,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 8, 8, 8),
        child: Row(
          children: [
            const Icon(Icons.view_column_outlined, color: plum),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    '${picks.length} of ${CompareList.limit} selected',
                    style: const TextStyle(
                      fontWeight: FontWeight.w700,
                      color: ink,
                    ),
                  ),
                  Text(
                    picks.length == 1
                        ? 'Add one more to compare'
                        : 'Compare your shortlist',
                    style: const TextStyle(color: muted, fontSize: 12),
                  ),
                ],
              ),
            ),
            TextButton(
              onPressed: () => ref.read(compareProvider.notifier).clear(),
              child: const Text('Clear'),
            ),
            FilledButton(
              onPressed: picks.length < 2
                  ? null
                  : () => context.push('/compare'),
              child: const Text('Compare'),
            ),
          ],
        ),
      ),
    );
  }
}

class CompareScreen extends ConsumerWidget {
  const CompareScreen({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final picks = ref.watch(compareProvider);
    final loaded = picks
        .map((p) => ref.watch(feed('properties/${p['slug']}')))
        .toList();
    Widget body;
    if (picks.isEmpty) {
      body = Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            spacing: 10,
            children: [
              const Text(
                'Nothing to compare yet',
                style: TextStyle(fontWeight: FontWeight.w700, fontSize: 16),
              ),
              const Text(
                'Tap “Compare” on up to three listings to see them side by side.',
                textAlign: TextAlign.center,
                style: TextStyle(color: muted),
              ),
              FilledButton(
                onPressed: () => context.go('/explore'),
                child: const Text('Browse properties'),
              ),
            ],
          ),
        ),
      );
    } else if (loaded.any((v) => v.isLoading)) {
      body = const Center(child: CircularProgressIndicator());
    } else {
      final items = <RowData>[];
      // A listing that is no longer public (sold, unpublished) is skipped.
      for (final value in loaded) {
        if (value.hasValue && value.value is Map) {
          items.add(Map<String, dynamic>.from(value.value as Map));
        }
      }
      double? number(Object? v) => double.tryParse('${v ?? ''}');
      double? lowest(List<double?> v) => v.whereType<double>().isEmpty
          ? null
          : v.whereType<double>().reduce((a, b) => a < b ? a : b);
      double? highest(List<double?> v) => v.whereType<double>().isEmpty
          ? null
          : v.whereType<double>().reduce((a, b) => a > b ? a : b);
      final prices = items.map((p) => number(p['price'])).toList();
      final rates = items
          .map(
            (p) => p['purpose'] == 'RENT'
                ? null
                : (number(p['price']) ?? 0) /
                      (number(p['squareFeet']) ?? double.infinity),
          )
          .map((v) => v == 0 ? null : v)
          .toList();
      final areas = items.map((p) => number(p['squareFeet'])).toList();
      final best = (lowest(prices), lowest(rates), highest(areas));
      final rowsData = <(String, List<String>, int?)>[
        (
          'Price',
          items
              .map(
                (p) =>
                    money(p['price']) +
                    (p['purpose'] == 'RENT' ? ' / month' : ''),
              )
              .toList(),
          0,
        ),
        ('Location', items.map((p) => place(p)).toList(), null),
        (
          'Property type',
          items.map((p) => '${p['category']?['name'] ?? '—'}').toList(),
          null,
        ),
        (
          'Configuration',
          items.map((p) => p['bhk'] == null ? '—' : '${p['bhk']} BHK').toList(),
          null,
        ),
        (
          'Price per sq ft',
          items
              .map(
                (p) => p['purpose'] == 'RENT'
                    ? '—'
                    : (perSqft(p['price'], p['squareFeet']) ?? '—'),
              )
              .toList(),
          1,
        ),
        (
          'Carpet area',
          items
              .map((p) => areaText(p['area'], p['areaUnit']?['name']))
              .toList(),
          2,
        ),
        (
          'Bathrooms',
          items.map((p) => '${p['bathrooms'] ?? '—'}').toList(),
          null,
        ),
        (
          'Facing',
          items.map((p) => '${p['facing']?['name'] ?? '—'}').toList(),
          null,
        ),
        (
          'Furnishing',
          items.map((p) => '${p['furnishing']?['name'] ?? '—'}').toList(),
          null,
        ),
        (
          'Construction',
          items
              .map(
                (p) => p['construction'] == 'UNDER_CONSTRUCTION'
                    ? 'Under construction'
                    : 'Ready to move',
              )
              .toList(),
          null,
        ),
        (
          'Listed by',
          items.map((p) => capitalised(p['listedBy'])).toList(),
          null,
        ),
        (
          'Maintenance',
          items
              .map(
                (p) => p['maintenance'] == null
                    ? '—'
                    : '${money(p['maintenance'])} / month',
              )
              .toList(),
          null,
        ),
        ('Parking', items.map((p) => '${p['parking'] ?? '—'}').toList(), null),
        (
          'Amenities',
          items
              .map(
                (p) =>
                    rows(p['amenities'] ?? [])
                        .map((a) => a['amenity']['name'])
                        .join(', '),
              )
              .toList(),
          null,
        ),
      ];
      bool isBest(int? kind, int column) {
        if (kind == null || items.length < 2) return false;
        final value = [prices, rates, areas][kind][column];
        return value != null && value == [best.$1, best.$2, best.$3][kind];
      }

      const labelWidth = 116.0, columnWidth = 176.0;
      body = SingleChildScrollView(
        padding: const EdgeInsets.all(12),
        child: SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: DecoratedBox(
            decoration: BoxDecoration(
              border: Border.all(color: line),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const SizedBox(width: labelWidth),
                    for (final p in items)
                      SizedBox(
                        width: columnWidth,
                        child: Padding(
                          padding: const EdgeInsets.all(8),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            spacing: 6,
                            children: [
                              ClipRRect(
                                borderRadius: BorderRadius.circular(6),
                                child: MarketImage(
                                  pictures(p).firstOrNull ??
                                      '/photos/house.jpg',
                                  height: 96,
                                  width: columnWidth,
                                ),
                              ),
                              Row(
                                children: [
                                  Expanded(
                                    child: InkWell(
                                      onTap: () =>
                                          context.push(propertyRoute(p)),
                                      child: Text(
                                        '${p['title']}',
                                        maxLines: 2,
                                        overflow: TextOverflow.ellipsis,
                                        style: const TextStyle(
                                          fontWeight: FontWeight.w700,
                                        ),
                                      ),
                                    ),
                                  ),
                                  IconButton(
                                    visualDensity: VisualDensity.compact,
                                    tooltip: 'Remove from comparison',
                                    onPressed: () => ref
                                        .read(compareProvider.notifier)
                                        .toggle(p),
                                    icon: const Icon(Icons.close, size: 18),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                      ),
                  ],
                ),
                for (final (label, values, kind) in rowsData)
                  DecoratedBox(
                    decoration: const BoxDecoration(
                      border: Border(top: BorderSide(color: line)),
                    ),
                    child: IntrinsicHeight(
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Container(
                            width: labelWidth,
                            color: wash,
                            padding: const EdgeInsets.all(9),
                            child: Text(
                              label,
                              style: const TextStyle(
                                fontWeight: FontWeight.w600,
                                color: Color(0xff334150),
                                fontSize: 13,
                              ),
                            ),
                          ),
                          for (final (i, v) in values.indexed)
                            Container(
                              width: columnWidth,
                              padding: const EdgeInsets.all(9),
                              color: isBest(kind, i)
                                  ? const Color(0xffe7f4ec)
                                  : null,
                              child: Text.rich(
                                TextSpan(
                                  text: v.isEmpty ? '—' : v,
                                  children: [
                                    if (isBest(kind, i))
                                      TextSpan(
                                        text: kind == 2
                                            ? '  LARGEST'
                                            : '  LOWEST',
                                        style: const TextStyle(
                                          fontSize: 10,
                                          fontWeight: FontWeight.w800,
                                          color: Color(0xff1d7048),
                                        ),
                                      ),
                                  ],
                                ),
                                style: TextStyle(
                                  fontSize: 13,
                                  fontWeight: isBest(kind, i)
                                      ? FontWeight.w700
                                      : FontWeight.w400,
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
      );
    }
    return Scaffold(
      appBar: AppBar(title: const Text('Compare properties')),
      body: body,
    );
  }
}

class Home extends ConsumerStatefulWidget {
  const Home({super.key});
  @override
  ConsumerState<Home> createState() => _HomeState();
}

class _HomeState extends ConsumerState<Home> {
  String? city;
  String purpose = 'BUY';
  final query = TextEditingController();
  Timer? debounce;
  String suggestions = '';
  Map<String, String> get searchScope => purpose == 'COMMERCIAL'
      ? {'segment': 'COMMERCIAL'}
      : {'purpose': purpose};
  @override
  void dispose() {
    query.dispose();
    debounce?.cancel();
    super.dispose();
  }

  void explore([Map<String, String> extra = const {}]) {
    context.go(
      Uri(
        path: '/explore',
        queryParameters: {
          if (!extra.containsKey('purpose')) ...searchScope,
          'city': ?city,
          if (query.text.trim().isNotEmpty) 'q': query.text.trim(),
          ...extra,
        },
      ).toString(),
    );
  }

  @override
  Widget build(BuildContext context) {
    final master = ref.watch(mastersProvider);
    final user = ref.watch(sessionProvider).value ?? false;
    final view = user ? ref.watch(feed('views')).value : null;
    final featuredPath =
        'properties?featured=true&size=3${city == null ? '' : '&city=${Uri.encodeQueryComponent(city!)}'}';
    final spotlight = ref
        .watch(feed(featuredPath))
        .maybeWhen(
          data: (value) => rows(value['items']).firstOrNull,
          orElse: () => null,
        );
    return RefreshIndicator(
      onRefresh: () async {
        ref.invalidate(mastersProvider);
        ref.invalidate(feed);
        await ref.read(mastersProvider.future);
      },
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          master.when(
            loading: () => const LinearProgressIndicator(),
            error: (e, s) => Retry(
              message: errorMessage(e),
              retry: () => ref.invalidate(mastersProvider),
            ),
            data: (values) {
              final names = rows(values['cities'])
                  .map((c) => c['name'] as String)
                  .toSet()
                  .toList();
              final selected =
                  city ??
                  (names.contains('Jaipur') ? 'Jaipur' : names.firstOrNull);
              return Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                spacing: 14,
                children: [
                  Container(
                    padding: const EdgeInsets.fromLTRB(16, 18, 16, 16),
                    decoration: BoxDecoration(
                      color: plum,
                      borderRadius: BorderRadius.circular(22),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      spacing: 12,
                      children: [
                        Row(
                          spacing: 5,
                          children: [
                            const Icon(
                              Icons.location_on_outlined,
                              size: 16,
                              color: accent,
                            ),
                            Flexible(
                              child: Text(
                                selected ?? 'Jaipur',
                                style: const TextStyle(
                                  color: canvas,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                          ],
                        ),
                        const EditorialTitle(
                          'Find your\n',
                          emphasis: 'next home.',
                          light: true,
                        ),
                        Container(
                          padding: const EdgeInsets.all(10),
                          decoration: BoxDecoration(
                            color: canvas,
                            borderRadius: BorderRadius.circular(13),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            spacing: 10,
                            children: [
                              Wrap(
                                spacing: 6,
                                crossAxisAlignment: WrapCrossAlignment.center,
                                children: [
                                  for (final (value, label) in [
                                    ('BUY', 'Buy'),
                                    ('RENT', 'Rent'),
                                    ('COMMERCIAL', 'Commercial'),
                                  ])
                                    ChoiceChip(
                                      showCheckmark: false,
                                      label: Text(label),
                                      selected: purpose == value,
                                      selectedColor: accent,
                                      onSelected: (_) =>
                                          setState(() => purpose = value),
                                    ),
                                  TextButton(
                                    onPressed: () => context.go('/post'),
                                    child: const Text('Post property'),
                                  ),
                                ],
                              ),
                              Row(
                                spacing: 8,
                                children: [
                                  DropdownButton<String>(
                                    value: selected,
                                    underline: const SizedBox.shrink(),
                                    style: const TextStyle(
                                      color: ink,
                                      fontWeight: FontWeight.w700,
                                      fontSize: 14,
                                    ),
                                    items: names
                                        .map(
                                          (name) => DropdownMenuItem(
                                            value: name,
                                            child: Text(name),
                                          ),
                                        )
                                        .toList(),
                                    onChanged: (value) =>
                                        setState(() => city = value),
                                  ),
                                  Expanded(
                                    child: TextField(
                                      controller: query,
                                      textInputAction: TextInputAction.search,
                                      onSubmitted: (_) =>
                                          explore({'city': ?selected}),
                                      decoration: InputDecoration(
                                        hintText:
                                            'Locality, project or landmark',
                                        suffixIcon: IconButton(
                                          tooltip: 'Search',
                                          onPressed: () =>
                                              explore({'city': ?selected}),
                                          icon: const Icon(
                                            Icons.search,
                                            color: plum,
                                          ),
                                        ),
                                      ),
                                      onChanged: (value) {
                                        debounce?.cancel();
                                        debounce = Timer(
                                          const Duration(milliseconds: 320),
                                          () {
                                            if (mounted) {
                                              setState(
                                                () =>
                                                    suggestions = value.trim(),
                                              );
                                            }
                                          },
                                        );
                                      },
                                    ),
                                  ),
                                ],
                              ),
                              if (suggestions.length >= 2)
                                ref
                                    .watch(
                                      feed(
                                        Uri(
                                          path: 'properties',
                                          queryParameters: {
                                            'q': suggestions,
                                            ...searchScope,
                                            'city': ?selected,
                                            'size': '4',
                                          },
                                        ).toString(),
                                      ),
                                    )
                                    .when(
                                      data: (value) => Wrap(
                                        spacing: 6,
                                        children:
                                            <String>{
                                                  ...rows(values['localities'])
                                                      .map(
                                                        (l) =>
                                                            l['name'] as String,
                                                      )
                                                      .where(
                                                        (n) => n
                                                            .toLowerCase()
                                                            .contains(
                                                              suggestions
                                                                  .toLowerCase(),
                                                            ),
                                                      ),
                                                  ...rows(value['items'])
                                                      .expand(
                                                        (p) => [
                                                          p['project'],
                                                          p['locality']?['name'],
                                                        ],
                                                      )
                                                      .whereType<String>(),
                                                }
                                                .take(6)
                                                .map(
                                                  (name) => ActionChip(
                                                    avatar: const Icon(
                                                      Icons.place_outlined,
                                                      size: 16,
                                                    ),
                                                    label: Text(name),
                                                    onPressed: () => explore({
                                                      'q': name,
                                                      'city': ?selected,
                                                    }),
                                                  ),
                                                )
                                                .toList(),
                                      ),
                                      loading: () =>
                                          const LinearProgressIndicator(),
                                      error: (e, s) => const SizedBox.shrink(),
                                    ),
                            ],
                          ),
                        ),
                        if (spotlight != null)
                          _FeaturedCover(property: spotlight),
                      ],
                    ),
                  ),
                  const Text('Browse by property type', style: sectionTitle),
                  GridView.count(
                    crossAxisCount: 4,
                    shrinkWrap: true,
                    physics: const NeverScrollableScrollPhysics(),
                    mainAxisSpacing: 6,
                    crossAxisSpacing: 6,
                    childAspectRatio: .92,
                    children: rows(values['categories'])
                        .where((c) => categoryIcons.containsKey(c['name']))
                        .map(
                          (c) => InkWell(
                            borderRadius: BorderRadius.circular(8),
                            onTap: () => explore({
                              'category': c['id'],
                              'city': ?selected,
                            }),
                            child: Container(
                              padding: const EdgeInsets.all(6),
                              decoration: BoxDecoration(
                                border: Border.all(color: line),
                                borderRadius: BorderRadius.circular(8),
                              ),
                              child: Column(
                                mainAxisAlignment: MainAxisAlignment.center,
                                spacing: 6,
                                children: [
                                  Container(
                                    padding: const EdgeInsets.all(7),
                                    decoration: BoxDecoration(
                                      color: const Color(0xffeee7f1),
                                      borderRadius: BorderRadius.circular(6),
                                    ),
                                    child: Icon(
                                      categoryIcons[c['name']],
                                      color: plum,
                                      size: 20,
                                    ),
                                  ),
                                  Text(
                                    '${c['name']}',
                                    textAlign: TextAlign.center,
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      fontSize: 11.5,
                                      fontWeight: FontWeight.w600,
                                      height: 1.15,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        )
                        .toList(),
                  ),
                  const Text('Popular localities', style: sectionTitle),
                  Wrap(
                    spacing: 7,
                    children: rows(values['localities'])
                        .where(
                          (l) => rows(values['cities']).any(
                            (c) =>
                                c['id'] == l['cityId'] && c['name'] == selected,
                          ),
                        )
                        .map(
                          (l) => ActionChip(
                            label: Text(l['name']),
                            onPressed: () => explore({
                              'locality': l['name'],
                              'city': ?selected,
                            }),
                          ),
                        )
                        .toList(),
                  ),
                ],
              );
            },
          ),
          _HomeFeed(title: 'Featured properties', path: featuredPath),
          const SizedBox(height: 17),
          const Text('Buy within your budget', style: sectionTitle),
          Wrap(
            spacing: 8,
            children: [
              ActionChip(
                label: const Text('Under ₹50 Lac'),
                onPressed: () =>
                    explore({'purpose': 'BUY', 'maxPrice': '5000000'}),
              ),
              ActionChip(
                label: const Text('₹50 Lac – ₹1 Cr'),
                onPressed: () => explore({
                  'purpose': 'BUY',
                  'minPrice': '5000000',
                  'maxPrice': '10000000',
                }),
              ),
              ActionChip(
                label: const Text('₹1 Cr and above'),
                onPressed: () =>
                    explore({'purpose': 'BUY', 'minPrice': '10000000'}),
              ),
            ],
          ),
          _HomeFeed(
            title: 'Recently added',
            path:
                'properties?size=3${city == null ? '' : '&city=${Uri.encodeQueryComponent(city!)}'}',
          ),
          if (view is List && view.isNotEmpty) ...[
            const Text('Recently viewed', style: sectionTitle),
            ...rows(view)
                .take(3)
                .map(
                  (p) => ListTile(
                    title: Text(p['title'] ?? 'Property'),
                    subtitle: Text(place(p)),
                    onTap: () => context.push(propertyRoute(p)),
                  ),
                ),
            if (view.first['locality']?['name'] is String)
              _HomeFeed(
                title: 'More nearby',
                path:
                    'properties?size=3&locality=${Uri.encodeQueryComponent(view.first['locality']['name'])}',
              ),
          ],
          FilledButton.icon(
            onPressed: () => context.go('/post'),
            icon: const Icon(Icons.add),
            label: const Text('Post property for free'),
          ),
          ...?ref.watch(feed('banners')).value is List
              ? rows(ref.watch(feed('banners')).value).map(
                  (b) => ListTile(
                    leading: MarketImage(b['imageUrl'], width: 55, height: 45),
                    title: Text(b['title']),
                    trailing: const Icon(Icons.open_in_new),
                    onTap: () => runAction(context, () async {
                      if (!await launchUrl(
                        Uri.parse(photoUrl(b['href'])),
                        mode: LaunchMode.externalApplication,
                      )) {
                        throw Exception('Unable to open link.');
                      }
                    }),
                  ),
                )
              : null,
        ],
      ),
    );
  }
}

const sectionTitle = TextStyle(
  fontSize: 18,
  fontWeight: FontWeight.w700,
  color: ink,
);
const categoryIcons = <String, IconData>{
  'Flat / Apartment': Icons.apartment,
  'Independent House': Icons.house_outlined,
  'Villa': Icons.villa_outlined,
  'Residential Plot': Icons.landscape_outlined,
  'Office Space': Icons.business_center_outlined,
  'Shop / Showroom': Icons.storefront_outlined,
  'Warehouse': Icons.warehouse_outlined,
  'Studio Apartment': Icons.bed_outlined,
};

class _FeaturedCover extends StatelessWidget {
  const _FeaturedCover({required this.property});
  final RowData property;

  @override
  Widget build(BuildContext context) => ClipRRect(
    borderRadius: BorderRadius.circular(16),
    child: Material(
      child: InkWell(
        onTap: () => context.push(propertyRoute(property)),
        child: AspectRatio(
          aspectRatio: 1.27,
          child: Stack(
            fit: StackFit.expand,
            children: [
              MarketImage(
                pictures(property).firstOrNull ?? '/photos/house.jpg',
              ),
              const DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [Colors.transparent, Color(0xe6251a34)],
                    stops: [.42, 1],
                  ),
                ),
              ),
              const Positioned(left: 10, top: 10, child: featuredTag),
              if (property['demo'] == true)
                const Positioned(right: 10, top: 10, child: demoTag),
              Positioned(
                left: 12,
                right: 12,
                bottom: 12,
                child: Row(
                  spacing: 10,
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            place(property),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(color: canvas, fontSize: 12),
                          ),
                          Text(
                            '${property['title'] ?? 'Property'}',
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              color: canvas,
                              fontWeight: FontWeight.w800,
                              fontSize: 19,
                            ),
                          ),
                          Text(
                            money(property['price']),
                            maxLines: 1,
                            style: const TextStyle(
                              color: accent,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const CircleAvatar(
                      backgroundColor: accent,
                      foregroundColor: plum,
                      child: Icon(Icons.arrow_forward),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    ),
  );
}

class _HomeFeed extends ConsumerWidget {
  const _HomeFeed({required this.title, required this.path});
  final String title, path;
  @override
  Widget build(BuildContext context, WidgetRef ref) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 14),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(title, style: sectionTitle),
        const SizedBox(height: 4),
        ref
            .watch(feed(path))
            .when(
              data: (data) {
                final items = rows(data['items']);
                return items.isEmpty
                    ? const Padding(
                        padding: EdgeInsets.all(12),
                        child: Text('No listings here yet.'),
                      )
                    : Column(
                        children: items.map((p) => PropertyTile(p)).toList(),
                      );
              },
              loading: () => const LinearProgressIndicator(),
              error: (e, s) => Retry(
                message: errorMessage(e),
                retry: () => ref.invalidate(feed(path)),
              ),
            ),
      ],
    ),
  );
}

class Explore extends ConsumerStatefulWidget {
  const Explore({super.key, required this.initial});
  final Map<String, String> initial;
  @override
  ConsumerState<Explore> createState() => _ExploreState();
}

class _ExploreState extends ConsumerState<Explore> {
  late final filters = Map<String, String>.of(widget.initial);
  late final query = TextEditingController(text: filters['q']);
  Timer? debounce;
  int page = 1;
  @override
  void dispose() {
    debounce?.cancel();
    query.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final encoded = Uri(
      path: 'properties',
      queryParameters: {...filters, 'page': '$page'},
    ).toString();
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 9, 16, 4),
          child: Align(
            alignment: Alignment.centerLeft,
            child: EditorialTitle(
              'Explore ',
              emphasis: filters['city'] ?? 'properties',
            ),
          ),
        ),
        Padding(
          padding: const EdgeInsets.all(12),
          child: Row(
            children: [
              Expanded(
                child: TextField(
                  controller: query,
                  decoration: const InputDecoration(
                    prefixIcon: Icon(Icons.search),
                    labelText: 'Search locality or project',
                    fillColor: wash,
                  ),
                  onChanged: (value) {
                    debounce?.cancel();
                    debounce = Timer(const Duration(milliseconds: 380), () {
                      if (mounted) {
                        setState(() {
                          page = 1;
                          if (value.trim().isEmpty) {
                            filters.remove('q');
                          } else {
                            filters['q'] = value.trim();
                          }
                        });
                      }
                    });
                  },
                ),
              ),
              IconButton(
                tooltip: 'Save search',
                icon: const Icon(Icons.notifications_none),
                onPressed: () => saveSearch(context, ref, filters),
              ),
              IconButton(
                tooltip: 'Filters',
                icon: const Icon(Icons.tune),
                onPressed: () async {
                  final masters = ref.read(mastersProvider).value;
                  final next = await showModalBottomSheet<Map<String, String>>(
                    context: context,
                    isScrollControlled: true,
                    builder: (c) =>
                        FilterSheet(values: filters, master: masters ?? {}),
                  );
                  if (next != null && mounted) {
                    setState(() {
                      filters
                        ..clear()
                        ..addAll(next);
                      query.text = filters['q'] ?? '';
                      page = 1;
                    });
                  }
                },
              ),
            ],
          ),
        ),
        Expanded(
          child: ref
              .watch(feed(encoded))
              .when(
                loading: () => const Center(child: CircularProgressIndicator()),
                error: (e, s) => Retry(
                  message: errorMessage(e),
                  retry: () => ref.invalidate(feed(encoded)),
                ),
                data: (data) {
                  final items = rows(data['items']);
                  final total = data['total'] as int;
                  return RefreshList(
                    onRefresh: () => ref.refresh(feed(encoded).future),
                    padding: const EdgeInsets.fromLTRB(12, 0, 12, 12),
                    children: [
                      Padding(
                        padding: const EdgeInsets.symmetric(vertical: 8),
                        child: Text(
                          '$total properties',
                          style: const TextStyle(
                            fontWeight: FontWeight.w700,
                            color: muted,
                          ),
                        ),
                      ),
                      if (items.isEmpty)
                        const Padding(
                          padding: EdgeInsets.all(18),
                          child: Text(
                            'Try a different location or adjust your filters.',
                          ),
                        ),
                      ...items.map((p) => PropertyTile(p)),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          if (page > 1)
                            TextButton(
                              onPressed: () => setState(() => page--),
                              child: const Text('Previous'),
                            ),
                          if (page * (data['size'] as int) < total)
                            TextButton(
                              onPressed: () => setState(() => page++),
                              child: const Text('Next'),
                            ),
                        ],
                      ),
                    ],
                  );
                },
              ),
        ),
      ],
    );
  }
}

class FilterSheet extends StatefulWidget {
  const FilterSheet({super.key, required this.values, required this.master});
  final Map<String, String> values;
  final RowData master;
  @override
  State<FilterSheet> createState() => _FilterSheetState();
}

class _FilterSheetState extends State<FilterSheet> {
  late final values = Map<String, String>.of(widget.values);
  Iterable<DropdownMenuItem<String>> items(Map<String, String> source) => source
      .entries
      .map((e) => DropdownMenuItem(value: e.key, child: Text(e.value)));
  Map<String, String> options(String key, {bool nameIsKey = false}) => {
    for (final row in rows(widget.master[key] ?? []))
      (nameIsKey ? row['name'] : row['id']) as String: row['name'] as String,
  };
  Widget select(String key, String label, Map<String, String> source) =>
      DropdownButtonFormField<String>(
        initialValue: source.containsKey(values[key]) ? values[key] : '',
        decoration: InputDecoration(labelText: label),
        isExpanded: true,
        items: [
          const DropdownMenuItem(value: '', child: Text('Any')),
          ...items(source),
        ],
        onChanged: (v) => values[key] = v ?? '',
      );
  Widget field(String key, String label, {bool number = false}) =>
      TextFormField(
        initialValue: values[key],
        decoration: InputDecoration(labelText: label),
        keyboardType: number ? TextInputType.number : TextInputType.text,
        onChanged: (s) => values[key] = s.trim(),
      );
  @override
  Widget build(BuildContext context) => SafeArea(
    child: FractionallySizedBox(
      heightFactor: .85,
      child: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          Text(
            'Search filters',
            style: Theme.of(context).textTheme.headlineSmall,
          ),
          const SizedBox(height: 12),
          Column(
            spacing: 11,
            children: [
              select('purpose', 'Purpose', {'BUY': 'Buy', 'RENT': 'Rent'}),
              select('city', 'City', options('cities', nameIsKey: true)),
              field('locality', 'Locality'),
              select('segment', 'Segment', {
                'RESIDENTIAL': 'Residential',
                'COMMERCIAL': 'Commercial',
              }),
              select('category', 'Category', options('categories')),
              field('minPrice', 'Minimum price (₹)', number: true),
              field('maxPrice', 'Maximum price (₹)', number: true),
              field('bhk', 'BHK', number: true),
              field('minArea', 'Minimum area (sq ft)', number: true),
              field('maxArea', 'Maximum area (sq ft)', number: true),
              select('furnishing', 'Furnishing', options('furnishings')),
              select('construction', 'Construction', {
                'READY': 'Ready',
                'UNDER_CONSTRUCTION': 'Under construction',
              }),
              select('listedBy', 'Listed by', {
                'OWNER': 'Owner',
                'BROKER': 'Broker',
                'BUILDER': 'Builder',
              }),
              field('age', 'Maximum age (years)', number: true),
              select('availability', 'Availability', {
                'NOW': 'Now',
                'FUTURE': 'Future',
              }),
              select('sort', 'Sort', {
                'latest': 'Latest',
                'priceAsc': 'Lowest price',
                'priceDesc': 'Highest price',
                'areaAsc': 'Smallest area',
                'areaDesc': 'Largest area',
              }),
              Row(
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  TextButton(
                    onPressed: () => Navigator.pop(context, <String, String>{}),
                    child: const Text('Reset'),
                  ),
                  FilledButton(
                    onPressed: () {
                      values.removeWhere((key, value) => value.isEmpty);
                      Navigator.pop(context, values);
                    },
                    child: const Text('Apply filters'),
                  ),
                ],
              ),
            ],
          ),
        ],
      ),
    ),
  );
}

class PropertyCollection extends ConsumerWidget {
  const PropertyCollection({
    super.key,
    required this.title,
    required this.path,
  });
  final String title, path;
  @override
  Widget build(BuildContext context, WidgetRef ref) => ref
      .watch(feed(path))
      .when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, s) => Retry(
          message: errorMessage(e),
          retry: () => ref.invalidate(feed(path)),
        ),
        data: (data) => RefreshList(
          onRefresh: () => ref.refresh(feed(path).future),
          padding: const EdgeInsets.all(14),
          children: [
            if (path == 'favourites') ...[
              const PlumPanel(
                child: EditorialTitle(
                  'Your ',
                  emphasis: 'shortlist.',
                  light: true,
                ),
              ),
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 12),
                child: Text(
                  '${rows(data).length} saved properties',
                  style: const TextStyle(
                    color: muted,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ] else
              EditorialTitle(title),
            if (rows(data).isEmpty)
              const Padding(
                padding: EdgeInsets.all(12),
                child: Text('No properties here yet.'),
              ),
            ...rows(data)
                .map((p) => PropertyTile(p, saved: path == 'favourites')),
          ],
        ),
      );
}

class PropertyDetail extends ConsumerWidget {
  const PropertyDetail({super.key, required this.slug});
  final String slug;
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final path = 'properties/$slug';
    return Scaffold(
      appBar: AppBar(title: const Text('Property details')),
      body: ref
          .watch(feed(path))
          .when(
            loading: () => const Center(child: CircularProgressIndicator()),
            error: (e, s) => Retry(
              message: errorMessage(e),
              retry: () => ref.invalidate(feed(path)),
            ),
            data: (data) => _Detail(data: data),
          ),
    );
  }
}

class _Detail extends ConsumerStatefulWidget {
  const _Detail({required this.data});
  final RowData data;
  @override
  ConsumerState<_Detail> createState() => _DetailState();
}

class _DetailState extends ConsumerState<_Detail> {
  RowData get p => widget.data;
  String get path => 'properties/${p['id']}';
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && (ref.read(sessionProvider).value ?? false)) {
        unawaited(
          ref
              .read(apiProvider)
              .call('$path/view', 'POST')
              .then<void>((_) => ref.invalidate(feed('views')))
              .catchError((Object _) {}),
        );
      }
    });
  }

  Future<void> act(String action) async {
    if (!(ref.read(sessionProvider).value ?? false)) {
      openLogin(context);
      return;
    }
    await runAction(context, () async {
      if (action == 'CALL' || action == 'WHATSAPP') {
        final data = await ref.read(apiProvider).call('$path/contact', 'POST', {
          'channel': action,
        });
        if (data is Map && data['href'] == null) {
          // Demo listings never reveal a number; the server explains why.
          if (mounted) {
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(
                content: Text(
                  '${data['message'] ?? 'Contact details are not available for this listing.'}',
                ),
              ),
            );
          }
          return;
        }
        if (!await launchUrl(
          Uri.parse(data['href']),
          mode: LaunchMode.externalApplication,
        )) {
          throw Exception('No app can open this contact link.');
        }
        return;
      }
      final result = await showDialog<RowData>(
        context: context,
        builder: (context) => _MessageDialog(report: action == 'report'),
      );
      if (result == null || !mounted) return;
      await ref.read(apiProvider).call('$path/$action', 'POST', result);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              action == 'report' ? 'Report submitted.' : 'Enquiry sent.',
            ),
          ),
        );
      }
    });
  }

  int photo = 0;

  @override
  Widget build(BuildContext context) {
    final pics = pictures(p);
    final rent = p['purpose'] == 'RENT';
    final facts = <String, Object?>{
      'Property type': p['category']?['name'],
      'Configuration': p['bhk'] == null ? null : '${p['bhk']} BHK',
      'Carpet area': p['area'] == null
          ? null
          : areaText(p['area'], p['areaUnit']?['name']),
      'Built-up area': p['builtUpArea'] == null
          ? null
          : areaText(p['builtUpArea'], p['areaUnit']?['name']),
      'Bedrooms': p['bedrooms'],
      'Bathrooms': p['bathrooms'],
      'Balconies': p['balconies'],
      'Floor': p['floor'] == null
          ? null
          : '${p['floor']} of ${p['totalFloors'] ?? '—'}',
      'Facing': p['facing']?['name'],
      'Furnishing': p['furnishing']?['name'],
      'Covered parking': p['parking'],
      'Construction': p['construction'] == 'UNDER_CONSTRUCTION'
          ? 'Under construction'
          : 'Ready to move',
      'Property age': p['age'] == null ? null : '${p['age']} years',
      'Maintenance': p['maintenance'] == null
          ? null
          : '${money(p['maintenance'])} / month',
      'Security deposit': p['deposit'] == null ? null : money(p['deposit']),
      'Available from': p['availableAt'] == null
          ? 'Immediately'
          : shortDate(p['availableAt']),
      'Posted': shortDate(p['publishedAt']),
    }..removeWhere((k, v) => v == null || v == '');
    final signed = ref.watch(sessionProvider).value ?? false;
    final favourites = signed ? ref.watch(feed('favourites')).value : null;
    final saved =
        favourites is List && rows(favourites).any((f) => f['id'] == p['id']);
    final comparing = ref
        .watch(compareProvider)
        .any((x) => x['slug'] == p['slug']);
    final paragraphs = '${p['description'] ?? ''}'.split(RegExp(r'\n\s*\n'));
    final rate = rent ? null : perSqft(p['price'], p['squareFeet']);
    const heading = TextStyle(
      fontSize: 17,
      fontWeight: FontWeight.w700,
      color: ink,
    );
    Widget section(String title, Widget child) => Container(
      margin: const EdgeInsets.only(top: 12),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        border: Border.all(color: line),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 10,
        children: [
          Text(title, style: heading),
          child,
        ],
      ),
    );
    return Column(
      children: [
        Expanded(
          child: RefreshList(
            onRefresh: () => ref.refresh(feed(path).future),
            padding: EdgeInsets.zero,
            children: [
              if (pics.isNotEmpty)
                AspectRatio(
                  aspectRatio: 1.15,
                  child: Stack(
                    fit: StackFit.expand,
                    children: [
                      PageView.builder(
                        itemCount: pics.length,
                        onPageChanged: (i) => setState(() => photo = i),
                        itemBuilder: (context, index) => GestureDetector(
                          onTap: () => showDialog<void>(
                            context: context,
                            builder: (context) => _Lightbox(
                              pictures: pics,
                              start: index,
                              title: '${p['title']}',
                            ),
                          ),
                          child: MarketImage(
                            pics[index],
                            width: double.infinity,
                          ),
                        ),
                      ),
                      Positioned(
                        right: 12,
                        bottom: 12,
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 5,
                          ),
                          decoration: BoxDecoration(
                            color: const Color(0xeb251a34),
                            borderRadius: BorderRadius.circular(20),
                          ),
                          child: Row(
                            spacing: 5,
                            children: [
                              const Icon(
                                Icons.photo_library_outlined,
                                size: 15,
                                color: canvas,
                              ),
                              Text(
                                '${photo + 1} / ${pics.length}',
                                style: const TextStyle(
                                  fontWeight: FontWeight.w600,
                                  fontSize: 13,
                                  color: canvas,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 14, 16, 24),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      children: [
                        Tag(rent ? 'For rent' : 'For sale'),
                        Tag(
                          p['construction'] == 'UNDER_CONSTRUCTION'
                              ? 'Under construction'
                              : 'Ready to move',
                          color: const Color(0xff1d7048),
                          background: const Color(0xffe7f4ec),
                        ),
                        if (p['featured'] == true) featuredTag,
                        if (p['demo'] == true)
                          const Tag(
                            'Demo listing · fictional',
                            color: demoTone,
                            background: Color(0xfff1ecf9),
                          ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    EditorialTitle('${p['title']}'),
                    const SizedBox(height: 4),
                    Row(
                      spacing: 4,
                      children: [
                        const Icon(
                          Icons.place_outlined,
                          size: 16,
                          color: muted,
                        ),
                        Expanded(
                          child: Text(
                            [p['project'], place(p), p['pin']]
                                .whereType<String>()
                                .where((x) => x.isNotEmpty)
                                .join(', '),
                            style: const TextStyle(color: muted),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.baseline,
                      textBaseline: TextBaseline.alphabetic,
                      spacing: 8,
                      children: [
                        Text(
                          money(p['price']),
                          style: const TextStyle(
                            fontSize: 24,
                            fontWeight: FontWeight.w800,
                            color: ink,
                          ),
                        ),
                        Text(
                          rent ? '/ month' : (rate ?? ''),
                          style: const TextStyle(color: muted),
                        ),
                        if (p['negotiable'] == true)
                          const Text(
                            'Negotiable',
                            style: TextStyle(
                              color: Color(0xff1d7048),
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    Row(
                      spacing: 8,
                      children: [
                        Expanded(
                          child: OutlinedButton.icon(
                            onPressed: () =>
                                toggleSaved(context, ref, p, saved),
                            icon: Icon(
                              saved ? Icons.favorite : Icons.favorite_border,
                              size: 18,
                              color: saved ? const Color(0xffb3261e) : null,
                            ),
                            label: Text(saved ? 'Saved' : 'Save'),
                          ),
                        ),
                        Expanded(
                          child: OutlinedButton.icon(
                            onPressed: () => toggleCompare(context, ref, p),
                            icon: Icon(
                              comparing
                                  ? Icons.check_box
                                  : Icons.view_column_outlined,
                              size: 18,
                            ),
                            label: Text(comparing ? 'Comparing' : 'Compare'),
                          ),
                        ),
                        IconButton.outlined(
                          tooltip: 'Share',
                          onPressed: () async {
                            // Links to the website; on phones with the app installed they open here.
                            final link = photoUrl(propertyRoute(p));
                            try {
                              await SharePlus.instance.share(
                                ShareParams(
                                  text:
                                      '${p['title'] ?? 'Property on Nivara'}\n$link',
                                  subject:
                                      '${p['title'] ?? 'Property'} on Nivara',
                                ),
                              );
                            } catch (_) {
                              await Clipboard.setData(
                                ClipboardData(text: link),
                              );
                              if (context.mounted) {
                                ScaffoldMessenger.of(context).showSnackBar(
                                  const SnackBar(content: Text('Link copied.')),
                                );
                              }
                            }
                          },
                          icon: const Icon(Icons.share_outlined, size: 19),
                        ),
                      ],
                    ),
                    section(
                      'Property overview',
                      LayoutBuilder(
                        builder: (context, box) => Wrap(
                          children: facts.entries
                              .map(
                                (e) => Container(
                                  width: box.maxWidth / 2,
                                  padding: const EdgeInsets.symmetric(
                                    vertical: 7,
                                  ),
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        e.key,
                                        style: const TextStyle(
                                          color: muted,
                                          fontSize: 12,
                                        ),
                                      ),
                                      Text(
                                        '${e.value}',
                                        style: const TextStyle(
                                          fontWeight: FontWeight.w600,
                                          color: ink,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              )
                              .toList(),
                        ),
                      ),
                    ),
                    section(
                      'About this property',
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        spacing: 8,
                        children: [
                          for (final text in paragraphs)
                            if (text.trim().startsWith('Demo listing'))
                              Container(
                                padding: const EdgeInsets.all(9),
                                decoration: BoxDecoration(
                                  color: const Color(0xfff1ecf9),
                                  borderRadius: BorderRadius.circular(6),
                                ),
                                child: Text(
                                  text.trim(),
                                  style: const TextStyle(
                                    color: Color(0xff4b3577),
                                    fontSize: 13,
                                  ),
                                ),
                              )
                            else
                              Text(
                                text.trim(),
                                style: const TextStyle(
                                  color: Color(0xff334150),
                                  height: 1.45,
                                ),
                              ),
                        ],
                      ),
                    ),
                    if (rows(p['amenities'] ?? []).isNotEmpty)
                      section(
                        'Amenities',
                        Wrap(
                          spacing: 16,
                          runSpacing: 8,
                          children: rows(p['amenities'])
                              .map(
                                (a) => Row(
                                  mainAxisSize: MainAxisSize.min,
                                  spacing: 5,
                                  children: [
                                    const Icon(
                                      Icons.check,
                                      size: 16,
                                      color: Color(0xff1d7048),
                                    ),
                                    Text('${a['amenity']['name']}'),
                                  ],
                                ),
                              )
                              .toList(),
                        ),
                      ),
                    section(
                      'Contact the advertiser',
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        spacing: 10,
                        children: [
                          Row(
                            spacing: 10,
                            children: [
                              const CircleAvatar(
                                backgroundColor: Color(0xffeee7f1),
                                child: Icon(Icons.person_outline, color: plum),
                              ),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      '${p['contactName'] ?? 'Advertiser'}',
                                      style: const TextStyle(
                                        fontWeight: FontWeight.w700,
                                      ),
                                    ),
                                    Text(
                                      capitalised(p['listedBy']),
                                      style: const TextStyle(
                                        color: muted,
                                        fontSize: 12.5,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                          if (p['demo'] == true)
                            Container(
                              padding: const EdgeInsets.all(9),
                              decoration: BoxDecoration(
                                color: const Color(0xfff1ecf9),
                                borderRadius: BorderRadius.circular(6),
                              ),
                              child: const Text(
                                'Demo listing: phone numbers are hidden. Enquiries are delivered to the demo advertiser’s account.',
                                style: TextStyle(
                                  color: Color(0xff4b3577),
                                  fontSize: 13,
                                ),
                              ),
                            ),
                          Row(
                            children: [
                              TextButton.icon(
                                onPressed: () => act('report'),
                                icon: const Icon(Icons.flag_outlined, size: 17),
                                label: const Text('Report listing'),
                                style: TextButton.styleFrom(
                                  foregroundColor: muted,
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                    if (p['locality']?['city']?['name'] is String)
                      _Similar(property: p),
                  ],
                ),
              ),
            ],
          ),
        ),
        // Primary actions stay in reach, as on the mobile website.
        Material(
          elevation: 6,
          color: Colors.white,
          child: SafeArea(
            top: false,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(12, 8, 12, 8),
              child: Row(
                spacing: 8,
                children: [
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: () => act('CALL'),
                      icon: const Icon(Icons.call_outlined, size: 18),
                      label: const Text('View phone'),
                    ),
                  ),
                  Expanded(
                    child: FilledButton.icon(
                      onPressed: () => act('enquiries'),
                      icon: const Icon(Icons.mail_outline, size: 18),
                      label: const Text('Send enquiry'),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class _Lightbox extends StatefulWidget {
  const _Lightbox({
    required this.pictures,
    required this.start,
    required this.title,
  });
  final List<String> pictures;
  final int start;
  final String title;
  @override
  State<_Lightbox> createState() => _LightboxState();
}

class _LightboxState extends State<_Lightbox> {
  late final controller = PageController(initialPage: widget.start);
  late int index = widget.start;
  @override
  void dispose() {
    controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Dialog.fullscreen(
    backgroundColor: const Color(0xff0b1620),
    child: Scaffold(
      backgroundColor: const Color(0xff0b1620),
      appBar: AppBar(
        backgroundColor: const Color(0xff0b1620),
        foregroundColor: Colors.white,
        title: Text(
          '${index + 1} / ${widget.pictures.length}',
          style: const TextStyle(color: Colors.white),
        ),
      ),
      body: PageView.builder(
        controller: controller,
        itemCount: widget.pictures.length,
        onPageChanged: (i) => setState(() => index = i),
        itemBuilder: (context, i) => InteractiveViewer(
          child: Center(
            child: CachedNetworkImage(
              imageUrl: photoUrl(widget.pictures[i]),
              fit: BoxFit.contain,
            ),
          ),
        ),
      ),
    ),
  );
}

class _Similar extends ConsumerWidget {
  const _Similar({required this.property});
  final RowData property;
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final url = Uri(
      path: 'properties',
      queryParameters: {
        'city': property['locality']['city']['name'],
        'size': '4',
      },
    ).toString();
    return ref
        .watch(feed(url))
        .when(
          loading: () => const LinearProgressIndicator(),
          error: (e, s) => Retry(
            message: errorMessage(e),
            retry: () => ref.invalidate(feed(url)),
          ),
          data: (v) {
            final similar = rows(v['items'])
                .where((p) => p['id'] != property['id'])
                .take(3);
            return similar.isEmpty
                ? const SizedBox.shrink()
                : Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Similar properties',
                        style: Theme.of(context).textTheme.titleLarge,
                      ),
                      ...similar.map((p) => PropertyTile(p)),
                    ],
                  );
          },
        );
  }
}

class _MessageDialog extends StatefulWidget {
  const _MessageDialog({required this.report});
  final bool report;
  @override
  State<_MessageDialog> createState() => _MessageDialogState();
}

class _MessageDialogState extends State<_MessageDialog> {
  final form = GlobalKey<FormState>();
  final values = <String, dynamic>{'source': 'MOBILE'};
  @override
  Widget build(BuildContext context) => AlertDialog(
    title: Text(widget.report ? 'Report property' : 'Send enquiry'),
    content: SingleChildScrollView(
      child: Form(
        key: form,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          spacing: 9,
          children: [
            if (!widget.report) ...[
              TextFormField(
                decoration: const InputDecoration(labelText: 'Name'),
                onSaved: (v) => values['name'] = v?.trim(),
                validator: (v) =>
                    v == null || v.trim().length < 2 ? 'Enter your name' : null,
              ),
              TextFormField(
                decoration: const InputDecoration(labelText: 'Mobile number'),
                keyboardType: TextInputType.phone,
                onSaved: (v) => values['phone'] = v?.trim(),
                validator: (v) => !RegExp(r'^\+?\d{10,15}$').hasMatch(v ?? '')
                    ? 'Enter a valid phone number'
                    : null,
              ),
            ],
            TextFormField(
              decoration: InputDecoration(
                labelText: widget.report ? 'Reason' : 'Message',
              ),
              maxLines: 3,
              maxLength: 1000,
              onSaved: (v) =>
                  values[widget.report ? 'reason' : 'message'] = v?.trim(),
              validator: (v) => v == null || v.trim().length < 5
                  ? 'Enter at least five characters'
                  : null,
            ),
          ],
        ),
      ),
    ),
    actions: [
      TextButton(
        onPressed: () => Navigator.pop(context),
        child: const Text('Cancel'),
      ),
      FilledButton(
        onPressed: () {
          if (form.currentState!.validate()) {
            form.currentState!.save();
            Navigator.pop(context, values);
          }
        },
        child: const Text('Send'),
      ),
    ],
  );
}

class Profile extends ConsumerWidget {
  const Profile({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final signed = ref.watch(sessionProvider).value ?? false;
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        PlumPanel(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: 13,
            children: [
              const EditorialTitle('Your ', emphasis: 'profile.', light: true),
              if (signed)
                const _ProfileSummary()
              else ...[
                const Text(
                  'You’re browsing as a guest. Sign in to save properties, send enquiries, get updates on your listings and post a property free.',
                  style: TextStyle(color: canvas, height: 1.4),
                ),
                Row(
                  spacing: 10,
                  children: [
                    Expanded(
                      child: FilledButton(
                        onPressed: () => openLogin(context),
                        style: FilledButton.styleFrom(
                          backgroundColor: accent,
                          foregroundColor: plum,
                        ),
                        child: const Text('Sign in'),
                      ),
                    ),
                    Expanded(
                      child: OutlinedButton(
                        onPressed: () => openLogin(context, register: true),
                        style: OutlinedButton.styleFrom(
                          foregroundColor: canvas,
                          side: const BorderSide(color: canvas),
                        ),
                        child: const Text('Create account'),
                      ),
                    ),
                  ],
                ),
              ],
            ],
          ),
        ),
        if (signed) ...[
          const Padding(
            padding: EdgeInsets.only(top: 18, bottom: 5),
            child: Text('Your activity', style: sectionTitle),
          ),
          Card(
            clipBehavior: Clip.antiAlias,
            child: Column(
              children: [
                _AccountLink(
                  Icons.apartment_outlined,
                  'My properties',
                  'Drafts and published listings',
                  () => context.push('/listings'),
                ),
                const Divider(height: 1),
                _AccountLink(
                  Icons.mail_outline,
                  'Enquiries',
                  'See received and sent leads',
                  () => context.push('/enquiries'),
                ),
                const Divider(height: 1),
                _AccountLink(
                  Icons.favorite_border,
                  'Saved properties',
                  'Your shortlist',
                  () => context.go('/saved'),
                ),
                const Divider(height: 1),
                _AccountLink(
                  Icons.notifications_outlined,
                  'Notifications',
                  'Updates on your activity',
                  () => context.push('/notifications'),
                ),
                const Divider(height: 1),
                _AccountLink(
                  Icons.manage_search,
                  'Saved searches',
                  'Alerts for new matching listings',
                  () => context.push('/saved-searches'),
                ),
              ],
            ),
          ),
        ],
        Padding(
          padding: const EdgeInsets.only(top: 14, bottom: 5),
          child: Text(
            signed ? 'Account' : 'Help and information',
            style: sectionTitle,
          ),
        ),
        Card(
          clipBehavior: Clip.antiAlias,
          child: Column(
            children: [
              if (signed) ...[
                _AccountLink(
                  Icons.tune,
                  'Settings',
                  'Profile and preferences',
                  () => context.push('/settings'),
                ),
                const Divider(height: 1),
              ],
              _AccountLink(
                Icons.help_outline,
                'Help and support',
                'FAQs and how to contact us',
                () => context.push('/info/support'),
              ),
              const Divider(height: 1),
              _AccountLink(
                Icons.info_outline,
                'About Nivara',
                null,
                () => context.push('/info/about'),
              ),
              const Divider(height: 1),
              _AccountLink(
                Icons.privacy_tip_outlined,
                'Privacy policy',
                null,
                () => context.push('/info/privacy'),
              ),
              const Divider(height: 1),
              _AccountLink(
                Icons.description_outlined,
                'Terms and conditions',
                null,
                () => context.push('/info/terms'),
              ),
              const Divider(height: 1),
              _AccountLink(
                Icons.open_in_new,
                'Visit the website',
                Uri.parse(liveSite).host,
                () => launchUrl(
                  Uri.parse(apiBase),
                  mode: LaunchMode.externalApplication,
                ),
              ),
            ],
          ),
        ),
        const Padding(
          padding: EdgeInsets.symmetric(vertical: 18),
          child: Text(
            'Nivara for Android · version $appVersion',
            textAlign: TextAlign.center,
            style: TextStyle(color: muted, fontSize: 12),
          ),
        ),
      ],
    );
  }
}

class _AccountLink extends StatelessWidget {
  const _AccountLink(this.icon, this.title, this.description, this.onTap);
  final IconData icon;
  final String title;
  final String? description;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => ListTile(
    leading: Container(
      padding: const EdgeInsets.all(8),
      decoration: BoxDecoration(
        color: wash,
        borderRadius: BorderRadius.circular(9),
      ),
      child: Icon(icon, size: 19, color: plum),
    ),
    title: Text(title, style: const TextStyle(fontWeight: FontWeight.w700)),
    subtitle: description == null ? null : Text(description!),
    trailing: const Icon(Icons.chevron_right),
    onTap: onTap,
  );
}

class _ProfileSummary extends ConsumerWidget {
  const _ProfileSummary();
  @override
  Widget build(BuildContext context, WidgetRef ref) => ref
      .watch(feed('profile'))
      .when(
        loading: () => const LinearProgressIndicator(),
        error: (e, s) => Retry(
          message: errorMessage(e),
          retry: () => ref.invalidate(feed('profile')),
        ),
        data: (v) {
          final name = '${v['name'] ?? ''}'.trim();
          final initials = name
              .split(RegExp(r'\s+'))
              .where((word) => word.isNotEmpty)
              .take(2)
              .map(
                (word) => String.fromCharCode(word.runes.first).toUpperCase(),
              )
              .join();
          return Row(
            spacing: 11,
            children: [
              CircleAvatar(
                backgroundColor: accent,
                foregroundColor: plum,
                child: initials.isEmpty
                    ? const Icon(Icons.person_outline)
                    : Text(
                        initials,
                        style: const TextStyle(fontWeight: FontWeight.w800),
                      ),
              ),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      name,
                      style: const TextStyle(
                        fontSize: 17,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    Text(
                      '${v['email'] ?? ''}',
                      style: const TextStyle(color: Color(0xffdfcee7)),
                    ),
                  ],
                ),
              ),
              IconButton(
                tooltip: 'Edit profile',
                color: accent,
                onPressed: () => context.push('/settings'),
                icon: const Icon(Icons.edit_outlined),
              ),
            ],
          );
        },
      );
}

class AccountRecords extends ConsumerStatefulWidget {
  const AccountRecords({super.key, required this.kind});
  final String kind;
  @override
  ConsumerState<AccountRecords> createState() => _AccountRecordsState();
}

class _AccountRecordsState extends ConsumerState<AccountRecords> {
  bool sent = false;
  int page = 1;
  String filter = '';
  @override
  Widget build(BuildContext context) {
    final kind = widget.kind;
    final path = kind == 'notifications'
        ? kind
        : Uri(
            path: kind == 'enquiries' && sent ? 'enquiries/sent' : kind,
            queryParameters: {
              'page': '$page',
              if (kind == 'listings' && filter.isNotEmpty) 'status': filter,
            },
          ).toString();
    final title = {
      'listings': 'My properties',
      'enquiries': 'Enquiries',
      'notifications': 'Notifications',
    }[kind]!;
    return Scaffold(
      appBar: AppBar(title: Text(title)),
      body: Column(
        children: [
          if (kind == 'enquiries')
            Padding(
              padding: const EdgeInsets.fromLTRB(14, 4, 14, 6),
              child: Column(
                spacing: 12,
                children: [
                  const PlumPanel(
                    child: EditorialTitle(
                      'Your ',
                      emphasis: 'enquiries.',
                      light: true,
                    ),
                  ),
                  SegmentedButton<bool>(
                    showSelectedIcon: false,
                    segments: const [
                      ButtonSegment(value: false, label: Text('Received')),
                      ButtonSegment(value: true, label: Text('Sent')),
                    ],
                    selected: {sent},
                    onSelectionChanged: (value) => setState(() {
                      sent = value.first;
                      page = 1;
                    }),
                  ),
                ],
              ),
            ),
          Expanded(
            child: ref
                .watch(feed(path))
                .when(
                  loading: () =>
                      const Center(child: CircularProgressIndicator()),
                  error: (e, s) => Retry(
                    message: errorMessage(e),
                    retry: () => ref.invalidate(feed(path)),
                  ),
                  data: (data) {
                    final source = rows(data);
                    final items = source;
                    return RefreshList(
                      onRefresh: () => ref.refresh(feed(path).future),
                      padding: const EdgeInsets.all(14),
                      children: [
                        if (kind != 'enquiries')
                          PlumPanel(
                            child: EditorialTitle(
                              'Your ',
                              emphasis: title.toLowerCase(),
                              light: true,
                            ),
                          ),
                        const SizedBox(height: 12),
                        if (kind == 'listings')
                          DropdownButton<String>(
                            value: filter,
                            onChanged: (v) => setState(() {
                              page = 1;
                              filter = v ?? '';
                            }),
                            items:
                                [
                                      '',
                                      'DRAFT',
                                      'PENDING',
                                      'APPROVED',
                                      'REJECTED',
                                      'UNPUBLISHED',
                                      'SOLD',
                                      'RENTED',
                                    ]
                                    .map(
                                      (s) => DropdownMenuItem(
                                        value: s,
                                        child: Text(
                                          s.isEmpty
                                              ? 'All statuses'
                                              : readable(s),
                                        ),
                                      ),
                                    )
                                    .toList(),
                          ),
                        if (items.isEmpty)
                          Text('No ${title.toLowerCase()} here yet.'),
                        ...items.map(
                          (r) => kind == 'listings'
                              ? _listing(context, path, r)
                              : kind == 'enquiries'
                              ? sent
                                    ? _sentLead(context, r)
                                    : _lead(context, path, r)
                              : ListTile(
                                  title: Text(r['title']),
                                  subtitle: Text(r['body']),
                                  trailing: r['read'] == true
                                      ? null
                                      : TextButton(
                                          onPressed: () => update(
                                            context,
                                            path,
                                            'notifications/${r['id']}',
                                            'PATCH',
                                          ),
                                          child: const Text('Mark read'),
                                        ),
                                ),
                        ),
                        if (kind != 'notifications')
                          Row(
                            children: [
                              if (page > 1)
                                TextButton(
                                  onPressed: () => setState(() => page--),
                                  child: const Text('Previous'),
                                ),
                              if (source.length >= 30)
                                TextButton(
                                  onPressed: () => setState(() => page++),
                                  child: const Text('Next'),
                                ),
                            ],
                          ),
                      ],
                    );
                  },
                ),
          ),
        ],
      ),
    );
  }

  Future<void> update(
    BuildContext context,
    String cache,
    String path,
    String method, [
    RowData? data,
  ]) => runAction(context, () async {
    await ref.read(apiProvider).call(path, method, data);
    ref.invalidate(feed(cache));
  });

  Widget _sentLead(BuildContext context, RowData lead) {
    final property = lead['property'] as RowData?;
    final slug = property?['slug'] as String?;
    final isPublic =
        property?['status'] == 'APPROVED' && property?['deletedAt'] == null;
    return Card(
      child: ListTile(
        leading: const Icon(Icons.outgoing_mail),
        title: Text(property?['title'] as String? ?? 'Property'),
        subtitle: Text(
          '${capitalised(lead['status'])}\n${lead['message'] ?? ''}',
        ),
        isThreeLine: true,
        trailing: isPublic ? const Icon(Icons.chevron_right) : null,
        onTap: isPublic && slug != null
            ? () => context.push('/property/${Uri.encodeComponent(slug)}')
            : null,
      ),
    );
  }

  Widget _listing(BuildContext context, String cache, RowData r) {
    final id = r['id'];
    final status = r['status'];
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              r['title'] ?? 'Untitled draft',
              style: Theme.of(context).textTheme.titleMedium,
            ),
            Text(capitalised(status)),
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 4),
              child: Text(
                // Listing statistics: views include guests; contact views are phone or WhatsApp reveals.
                '${r['viewCount'] ?? 0} views · ${r['_count']?['favourites'] ?? 0} saves · '
                '${r['_count']?['enquiries'] ?? 0} enquiries · ${r['_count']?['contacts'] ?? 0} contact views',
                style: const TextStyle(color: muted, fontSize: 13),
              ),
            ),
            if (r['rejectionReason'] != null) Text(r['rejectionReason']),
            Wrap(
              children: [
                TextButton(
                  onPressed: () async {
                    await context.push('/post?id=$id');
                    ref.invalidate(feed(cache));
                  },
                  child: Text(
                    status == 'REJECTED' ? 'Edit and resubmit' : 'Edit',
                  ),
                ),
                if (status == 'APPROVED') ...[
                  TextButton(
                    onPressed: () => update(
                      context,
                      cache,
                      'listings/$id/status',
                      'PATCH',
                      {'status': 'UNPUBLISHED'},
                    ),
                    child: const Text('Unpublish'),
                  ),
                  TextButton(
                    onPressed: () => update(
                      context,
                      cache,
                      'listings/$id/status',
                      'PATCH',
                      {'status': r['purpose'] == 'RENT' ? 'RENTED' : 'SOLD'},
                    ),
                    child: Text(
                      r['purpose'] == 'RENT' ? 'Mark rented' : 'Mark sold',
                    ),
                  ),
                ],
                if (status == 'UNPUBLISHED')
                  TextButton(
                    onPressed: () => update(
                      context,
                      cache,
                      'listings/$id/status',
                      'PATCH',
                      {'status': 'APPROVED'},
                    ),
                    child: const Text('Publish again'),
                  ),
                TextButton(
                  onPressed: () async {
                    if (await confirmAction(context, 'Delete this listing?') &&
                        context.mounted) {
                      await update(context, cache, 'listings/$id', 'DELETE');
                    }
                  },
                  child: const Text('Delete'),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _lead(BuildContext context, String cache, RowData r) => Card(
    child: Padding(
      padding: const EdgeInsets.all(12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(r['name'], style: Theme.of(context).textTheme.titleMedium),
          Text(
            '${r['property']['title'] ?? ''} · ${r['createdAt'].toString().split('T').first}',
          ),
          Text(r['phone']),
          Text(r['message']),
          DropdownButton<String>(
            value: r['status'],
            items: ['NEW', 'CONTACTED', 'INTERESTED', 'CLOSED']
                .map(
                  (v) => DropdownMenuItem(value: v, child: Text(readable(v))),
                )
                .toList(),
            onChanged: (v) => update(
              context,
              cache,
              'enquiries/${r['id']}',
              'PATCH',
              {'status': v},
            ),
          ),
        ],
      ),
    ),
  );
}

Future<bool> confirmAction(BuildContext context, String text) async =>
    await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(text),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Confirm'),
          ),
        ],
      ),
    ) ??
    false;

class Settings extends ConsumerWidget {
  const Settings({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: AppBar(title: const Text('Settings')),
    body: ref
        .watch(feed('profile'))
        .when(
          loading: () => const Center(child: CircularProgressIndicator()),
          error: (e, s) => Retry(
            message: errorMessage(e),
            retry: () => ref.invalidate(feed('profile')),
          ),
          data: (p) => _SettingsForm(profile: p),
        ),
  );
}

class _SettingsForm extends ConsumerStatefulWidget {
  const _SettingsForm({required this.profile});
  final RowData profile;
  @override
  ConsumerState<_SettingsForm> createState() => _SettingsState();
}

class _SettingsState extends ConsumerState<_SettingsForm> {
  final form = GlobalKey<FormState>();
  late final name = TextEditingController(text: widget.profile['name']),
      phone = TextEditingController(
        text: widget.profile['profile']?['phone'] ?? '',
      );
  late String type = widget.profile['profile']?['accountType'] ?? 'OWNER';
  String password = '';
  @override
  void dispose() {
    name.dispose();
    phone.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => ListView(
    padding: const EdgeInsets.all(16),
    children: [
      Form(
        key: form,
        child: Column(
          spacing: 13,
          children: [
            TextFormField(
              controller: name,
              decoration: const InputDecoration(labelText: 'Full name'),
              validator: (v) => v == null || v.trim().length < 2
                  ? 'Enter your full name'
                  : null,
            ),
            TextFormField(
              controller: phone,
              decoration: const InputDecoration(labelText: 'Phone'),
              keyboardType: TextInputType.phone,
              validator: (v) =>
                  v != null &&
                      v.isNotEmpty &&
                      !RegExp(r'^\+?\d{10,15}$').hasMatch(v)
                  ? 'Enter a valid phone number'
                  : null,
            ),
            DropdownButtonFormField<String>(
              initialValue: type,
              decoration: const InputDecoration(labelText: 'Advertiser type'),
              items: ['OWNER', 'BROKER', 'BUILDER']
                  .map(
                    (v) => DropdownMenuItem(value: v, child: Text(readable(v))),
                  )
                  .toList(),
              onChanged: (v) => type = v ?? 'OWNER',
            ),
            FilledButton(
              onPressed: () => runAction(context, () async {
                if (!form.currentState!.validate()) return;
                await ref.read(apiProvider).call('profile', 'PATCH', {
                  'name': name.text.trim(),
                  'phone': phone.text.trim().isEmpty ? null : phone.text.trim(),
                  'accountType': type,
                });
                ref.invalidate(feed('profile'));
                if (context.mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(content: Text('Profile updated.')),
                  );
                }
              }),
              child: const Text('Save profile'),
            ),
            TextButton(
              onPressed: () => runAction(context, () async {
                await ref.read(sessionProvider.notifier).logout();
                ref.invalidate(feed);
                if (context.mounted) context.go('/profile');
              }),
              child: const Text('Sign out'),
            ),
            TextButton(
              onPressed: () async {
                password = '';
                // Google-only accounts have no password, so they type DELETE instead.
                final hasPassword = widget.profile['hasPassword'] != false;
                final value = await showDialog<String>(
                  context: context,
                  builder: (context) => AlertDialog(
                    title: const Text('Permanently delete your account?'),
                    content: Column(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.start,
                      spacing: 12,
                      children: [
                        const Text(
                          'Your profile, listings and saved properties will be removed. This can’t be undone.',
                        ),
                        TextField(
                          obscureText: hasPassword,
                          autocorrect: false,
                          decoration: InputDecoration(
                            labelText: hasPassword
                                ? 'Confirm password'
                                : 'Type DELETE to confirm',
                          ),
                          onChanged: (v) => password = v,
                        ),
                      ],
                    ),
                    actions: [
                      TextButton(
                        onPressed: () => Navigator.pop(context),
                        child: const Text('Cancel'),
                      ),
                      FilledButton(
                        onPressed: () => Navigator.pop(context, password),
                        child: const Text('Delete account'),
                      ),
                    ],
                  ),
                );
                if (value == null || value.isEmpty || !context.mounted) return;
                if (!hasPassword && value.trim() != 'DELETE') {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(content: Text('Type DELETE to confirm.')),
                  );
                  return;
                }
                await runAction(context, () async {
                  await ref
                      .read(sessionProvider.notifier)
                      .delete(password: hasPassword ? value : null);
                  ref.invalidate(feed);
                  if (context.mounted) context.go('/profile');
                });
              },
              child: const Text('Delete account'),
            ),
          ],
        ),
      ),
    ],
  );
}

/// Help, about, privacy and terms pages, loaded from the website (GET /api/v1/info/:key)
/// so the app and the site always show the same text.
class Info extends ConsumerWidget {
  const Info({super.key, required this.item});
  final String item;
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final path = 'info/$item';
    final title =
        {
          'support': 'Help and support',
          'about': 'About Nivara',
          'privacy': 'Privacy policy',
          'terms': 'Terms and conditions',
        }[item] ??
        'Information';
    final settings = ref.watch(settingsProvider).value ?? const {};
    String? setting(String key) =>
        settings[key] is String && (settings[key] as String).trim().isNotEmpty
        ? (settings[key] as String).trim()
        : null;
    return Scaffold(
      appBar: AppBar(title: Text(title)),
      body: ref
          .watch(feed(path))
          .when(
            loading: () => const Center(child: CircularProgressIndicator()),
            // Without a connection (or before the website offers this page) show a short built-in version.
            error: (e, s) => RefreshList(
              onRefresh: () => ref.refresh(feed(path).future),
              padding: const EdgeInsets.all(18),
              children: [
                Text(
                  setting(item == 'support' ? 'contact' : item) ??
                      const {
                        'support': 'For a question about a property, open the listing and use Send enquiry. Use Report on a listing to flag a problem.',
                        'about': 'Nivara is a property marketplace for Jaipur: homes, rentals, plots and commercial space. Every listing is reviewed before it is published.',
                        'privacy': 'Nivara uses your account details to provide sign-in, saved properties, enquiries and notifications. Advertisers receive the details you include in an enquiry. You can delete your account in Settings at any time.',
                        'terms': 'Advertisers are responsible for the accuracy of their listings and their right to advertise them. Visit the property and verify documents before paying any money.',
                      }[item] ??
                      '',
                  style: const TextStyle(height: 1.45),
                ),
                TextButton(
                  onPressed: () => ref.invalidate(feed(path)),
                  child: const Text('Load the full page'),
                ),
              ],
            ),
            data: (page) => RefreshList(
              onRefresh: () => ref.refresh(feed(path).future),
              padding: const EdgeInsets.fromLTRB(18, 16, 18, 28),
              children: [
                Text(
                  page['summary'] ?? '',
                  style: const TextStyle(color: muted, height: 1.4),
                ),
                const SizedBox(height: 6),
                Text(
                  'Last updated ${shortDate(page['updated'])}',
                  style: const TextStyle(color: muted, fontSize: 12),
                ),
                for (final section in rows(page['sections'] ?? [])) ...[
                  const SizedBox(height: 20),
                  Text(
                    section['heading'] ?? '',
                    style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w700,
                      color: ink,
                    ),
                  ),
                  for (final paragraph in (section['body'] as List? ?? []))
                    Padding(
                      padding: const EdgeInsets.only(top: 8),
                      child: Text(
                        '$paragraph',
                        style: const TextStyle(height: 1.45),
                      ),
                    ),
                ],
                if (item == 'support') ...[
                  const SizedBox(height: 22),
                  const Text(
                    'Contact the Nivara team',
                    style: TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w700,
                      color: ink,
                    ),
                  ),
                  if (setting('support') != null)
                    Padding(
                      padding: const EdgeInsets.only(top: 8),
                      child: Text(setting('support')!),
                    ),
                  if (setting('email') != null)
                    ListTile(
                      contentPadding: EdgeInsets.zero,
                      leading: const Icon(Icons.mail_outline),
                      title: Text(setting('email')!),
                      onTap: () => launchUrl(
                        Uri(scheme: 'mailto', path: setting('email')),
                      ),
                    ),
                  if (setting('phone') != null)
                    ListTile(
                      contentPadding: EdgeInsets.zero,
                      leading: const Icon(Icons.call_outlined),
                      title: Text(setting('phone')!),
                      onTap: () =>
                          launchUrl(Uri(scheme: 'tel', path: setting('phone'))),
                    ),
                  if (setting('email') == null && setting('phone') == null)
                    const Padding(
                      padding: EdgeInsets.only(top: 8),
                      child: Text(
                        'For a particular property, open the listing and use Send enquiry or Report.',
                      ),
                    ),
                ],
              ],
            ),
          ),
    );
  }
}

/// Saves the current Explore filters; the user is notified when a new listing matches.
Future<void> saveSearch(
  BuildContext context,
  WidgetRef ref,
  Map<String, String> filters,
) async {
  if (!(ref.read(sessionProvider).value ?? false)) {
    openLogin(context);
    return;
  }
  final query = Uri(
    queryParameters: {
      for (final e in filters.entries)
        if (!['page', 'size', 'sort'].contains(e.key) && e.value.isNotEmpty)
          e.key: e.value,
    },
  ).query;
  await runAction(context, () async {
    await ref.read(apiProvider).call('saved-searches', 'POST', {
      'query': query,
    });
    ref.invalidate(feed('saved-searches'));
    if (context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: const Text(
            'Search saved. We’ll notify you about new matches.',
          ),
          action: SnackBarAction(
            label: 'Manage',
            onPressed: () => context.push('/saved-searches'),
          ),
        ),
      );
    }
  });
}

class SavedSearches extends ConsumerWidget {
  const SavedSearches({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    const path = 'saved-searches';
    return Scaffold(
      appBar: AppBar(title: const Text('Saved searches')),
      body: ref
          .watch(feed(path))
          .when(
            loading: () => const Center(child: CircularProgressIndicator()),
            error: (e, s) => Retry(
              message: errorMessage(e),
              retry: () => ref.invalidate(feed(path)),
            ),
            data: (data) {
              final items = rows(data);
              return RefreshList(
                onRefresh: () => ref.refresh(feed(path).future),
                padding: const EdgeInsets.all(14),
                children: [
                  if (items.isEmpty)
                    const Padding(
                      padding: EdgeInsets.all(12),
                      child: Text(
                        'Tap the bell on the Explore screen to save your filters. We’ll notify you when a new listing matches.',
                      ),
                    ),
                  for (final item in items)
                    Card(
                      child: Column(
                        children: [
                          ListTile(
                            title: Text(item['name'] ?? 'Saved search'),
                            subtitle: Text(
                              'Saved ${shortDate(item['createdAt'])}'
                              '${item['lastAlertAt'] != null ? ' · Last match ${shortDate(item['lastAlertAt'])}' : ''}',
                            ),
                            trailing: const Icon(Icons.chevron_right),
                            onTap: () => context.go(
                              Uri(
                                path: '/explore',
                                query: item['query'] as String?,
                              ).toString(),
                            ),
                          ),
                          SwitchListTile(
                            title: const Text('New listing alerts'),
                            value: item['alerts'] == true,
                            onChanged: (on) => runAction(context, () async {
                              await ref.read(apiProvider).call(
                                'saved-searches/${item['id']}',
                                'PATCH',
                                {'alerts': on},
                              );
                              ref.invalidate(feed(path));
                            }),
                          ),
                          Align(
                            alignment: Alignment.centerRight,
                            child: TextButton(
                              onPressed: () => runAction(context, () async {
                                await ref
                                    .read(apiProvider)
                                    .call(
                                      'saved-searches/${item['id']}',
                                      'DELETE',
                                    );
                                ref.invalidate(feed(path));
                              }),
                              child: const Text('Delete'),
                            ),
                          ),
                        ],
                      ),
                    ),
                ],
              );
            },
          ),
    );
  }
}
