import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';

import 'api.dart';
import 'design.dart';
import 'main.dart' show Retry;
import 'market.dart';

const stepNames = [
  'Listing purpose',
  'Property information',
  'Location',
  'Configuration',
  'Pricing',
  'Amenities and description',
  'Photographs',
  'Contact information',
  'Review and submit',
];

class Wizard extends ConsumerWidget {
  const Wizard({super.key, this.id});
  final String? id;
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final master = ref.watch(mastersProvider);
    final listing = id == null
        ? const AsyncData<dynamic>(null)
        : ref.watch(feed('listings/$id'));
    if (master.isLoading || listing.isLoading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (master.hasError || listing.hasError) {
      return Retry(
        message: errorMessage((master.error ?? listing.error)!),
        retry: () {
          ref.invalidate(mastersProvider);
          if (id != null) ref.invalidate(feed('listings/$id'));
        },
      );
    }
    return _WizardForm(
      master: master.requireValue,
      existing: listing.requireValue,
    );
  }
}

class _WizardForm extends ConsumerStatefulWidget {
  const _WizardForm({required this.master, required this.existing});
  final RowData master;
  final RowData? existing;
  @override
  ConsumerState<_WizardForm> createState() => _WizardFormState();
}

class _WizardFormState extends ConsumerState<_WizardForm> {
  final form = GlobalKey<FormState>();
  late final RowData data;
  late List<String> photos, amenities;
  String? id, state, city;
  String segment = 'RESIDENTIAL', notice = '';
  int step = 0;
  bool busy = false;
  List<RowData> master(String key) => rows(widget.master[key] ?? []);
  @override
  void initState() {
    super.initState();
    final existing = widget.existing ?? {};
    const keys = [
      'purpose',
      'categoryId',
      'localityId',
      'furnishingId',
      'facingId',
      'areaUnitId',
      'listedBy',
      'title',
      'project',
      'address',
      'pin',
      'latitude',
      'longitude',
      'bhk',
      'bedrooms',
      'bathrooms',
      'balconies',
      'floor',
      'totalFloors',
      'parking',
      'age',
      'construction',
      'area',
      'builtUpArea',
      'price',
      'deposit',
      'maintenance',
      'negotiable',
      'availableAt',
      'description',
      'contactName',
      'phone',
      'whatsapp',
      'contactEmail',
    ];
    data = {
      'purpose': 'BUY',
      'listedBy': 'OWNER',
      if (master('areaUnits').isNotEmpty)
        'areaUnitId': master('areaUnits').first['id'],
      for (final key in keys)
        if (existing[key] != null) key: existing[key],
    };
    if (data['availableAt'] != null) {
      data['availableAt'] = data['availableAt'].toString().split('T').first;
    }
    photos = pictures(existing);
    amenities = rows(existing['amenities'] ?? [])
        .map((a) => a['amenityId'] as String)
        .toList();
    id = existing['id'];
    segment = existing['category']?['segment'] ?? 'RESIDENTIAL';
    city =
        existing['locality']?['cityId'] ?? master('cities').firstOrNull?['id'];
    state =
        existing['locality']?['city']?['stateId'] ??
        master('cities').firstOrNull?['stateId'];
  }

  Widget select(
    String key,
    String label,
    List<RowData> options, {
    bool requiredField = false,
    void Function(String?)? custom,
    String? value,
    String? fieldKey,
  }) {
    final selected = value ?? data[key];
    return DropdownButtonFormField<String>(
      key: ValueKey(fieldKey ?? key),
      initialValue: options.any((r) => r['id'] == selected)
          ? selected as String
          : null,
      isExpanded: true,
      decoration: InputDecoration(labelText: label),
      items: options
          .map(
            (r) => DropdownMenuItem<String>(
              value: r['id'],
              child: Text(r['name']),
            ),
          )
          .toList(),
      validator: (v) => requiredField && v == null ? 'Choose $label' : null,
      onChanged: (v) {
        setState(() {
          if (custom != null) {
            custom(v);
          } else {
            data[key] = v;
          }
        });
      },
    );
  }

