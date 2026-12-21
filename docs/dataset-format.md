# Dataset format

Upload a ZIP containing `data.yaml`, images, and YOLO text labels. Common `train`, `val`/`valid`, and optional `test` layouts are supported, including Roboflow-style exports. Train and validation splits are required. The importer rejects absolute/external paths and unsafe ZIP entries, stores a versioned copy, and preserves the original numeric `names` index mapping.

The future engine consumes paths relative to the stored dataset-version directory; it must not follow paths from the uploaded YAML outside that directory.
