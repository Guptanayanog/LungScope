# LungScope AI — Model, Dataset & Evaluation Guide

## Architecture
- **Backbone**: `torchvision.models.densenet121` with a 14-output multi-label linear head (`BCEWithLogitsLoss`, `sigmoid` inference activation).
- **Explainability**: Grad-CAM hooks attached to `model.features.norm5` (final convolutional feature map of DenseNet121).
- **Input Preprocessing**: RGB conversion, resize to `224×224`, normalization with configurable mean `[0.485, 0.456, 0.406]` and std `[0.229, 0.224, 0.225]`.
- **DICOM Pipeline**: Handled via `pydicom`, applying `RescaleSlope` / `RescaleIntercept`, `apply_voi_lut`, and `MONOCHROME1` polarity inversion. Non-PII tags (`Modality`, `ViewPosition`, `BodyPartExamined`) are checked for non-frontal or non-chest quality warnings.

## Supported 14 Findings
`Atelectasis`, `Cardiomegaly`, `Consolidation`, `Edema`, `Pleural Effusion`, `Pneumonia-related findings`, `Pneumothorax`, `Lung Opacity`, `Infiltration`, `Mass`, `Nodule`, `Fibrosis`, `Pleural Thickening`, `Hernia`.

## Missing Model Behavior
- **No fabricated predictions**: If `MODEL_WEIGHTS_PATH` is absent and `ALLOW_DEMO_MODE=false` (default), `/health` reports `MODEL_NOT_CONFIGURED` and `/predict` returns HTTP `503`.
- **Explicit Demo Mode**: Only if `ALLOW_DEMO_MODE=true` is explicitly set in `ai-service/.env`, the service loads an uncalibrated demonstration architecture and stamps every response & PDF report with `is_demo: true`.

## Training on NIH ChestX-ray14 or CheXpert
1. Obtain NIH ChestX-ray14 or CheXpert under their respective dataset licenses.
2. Run training using patient-level leak-free splitting (`GroupShuffleSplit` on `Patient ID` in `ai-service/training/dataset.py`):
```bash
cd ai-service
python training/train.py \
  --data-dir /path/to/images \
  --csv /path/to/Data_Entry_2017.csv \
  --output weights/densenet121_chestxray.pth \
  --dataset-info "NIH ChestX-ray14 (patient-level split)" \
  --epochs 15
```
3. Evaluation metrics (`ai-service/training/evaluate.py`): per-class & macro AUROC, Sensitivity, Specificity, Precision, Recall, Brier Score, and Expected Calibration Error (ECE).
4. Validate on an external held-out cohort before clinical research use.
