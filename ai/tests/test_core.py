from __future__ import annotations

import json
from pathlib import Path

from PIL import Image
import pytest

from localvision_ai.artifacts import model_manifest, write_json
from localvision_ai.config import TrainConfig, safe_run_name
from localvision_ai.datasets import annotation, class_names, load_dataset, write_training_yaml
from localvision_ai.evaluation import metric_payload
from localvision_ai.inference import detection_record


def dataset(tmp_path: Path) -> Path:
    root = tmp_path / "بيانات"
    for split, color in (("train", "red"), ("val", "blue"), ("test", "green")):
        image = root / "images" / split / "sample.png"
        image.parent.mkdir(parents=True)
        Image.new("RGB", (16, 16), color).save(image)
        label = root / "labels" / split / "sample.txt"
        label.parent.mkdir(parents=True)
        label.write_text("1 0.5 0.5 0.5 0.5\n", encoding="utf-8")
    yaml = root / "data.yaml"
    yaml.write_text("train: images/train\nval: images/val\ntest: images/test\nnames: {0: person, 1: helmet}\n", encoding="utf-8")
    return yaml


def test_dataset_validation_unicode_and_generic_names(tmp_path: Path) -> None:
    data = dataset(tmp_path)
    info = load_dataset(data, tmp_path)
    assert info.names == ["person", "helmet"]
    assert info.image_counts == {"train": 1, "val": 1, "test": 1}
    assert info.annotation_counts == {"train": 1, "val": 1, "test": 1}
    assert class_names({"1": "B", "0": "A"}) == ["A", "B"]


def test_dataset_rejects_bad_labels_and_cross_split_duplicates(tmp_path: Path) -> None:
    data = dataset(tmp_path)
    label = data.parent / "labels" / "train" / "sample.txt"
    label.write_text("2 0.5 0.5 0.5 0.5\n", encoding="utf-8")
    with pytest.raises(ValueError, match="unknown class"):
        load_dataset(data, tmp_path)
    label.write_text("1 0.5 0.5 0.5 0.5\n", encoding="utf-8")
    (data.parent / "images" / "val" / "sample.png").write_bytes((data.parent / "images" / "train" / "sample.png").read_bytes())
    with pytest.raises(ValueError, match="Identical images"):
        load_dataset(data, tmp_path)
    with pytest.raises(ValueError, match="boundary"):
        annotation("1 0.9 0.5 0.5 0.2", 2)


def test_roboflow_sibling_paths_are_normalized_without_changing_original_yaml(tmp_path: Path) -> None:
    root = tmp_path / "forklift"
    original = "train: ../train/images\nval: ../valid/images\ntest: ../test/images\nnc: 1\nnames: ['forklift']\nroboflow:\n  license: CC BY 4.0\n"
    for split, color in (("train", "red"), ("valid", "blue"), ("test", "green")):
        image = root / split / "images" / "sample.png"
        image.parent.mkdir(parents=True)
        Image.new("RGB", (16, 16), color).save(image)
        label = root / split / "labels" / "sample.txt"
        label.parent.mkdir(parents=True)
        label.write_text("0 0.5 0.5 0.5 0.5\n", encoding="utf-8")
    yaml = root / "data.yaml"
    yaml.write_text(original, encoding="utf-8")
    info = load_dataset(yaml, tmp_path)
    assert info.names == ["forklift"]
    assert info.image_counts == {"train": 1, "val": 1, "test": 1}
    assert info.annotation_counts == {"train": 1, "val": 1, "test": 1}
    normalized = write_training_yaml(info, root / "training.yaml").read_text(encoding="utf-8")
    assert str(root / "train" / "images") in normalized
    assert str(root / "valid" / "images") in normalized
    assert yaml.read_text(encoding="utf-8") == original


def test_split_paths_cannot_escape_dataset_root(tmp_path: Path) -> None:
    root = tmp_path / "dataset"
    root.mkdir()
    (root / "data.yaml").write_text("train: ../../train/images\nval: images/val\nnames: [forklift]\n", encoding="utf-8")
    with pytest.raises(ValueError, match="Unsafe or unsupported train split path"):
        load_dataset(root / "data.yaml", tmp_path)
    (root / "data.yaml").write_text("train: ../train/images\nval: images/val\nnames: [forklift]\n", encoding="utf-8")
    with pytest.raises(ValueError, match="Missing train image directory"):
        load_dataset(root / "data.yaml", tmp_path)


def test_config_and_artifact_manifest(tmp_path: Path) -> None:
    config = TrainConfig(tmp_path / "data.yaml", tmp_path, tmp_path / "runs")
    assert config.official_weights == "yolo11n.pt"
    assert config.epochs == 3 and config.patience == 12
    with pytest.raises(ValueError):
        TrainConfig(tmp_path, tmp_path, tmp_path, architecture="yolov8")
    with pytest.raises(ValueError):
        safe_run_name("../escape")
    weight = tmp_path / "best.pt"
    weight.write_bytes(b"checkpoint")
    manifest = model_manifest(weight, ["person", "helmet"], "yolo11n", tmp_path / "data.yaml")
    assert manifest["bytes"] == 10
    assert manifest["classMapping"][1] == {"index": 1, "name": "helmet"}
    assert json.loads(write_json(tmp_path / "manifest.json", manifest).read_text(encoding="utf-8"))["sha256"] == manifest["sha256"]


class Boxes:
    mp = 0.5
    mr = 0.4
    map50 = 0.3
    map = 0.2
    ap_class_index = [1]

    def class_result(self, position: int) -> tuple[float, float, float, float]:
        assert position == 0
        return 0.9, 0.8, 0.7, 0.6


def test_metric_and_inference_serialization() -> None:
    metrics = metric_payload(Boxes(), ["person", "helmet"], "test", 1.23, [{"epoch": 1.0}], [[1.0, 0.0]])
    assert json.loads(json.dumps(metrics))["perClass"][0]["name"] == "helmet"
    assert metrics["trainingHistory"] == [{"epoch": 1.0}]
    record = detection_record(1, "helmet", 0.75, [1.0, 2.0, 3.0, 4.0], [0.5, 0.5, 0.2, 0.2])
    assert json.loads(json.dumps(record))["boxNormalizedXYWH"]["width"] == 0.2
    with pytest.raises(ValueError):
        detection_record(0, "person", 1.5, [0, 0, 1, 1], [0.5, 0.5, 0.2, 0.2])
