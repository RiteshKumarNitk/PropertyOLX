import 'dart:async';

import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';

import 'api.dart';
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

class PropertyTile extends ConsumerWidget {
  const PropertyTile(this.property, {super.key, this.saved = false});
  final RowData property;
  final bool saved;
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final pics = pictures(property);
    final signed = ref.watch(sessionProvider).value ?? false;
    final bookmarks = signed ? ref.watch(feed('favourites')).value : null;
    final isSaved = bookmarks is List
        ? rows(bookmarks).any((p) => p['id'] == property['id'])
        : saved;
    return Card(
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Stack(
            children: [
              InkWell(
                onTap: () => context.push(propertyRoute(property)),
                child: MarketImage(
                  pics.firstOrNull ?? '/photos/house.jpg',
                  height: 172,
                  width: double.infinity,
                ),
              ),
              Positioned(
                left: 9,
                top: 9,
                child: Wrap(
                  spacing: 5,
                  children: [
                    if (property['featured'] == true)
                      const Chip(label: Text('Featured')),
                    if (property['demo'] == true)
                      const Chip(label: Text('Demo')),
                  ],
                ),
              ),
              Positioned(
                right: 9,
                top: 9,
                child: IconButton.filledTonal(
                  tooltip: isSaved ? 'Remove from saved' : 'Save property',
                  onPressed: () async {
                    if (!signed) {
                      openLogin(context);
                      return;
                    }
                    await runAction(context, () async {
                      await ref
                          .read(apiProvider)
                          .call(
                            'favourites/${property['id']}',
                            isSaved ? 'DELETE' : 'PUT',
                          );
                      ref.invalidate(feed('favourites'));
                    });
                  },
                  icon: Icon(isSaved ? Icons.favorite : Icons.favorite_border),
                ),
              ),
            ],
          ),
          Padding(
            padding: const EdgeInsets.all(13),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: 5,
              children: [
                Text(
                  '${money(property['price'])}${property['purpose'] == 'RENT' ? ' / month' : ''}',
                  style: const TextStyle(
                    fontSize: 23,
                    color: navy,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                Text(
                  '${property['title'] ?? 'Property'}',
                  style: Theme.of(context).textTheme.titleMedium,
                ),
                Text(place(property)),
                Text(
                  [
                    property['category']?['name'],
                    if (property['bhk'] != null) '${property['bhk']} BHK',
                    if (property['area'] != null)
                      '${property['area']} ${property['areaUnit']?['name'] ?? ''}',
                    property['furnishing']?['name'],
                    readable(property['listedBy']),
                  ].whereType<String>().where((s) => s.isNotEmpty).join(' · '),
                ),
                Align(
                  alignment: Alignment.centerRight,
                  child: TextButton(
                    onPressed: () => context.push(propertyRoute(property)),
                    child: const Text('View details ↗'),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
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
          'purpose': purpose,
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
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: const Color(0xffeaf1f1),
                      borderRadius: BorderRadius.circular(15),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      spacing: 12,
                      children: [
                        Text(
                          'Find your kind of home.',
                          style: Theme.of(context).textTheme.headlineMedium
                              ?.copyWith(
                                color: navy,
                                fontWeight: FontWeight.w700,
                              ),
                        ),
                        DropdownButton<String>(
                          value: selected,
                          items: names
                              .map(
                                (name) => DropdownMenuItem(
                                  value: name,
                                  child: Text(name),
                                ),
                              )
                              .toList(),
                          onChanged: (value) => setState(() => city = value),
                        ),
                        Wrap(
                          spacing: 8,
                          children: [
                            ChoiceChip(
                              label: const Text('Buy'),
                              selected: purpose == 'BUY',
                              onSelected: (_) =>
                                  setState(() => purpose = 'BUY'),
                            ),
                            ChoiceChip(
                              label: const Text('Rent'),
                              selected: purpose == 'RENT',
                              onSelected: (_) =>
                                  setState(() => purpose = 'RENT'),
                            ),
                            ActionChip(
                              label: const Text('Sell'),
                              onPressed: () => context.go('/post'),
                            ),
                          ],
                        ),
                        TextField(
                          controller: query,
                          textInputAction: TextInputAction.search,
                          onSubmitted: (_) => explore({'city': ?selected}),
                          decoration: InputDecoration(
                            labelText: 'Locality or project',
                            suffixIcon: IconButton(
                              tooltip: 'Search',
                              onPressed: () => explore({'city': ?selected}),
                              icon: const Icon(Icons.search),
                            ),
                          ),
                          onChanged: (value) {
                            debounce?.cancel();
                            debounce = Timer(
                              const Duration(milliseconds: 320),
                              () {
                                if (mounted) {
                                  setState(() => suggestions = value.trim());
                                }
                              },
                            );
                          },
                        ),
                        if (suggestions.length >= 2)
                          ref
                              .watch(
                                feed(
                                  Uri(
                                    path: 'properties',
                                    queryParameters: {
                                      'q': suggestions,
                                      'purpose': purpose,
                                      'city': ?selected,
                                      'size': '4',
                                    },
                                  ).toString(),
                                ),
                              )
                              .when(
                                data: (value) => Wrap(
                                  spacing: 6,
                                  children: rows(value['items'])
                                      .expand(
                                        (p) => [
                                          p['project'],
                                          p['locality']?['name'],
                                        ],
                                      )
                                      .whereType<String>()
                                      .toSet()
                                      .take(6)
                                      .map(
                                        (name) => ActionChip(
                                          label: Text(name),
                                          onPressed: () => explore({
                                            'q': name,
                                            'city': ?selected,
                                          }),
                                        ),
                                      )
                                      .toList(),
                                ),
                                loading: () => const LinearProgressIndicator(),
                                error: (e, s) => const SizedBox.shrink(),
                              ),
                      ],
                    ),
                  ),
                  Text(
                    'Explore by property type',
                    style: Theme.of(context).textTheme.titleLarge,
                  ),
                  Wrap(
                    spacing: 7,
                    children: rows(values['categories'])
                        .map(
                          (c) => ActionChip(
                            label: Text(c['name']),
                            onPressed: () => explore({
                              'category': c['id'],
                              'city': ?selected,
                            }),
                          ),
                        )
                        .toList(),
                  ),
                  Text(
                    'Popular localities',
                    style: Theme.of(context).textTheme.titleLarge,
                  ),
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
          _HomeFeed(
            title: 'Featured properties',
            path:
                'properties?featured=true&size=3${city == null ? '' : '&city=${Uri.encodeQueryComponent(city!)}'}',
          ),
          const SizedBox(height: 17),
          Text('Shop by budget', style: Theme.of(context).textTheme.titleLarge),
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
            Text(
              'Recently viewed',
              style: Theme.of(context).textTheme.titleLarge,
            ),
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

class _HomeFeed extends ConsumerWidget {
  const _HomeFeed({required this.title, required this.path});
  final String title, path;
  @override
  Widget build(BuildContext context, WidgetRef ref) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 14),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(title, style: Theme.of(context).textTheme.titleLarge),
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
          padding: const EdgeInsets.all(12),
          child: Row(
            children: [
              Expanded(
                child: TextField(
                  controller: query,
                  decoration: const InputDecoration(
                    prefixIcon: Icon(Icons.search),
                    labelText: 'Search properties',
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
                  return ListView(
                    padding: const EdgeInsets.fromLTRB(12, 0, 12, 12),
                    children: [
                      Text('$total properties'),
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
        data: (data) => ListView(
          padding: const EdgeInsets.all(14),
          children: [
            Text(title, style: Theme.of(context).textTheme.headlineSmall),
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

  @override
  Widget build(BuildContext context) {
    final pics = pictures(p);
    final facts = <String, dynamic>{
      'Category': p['category']?['name'],
      'BHK': p['bhk'],
      'Carpet area': p['area'] == null
          ? null
          : '${p['area']} ${p['areaUnit']?['name'] ?? ''}',
      'Built-up area': p['builtUpArea'],
      'Bedrooms': p['bedrooms'],
      'Bathrooms': p['bathrooms'],
      'Balconies': p['balconies'],
      'Floor': p['floor'] == null
          ? null
          : '${p['floor']} of ${p['totalFloors'] ?? '—'}',
      'Facing': p['facing']?['name'],
      'Parking': p['parking'],
      'Furnishing': p['furnishing']?['name'],
      'Construction': readable(p['construction']),
      'Age': p['age'] == null ? null : '${p['age']} years',
      'Maintenance': p['maintenance'] == null ? null : money(p['maintenance']),
      'Deposit': p['deposit'] == null ? null : money(p['deposit']),
      'Available from': p['availableAt']?.toString().split('T').first,
      'Listed': p['publishedAt']?.toString().split('T').first,
    };
    final signed = ref.watch(sessionProvider).value ?? false;
    final favourites = signed ? ref.watch(feed('favourites')).value : null;
    final saved =
        favourites is List && rows(favourites).any((f) => f['id'] == p['id']);
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        if (pics.isNotEmpty)
          SizedBox(
            height: 236,
            child: PageView.builder(
              itemCount: pics.length,
              itemBuilder: (context, index) => InkWell(
                onTap: () => showDialog<void>(
                  context: context,
                  builder: (context) => Dialog.fullscreen(
                    child: Scaffold(
                      appBar: AppBar(
                        title: Text('${index + 1} of ${pics.length}'),
                      ),
                      body: InteractiveViewer(
                        child: Center(child: MarketImage(pics[index])),
                      ),
                    ),
                  ),
                ),
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(12),
                  child: MarketImage(pics[index], width: double.infinity),
                ),
              ),
            ),
          ),
        const SizedBox(height: 14),
        Text('${p['title']}', style: Theme.of(context).textTheme.headlineSmall),
        Text(
          '${money(p['price'])}${p['purpose'] == 'RENT' ? ' / month' : ''}',
          style: const TextStyle(
            fontSize: 25,
            color: navy,
            fontWeight: FontWeight.bold,
          ),
        ),
        Text('${p['address'] ?? ''} · ${place(p)} ${p['pin'] ?? ''}'),
        if (p['demo'] == true) const Text('Demonstration listing'),
        const SizedBox(height: 10),
        Wrap(
          spacing: 6,
          runSpacing: 6,
          children: facts.entries
              .where((e) => e.value != null && e.value != '')
              .map((e) => Chip(label: Text('${e.key} · ${e.value}')))
              .toList(),
        ),
        const SizedBox(height: 12),
        Text(p['description'] ?? ''),
        const SizedBox(height: 12),
        Wrap(
          spacing: 6,
          children: rows(p['amenities'])
              .map((a) => Chip(label: Text(a['amenity']['name'])))
              .toList(),
        ),
        ListTile(
          contentPadding: EdgeInsets.zero,
          title: Text(p['contactName'] ?? 'Advertiser'),
          subtitle: Text(readable(p['listedBy'])),
          leading: const Icon(Icons.person_outline),
        ),
        Wrap(
          spacing: 8,
          children: [
            if (p['demo'] != true) ...[
              FilledButton.icon(
                onPressed: () => act('CALL'),
                icon: const Icon(Icons.call),
                label: const Text('Call'),
              ),
              OutlinedButton(
                onPressed: () => act('WHATSAPP'),
                child: const Text('WhatsApp'),
              ),
            ],
            FilledButton(
              onPressed: () => act('enquiries'),
              child: const Text('Send enquiry'),
            ),
            OutlinedButton.icon(
              onPressed: () => runAction(context, () async {
                if (!signed) {
                  openLogin(context);
                  return;
                }
                await ref
                    .read(apiProvider)
                    .call('favourites/${p['id']}', saved ? 'DELETE' : 'PUT');
                ref.invalidate(feed('favourites'));
              }),
              icon: Icon(saved ? Icons.favorite : Icons.favorite_border),
              label: Text(saved ? 'Saved' : 'Save'),
            ),
            TextButton(
              onPressed: () async {
                await Clipboard.setData(
                  ClipboardData(text: photoUrl(propertyRoute(p))),
                );
                if (context.mounted) {
                  ScaffoldMessenger.of(
                    context,
                  ).showSnackBar(const SnackBar(content: Text('Link copied.')));
                }
              },
              child: const Text('Copy link'),
            ),
            TextButton(
              onPressed: () => act('report'),
              child: const Text('Report'),
            ),
          ],
        ),
        if (p['locality']?['city']?['name'] is String) _Similar(property: p),
      ],
    );
  }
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
        Text('Your account', style: Theme.of(context).textTheme.headlineSmall),
        if (!signed)
          FilledButton(
            onPressed: () => openLogin(context),
            child: const Text('Sign in'),
          ),
        if (signed) ...[
          const _ProfileSummary(),
          for (final entry in {
            'My properties': '/listings',
            'Enquiries': '/enquiries',
            'Notifications': '/notifications',
            'Settings': '/settings',
          }.entries)
            ListTile(
              title: Text(entry.key),
              trailing: const Icon(Icons.chevron_right),
              onTap: () => context.push(entry.value),
            ),
        ],
        for (final entry in {
          'Help and support': 'support',
          'Privacy policy': 'privacy',
          'Terms and conditions': 'terms',
        }.entries)
          ListTile(
            title: Text(entry.key),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => context.push('/info/${entry.value}'),
          ),
      ],
    );
  }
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
        data: (v) => ListTile(
          contentPadding: EdgeInsets.zero,
          title: Text(v['name']),
          subtitle: Text(v['email']),
        ),
      );
}

class AccountRecords extends ConsumerStatefulWidget {
  const AccountRecords({super.key, required this.kind});
  final String kind;
  @override
  ConsumerState<AccountRecords> createState() => _AccountRecordsState();
}

class _AccountRecordsState extends ConsumerState<AccountRecords> {
  int page = 1;
  String filter = '';
  @override
  Widget build(BuildContext context) {
    final kind = widget.kind;
    final path = kind == 'notifications'
        ? kind
        : Uri(
            path: kind,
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
      body: ref
          .watch(feed(path))
          .when(
            loading: () => const Center(child: CircularProgressIndicator()),
            error: (e, s) => Retry(
              message: errorMessage(e),
              retry: () => ref.invalidate(feed(path)),
            ),
            data: (data) {
              final source = rows(data);
              final items = source;
              return ListView(
                padding: const EdgeInsets.all(14),
                children: [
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
                                    s.isEmpty ? 'All statuses' : readable(s),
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
                        ? _lead(context, path, r)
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
            Text('${readable(status)} · ${r['_count']['enquiries']} enquiries'),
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
                final value = await showDialog<String>(
                  context: context,
                  builder: (context) => AlertDialog(
                    title: const Text('Permanently delete your account?'),
                    content: TextField(
                      obscureText: true,
                      decoration: const InputDecoration(
                        labelText: 'Confirm password',
                      ),
                      onChanged: (v) => password = v,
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
                await runAction(context, () async {
                  await ref.read(sessionProvider.notifier).delete(value);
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

class Info extends ConsumerWidget {
  const Info({super.key, required this.item});
  final String item;
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final title =
        {
          'support': 'Help and support',
          'privacy': 'Privacy policy',
          'terms': 'Terms and conditions',
        }[item] ??
        'Information';
    return Scaffold(
      appBar: AppBar(title: Text(title)),
      body: ref
          .watch(settingsProvider)
          .when(
            loading: () => const Center(child: CircularProgressIndicator()),
            error: (e, s) => Retry(
              message: errorMessage(e),
              retry: () => ref.invalidate(settingsProvider),
            ),
            data: (settings) => ListView(
              padding: const EdgeInsets.all(18),
              children: [
                if (settings[item] is String &&
                    (settings[item] as String).isNotEmpty)
                  Text(settings[item])
                else if (item == 'support')
                  const Text(
                    'For property-related questions, send an enquiry from the listing page. Use Report on a listing to flag a problem.',
                  )
                else
                  Text(
                    item == 'privacy'
                        ? 'Nivara stores account details, saved listings and browsing history to provide marketplace features. Advertisers receive enquiry details when you contact them. You can delete your account in Settings.'
                        : 'Advertisers are responsible for the accuracy and authority of their listings. Verify property details independently before entering any agreement.',
                  ),
                if (item == 'support') ...[
                  if (settings['email'] is String &&
                      (settings['email'] as String).isNotEmpty)
                    TextButton(
                      onPressed: () => launchUrl(
                        Uri(scheme: 'mailto', path: settings['email']),
                      ),
                      child: Text(settings['email']),
                    ),
                  if (settings['phone'] is String &&
                      (settings['phone'] as String).isNotEmpty)
                    TextButton(
                      onPressed: () => launchUrl(
                        Uri(scheme: 'tel', path: settings['phone']),
                      ),
                      child: Text(settings['phone']),
                    ),
                ],
              ],
            ),
          ),
    );
  }
}
