# Future model package format

A versioned transfer package should contain an opaque artifact, manifest version, model name/version, format (`PYTORCH`, `ONNX`, or `OPENVINO`), checksum, project and dataset-version references, immutable class mapping, training configuration, evaluation metrics, and optional knowledge records. The future engine performs conversion and validation; the web platform records metadata and serves authorized files.