  List<RowData> options(Map<String, String> input) => input.entries
      .map((e) => <String, dynamic>{'id': e.key, 'name': e.value})
      .toList();
  Widget input(
    String key,
    String label, {
    bool requiredField = false,
    bool numeric = false,
    int lines = 1,
    TextInputType? keyboard,
  }) => TextFormField(
    key: ValueKey(key),
    initialValue: data[key]?.toString(),
    decoration: InputDecoration(labelText: label),
    keyboardType:
        keyboard ??
        (numeric
            ? const TextInputType.numberWithOptions(decimal: true, signed: true)
            : TextInputType.text),
    maxLines: lines,
    onChanged: (v) => data[key] = v.trim(),
    validator: (v) {
      final text = v?.trim() ?? '';
      if (requiredField && text.isEmpty) return 'Enter $label';
      if (text.isEmpty) return null;
      if (numeric && double.tryParse(text) == null) {
        return 'Enter a valid number';
      }
      if (key == 'pin' && !RegExp(r'^\d{6}$').hasMatch(text)) {
        return 'Enter a six-digit PIN code';
      }
      if (key == 'title' && text.length < 8) {
        return 'Enter at least eight characters';
      }
      if (key == 'description' && text.length < 20) {
        return 'Enter at least 20 characters';
      }
      if (['phone', 'whatsapp'].contains(key) &&
          !RegExp(r'^\+?\d{10,15}$').hasMatch(text)) {
        return 'Enter a valid phone number';
      }
      if (key == 'availableAt' &&
          (!RegExp(r'^\d{4}-\d{2}-\d{2}$').hasMatch(text) ||
              DateTime.tryParse(text) == null)) {
        return 'Use YYYY-MM-DD';
      }
      return null;
    },
  );
  Future<void> save(bool submit) async {
    setState(() {
      busy = true;
      notice = '';
    });
    final api = ref.read(apiProvider);
    try {
      final result = await api.call(
        id == null ? 'listings' : 'listings/$id',
        id == null ? 'POST' : 'PATCH',
        {
          for (final pair in data.entries)
            if (pair.value != null && pair.value != '') pair.key: pair.value,
          'imageUrls': photos,
          'amenityIds': amenities,
          'submit': submit,
        },
      );
      id = result['id'];
      ref.invalidate(feed('listings?page=1'));
      if (!mounted) return;
      if (submit) {
        context.go('/profile');
        context.push('/listings');
      } else {
        setState(
          () => notice = result['status'] == 'PENDING'
              ? 'Changes saved and sent for review.'
              : 'Draft saved.',
        );
      }
    } catch (e) {
      if (mounted) setState(() => notice = errorMessage(e));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> upload() async {
    setState(() {
      busy = true;
      notice = '';
    });
    try {
      final selected = await ImagePicker().pickMultiImage(
        maxWidth: 1800,
        maxHeight: 1400,
        imageQuality: 82,
      );
      for (final file in selected) {
        if (photos.length >= 12) {
          throw Exception('Up to 12 photos are allowed.');
        }
        final bytes = await file.readAsBytes();
        if (bytes.length > 4194304) {
          throw Exception('Choose images under 4 MB.');
        }
        if (!mounted) return;
        final result = await ref
            .read(apiProvider)
            .call(
              'uploads',
              'POST',
              FormData.fromMap({
                'image': MultipartFile.fromBytes(bytes, filename: file.name),
              }),
            );
        if (mounted) setState(() => photos.add(result['url']));
      }
    } catch (e) {
      if (mounted) setState(() => notice = errorMessage(e));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  List<Widget> fields() {
    final hasRooms = master('categories')
        .any((r) => r['id'] == data['categoryId'] && r['hasRooms'] == true);
    switch (step) {
      case 0:
        return [
          select(
            'purpose',
            'Purpose',
            options({'BUY': 'Sell', 'RENT': 'Rent'}),
            requiredField: true,
          ),
        ];
      case 1:
        return [
          select(
            'segment',
            'Segment',
            options({'RESIDENTIAL': 'Residential', 'COMMERCIAL': 'Commercial'}),
            value: segment,
            custom: (v) {
              segment = v ?? 'RESIDENTIAL';
              data.remove('categoryId');
            },
          ),
          select(
            'categoryId',
            'Category',
            master('categories')
                .where((row) => row['segment'] == segment)
                .toList(),
            requiredField: true,
            fieldKey: 'category-$segment',
          ),
          select(
            'listedBy',
            'Listed by',
            options({
              'OWNER': 'Owner',
              'BROKER': 'Broker',
              'BUILDER': 'Builder',
            }),
            requiredField: true,
          ),
          input('title', 'Property title', requiredField: true),
          input('project', 'Project or society'),
        ];
      case 2:
        return [
          select(
            'state',
            'State',
            master('states'),
            value: state,
            requiredField: true,
            custom: (v) {
              state = v;
              city = null;
              data.remove('localityId');
            },
          ),
          select(
            'city',
            'City',
            master('cities').where((r) => r['stateId'] == state).toList(),
            value: city,
            requiredField: true,
            fieldKey: 'city-$state',
            custom: (v) {
              city = v;
              data.remove('localityId');
            },
          ),
          select(
            'localityId',
            'Locality',
            master('localities').where((r) => r['cityId'] == city).toList(),
            requiredField: true,
            fieldKey: 'locality-$city',
          ),
          input('address', 'Address', requiredField: true),
          input(
            'pin',
            'PIN code',
            requiredField: true,
            keyboard: TextInputType.number,
          ),
          input('latitude', 'Latitude', numeric: true),
          input('longitude', 'Longitude', numeric: true),
        ];
      case 3:
        return [
          if (hasRooms) ...[
            input('bhk', 'BHK', numeric: true),
            input('bedrooms', 'Bedrooms', numeric: true, requiredField: true),
            input('bathrooms', 'Bathrooms', numeric: true, requiredField: true),
            input('balconies', 'Balconies', numeric: true),
          ],
          input('area', 'Carpet area', numeric: true, requiredField: true),
          input('builtUpArea', 'Built-up area', numeric: true),
          select(
            'areaUnitId',
            'Area unit',
            master('areaUnits'),
            requiredField: true,
          ),
          input('floor', 'Floor number', numeric: true),
          input('totalFloors', 'Total floors', numeric: true),
          select('facingId', 'Facing', master('facings')),
          select('furnishingId', 'Furnishing', master('furnishings')),
          input('parking', 'Parking spaces', numeric: true),
          select(
            'construction',
            'Construction status',
            options({
              'READY': 'Ready to move',
              'UNDER_CONSTRUCTION': 'Under construction',
            }),
            requiredField: true,
          ),
          input('age', 'Age in years', numeric: true),
        ];
      case 4:
        return [
          input(
            'price',
            data['purpose'] == 'RENT'
                ? 'Monthly rent (₹)'
                : 'Expected price (₹)',
            numeric: true,
            requiredField: true,
          ),
          if (data['purpose'] == 'RENT')
            input('deposit', 'Security deposit (₹)', numeric: true),
          input('maintenance', 'Maintenance (₹)', numeric: true),
          input('availableAt', 'Available from (YYYY-MM-DD)'),
          CheckboxListTile(
            title: const Text('Negotiable'),
            value: data['negotiable'] == true,
            onChanged: (v) => setState(() => data['negotiable'] = v ?? false),
          ),
        ];
      case 5:
        return [
          Wrap(
            spacing: 6,
            children: master('amenities')
                .map(
                  (a) => FilterChip(
                    label: Text(a['name']),
                    selected: amenities.contains(a['id']),
                    onSelected: (selected) => setState(() {
                      if (selected) {
                        amenities.add(a['id']);
                      } else {
                        amenities.remove(a['id']);
                      }
                    }),
                  ),
                )
                .toList(),
          ),
          input(
            'description',
            'Property description',
            requiredField: true,
            lines: 5,
          ),
        ];
      case 6:
        return [
          if (photos.isNotEmpty)
            ClipRRect(
              borderRadius: BorderRadius.circular(16),
              child: SizedBox(
                height: 182,
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    MarketImage(photos.first),
                    const Positioned(
                      top: 9,
                      left: 9,
                      child: Tag(
                        'Cover photo',
                        color: plum,
                        background: accent,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          OutlinedButton.icon(
            onPressed: busy ? null : upload,
            icon: const Icon(Icons.add_a_photo),
            label: const Text('Upload photos'),
          ),
          ...photos.indexed.map(
            (entry) => ListTile(
              leading: MarketImage(entry.$2, height: 50, width: 60),
              title: Text(
                entry.$1 == 0 ? 'Cover photo' : 'Photo ${entry.$1 + 1}',
              ),
              subtitle: entry.$1 > 0
                  ? Wrap(
                      children: [
                        TextButton(
                          onPressed: busy
                              ? null
                              : () => setState(() {
                                  final image = photos.removeAt(entry.$1);
                                  photos.insert(0, image);
                                }),
                          child: const Text('Make cover'),
                        ),
                        TextButton(
                          onPressed: busy
                              ? null
                              : () => setState(() {
                                  final image = photos.removeAt(entry.$1);
                                  photos.insert(entry.$1 - 1, image);
                                }),
                          child: const Text('Move up'),
                        ),
                      ],
                    )
                  : null,
              trailing: IconButton(
                tooltip: 'Remove photo',
                onPressed: busy
                    ? null
                    : () => setState(() => photos.removeAt(entry.$1)),
                icon: const Icon(Icons.delete_outline),
              ),
            ),
          ),
        ];
      case 7:
        return [
          input('contactName', 'Contact name', requiredField: true),
          input(
            'phone',
            'Mobile number',
            requiredField: true,
            keyboard: TextInputType.phone,
          ),
          input('whatsapp', 'WhatsApp number', keyboard: TextInputType.phone),
          input(
            'contactEmail',
            'Email address',
            keyboard: TextInputType.emailAddress,
          ),
        ];
      default:
        return [
          Text(
            data['title'] ?? 'Untitled listing',
            style: Theme.of(context).textTheme.titleLarge,
          ),
          for (final entry in data.entries.where(
            (e) => e.value != null && e.value != '',
          ))
            Text(
              '${entry.key.replaceAllMapped(RegExp(r'[A-Z]'), (m) => ' ${m[0]!.toLowerCase()}')}: ${widget.master.values.expand((v) => rows(v)).where((r) => r['id'] == entry.value).firstOrNull?['name'] ?? entry.value}',
            ),
          if (photos.isNotEmpty)
            MarketImage(photos.first, height: 180, width: double.infinity),
          const Text(
            'The listing will be reviewed before it appears in search.',
          ),
        ];
    }
  }

  @override
  Widget build(BuildContext context) => ListView(
    padding: const EdgeInsets.all(16),
    children: [
      Text(
        'Step ${step + 1} of ${stepNames.length}',
        style: const TextStyle(color: demoTone, fontWeight: FontWeight.w700),
      ),
      const SizedBox(height: 6),
      Semantics(
        label: 'Step ${step + 1} of ${stepNames.length}',
        child: Row(
          spacing: 4,
          children: [
            for (var i = 0; i < stepNames.length; i++)
              Expanded(
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    color: i <= step ? demoTone : line,
                    borderRadius: BorderRadius.circular(4),
                  ),
                  child: const SizedBox(height: 5),
                ),
              ),
          ],
        ),
      ),
      const SizedBox(height: 12),
      EditorialTitle(stepNames[step]),
      const SizedBox(height: 12),
      Form(
        key: form,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: 12,
          children: fields(),
        ),
      ),
      if (notice.isNotEmpty)
        Padding(
          padding: const EdgeInsets.symmetric(vertical: 10),
          child: Text(notice),
        ),
      if (busy) const LinearProgressIndicator(),
      Wrap(
        spacing: 8,
        children: [
          if (step > 0)
            TextButton(
              onPressed: busy ? null : () => setState(() => step--),
              child: const Text('Back'),
            ),
          OutlinedButton(
            onPressed: busy ? null : () => save(false),
            child: const Text('Save draft'),
          ),
          FilledButton(
            onPressed: busy
                ? null
                : () {
                    if (!form.currentState!.validate()) return;
                    if (step == stepNames.length - 1) {
                      save(true);
                    } else {
                      setState(() => step++);
                    }
                  },
            child: Text(
              step == stepNames.length - 1 ? 'Submit for approval' : 'Continue',
            ),
          ),
        ],
      ),
    ],
  );
}
