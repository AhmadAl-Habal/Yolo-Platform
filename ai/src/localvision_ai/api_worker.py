"""One durable compute operation per child process."""

from __future__ import annotations

import json
from pathlib import Path
import sys
import traceback
from time import sleep

from .api import RUNS, STORAGE, area_path, job_dir, now, read_job, trusted_model, write_job
from .config import TrainConfig
from .evaluation import evaluate
from .inference import infer
from .hardware import cuda_oom
from .training import train, resume


def run(job_id: str) -> None:
    specification = json.loads((job_dir(job_id) / "spec.json").read_text(encoding="utf-8"))
    for _ in range(100):
        status = read_job(job_id)
        if status.get("pid"):
            break
        sleep(0.05)
    else:
        raise RuntimeError("Job process handoff did not complete")
    status.update(state="running", startedAt=now())
    write_job(job_id, status)
    try:
        if status["type"] == "training":
            settings = specification["configuration"].copy()
            for key in ("data", "storage_root", "runs_root"):
                settings[key] = Path(settings[key])
            config = TrainConfig(**settings)
            directory = (resume(area_path("runs", config.resume_run_key or "") / "weights" / "last.pt", job_id=job_id)
                         if config.init_mode == "resume" else train(config, run_name=status["runDirectory"]))
            validation = evaluate(directory / "weights" / "best.pt", config.data, config.storage_root,
                                  config.device, config.imgsz, config.batch, "val")
            dataset = json.loads((directory / "run.json").read_text(encoding="utf-8"))["dataset"]
            test = None
            if "test" in dataset["splits"]:
                test = evaluate(directory / "weights" / "best.pt", config.data, config.storage_root,
                                config.device, config.imgsz, config.batch, "test")
            result = {"runKey": directory.name, "checkpointKey": f"{directory.name}/weights/best.pt",
                      "manifest": json.loads((directory / "manifest.json").read_text(encoding="utf-8")),
                      "validation": json.loads(validation.read_text(encoding="utf-8")),
                      "test": json.loads(test.read_text(encoding="utf-8")) if test else None,
                      "run": json.loads((directory / "run.json").read_text(encoding="utf-8"))}
        else:
            artifact, manifest = trusted_model(specification["modelKey"])
            images = [area_path("images", key) for key in specification["imageKeys"]]
            output_root = area_path("analysis", job_id)
            output_root.mkdir(parents=True, exist_ok=True)
            output = infer(artifact, images, output_root, specification["device"],
                           specification["confidence"], specification["iou"], specification.get("identifierConfig"))
            predictions = json.loads(output.read_text(encoding="utf-8"))
            for record, image_id in zip(predictions["images"], specification["imageIds"], strict=True):
                record["imageId"] = image_id
                record["annotatedKey"] = f"{job_id}/{output.parent.name}/{Path(record['annotatedImage']).name}"
                record.pop("source", None)
                record.pop("annotatedImage", None)
            predictions.pop("model", None)
            result = {"predictions": predictions, "modelManifest": {key: manifest.get(key) for key in ("sha256", "architecture", "classMapping", "format")},
                      "resultKey": f"{job_id}/{output.parent.name}/results.json"}
        status = read_job(job_id)
        if status["state"] == "cancelled":
            return
        if status["type"] == "training":
            status.update(epoch=result["run"]["epochsCompleted"], elapsedSeconds=result["run"]["durationSeconds"],
                          estimatedRemainingSeconds=0)
        status.update(state="completed", progress=100, result=result, finishedAt=now())
        write_job(job_id, status)
    except BaseException as error:
        traceback.print_exc()
        status = read_job(job_id)
        if status["state"] != "cancelled":
            status.update(state="interrupted" if isinstance(error, KeyboardInterrupt) else "failed",
                          error="CUDA_OUT_OF_MEMORY" if cuda_oom(error) else str(error), finishedAt=now())
            write_job(job_id, status)
        raise


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Expected one job identifier")
    run(sys.argv[1])
