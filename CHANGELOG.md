# Changelog

## Unreleased — proposed v1.0.0 (owner acceptance pending)

- Added local project, dataset, class, image, model, job, result and Knowledge Base management with guarded destructive actions.
- Added YOLO11 base-weight registry, advanced training/preflight, evaluation analytics, interactive Dataset Explorer, Quick Test, saved Results and portable model packages.
- Added the optional Construction PPE academic demo using the existing 50-epoch trained checkpoint and real 800/100/100 dataset; no data or weights are published in Git.
- Added Windows CUDA/CPU and Pop!_OS CPU installation, transfer and update instructions.
- Stabilized dataset ZIP extraction checks, saved-result filtering, unavailable historical ZIP messaging, mobile navigation and the IoU tooltip in final QA.
- Verified 45 TypeScript tests, 16 Python tests, TypeScript, ESLint, production build, seven migrations on an isolated fresh DB, and real Windows CPU/CUDA inference on two held-out images.

**Release gate:** Actual Pop!_OS CPU operation, full owner browser acceptance and GitHub Desktop publication review remain open. The package manifest stays at `0.1.0` until the owner approves v1.0.0.
