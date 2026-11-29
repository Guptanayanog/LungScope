"""Canonical radiographic finding definitions and dataset mappings."""

from typing import Dict, List

SUPPORTED_FINDINGS: List[str] = [
    "Atelectasis",
    "Cardiomegaly",
    "Consolidation",
    "Edema",
    "Pleural Effusion",
    "Pneumonia-related findings",
    "Pneumothorax",
    "Lung Opacity",
    "Infiltration",
    "Mass",
    "Nodule",
    "Fibrosis",
    "Pleural Thickening",
    "Hernia",
]

# Mapping from standard NIH ChestX-ray14 / CheXpert CSV column names to canonical labels
DATASET_LABEL_ALIASES: Dict[str, str] = {
    "Atelectasis": "Atelectasis",
    "Cardiomegaly": "Cardiomegaly",
    "Consolidation": "Consolidation",
    "Edema": "Edema",
    "Effusion": "Pleural Effusion",
    "Pleural Effusion": "Pleural Effusion",
    "Pneumonia": "Pneumonia-related findings",
    "Pneumonia-related findings": "Pneumonia-related findings",
    "Pneumothorax": "Pneumothorax",
    "Lung Opacity": "Lung Opacity",
    "Infiltration": "Infiltration",
    "Mass": "Mass",
    "Nodule": "Nodule",
    "Fibrosis": "Fibrosis",
    "Pleural_Thickening": "Pleural Thickening",
    "Pleural Thickening": "Pleural Thickening",
    "Hernia": "Hernia",
}

FINDING_DESCRIPTIONS: Dict[str, str] = {
    "Atelectasis": "Partial or complete collapse of lung tissue or alveoli.",
    "Cardiomegaly": "Enlarged cardiac silhouette visible on chest radiograph.",
    "Consolidation": "Alveolar airspaces filled with fluid, pus, blood, or cells.",
    "Edema": "Excess fluid accumulation in the lung interstitium or alveoli.",
    "Pleural Effusion": "Fluid accumulation within the pleural space surrounding the lungs.",
    "Pneumonia-related findings": "Radiographic opacities or patterns potentially associated with pulmonary infection.",
    "Pneumothorax": "Presence of air in the pleural cavity causing potential lung collapse.",
    "Lung Opacity": "Non-specific area of increased attenuation in the lung fields.",
    "Infiltration": "Diffuse or patchy substance within lung parenchyma.",
    "Mass": "Pulmonary lesion larger than 3 cm in diameter.",
    "Nodule": "Focal rounded pulmonary opacity up to 3 cm in diameter.",
    "Fibrosis": "Scarring or interstitial thickening of lung parenchyma.",
    "Pleural Thickening": "Fibrous thickening of the visceral or parietal pleura.",
    "Hernia": "Protrusion of abdominal contents through the diaphragm (e.g., hiatal hernia).",
}

MEDICAL_DISCLAIMER = (
    "This AI-assisted analysis is intended for research and decision support. "
    "It does not establish a medical diagnosis and must not replace interpretation "
    "by a qualified healthcare professional."
)

MODEL_LIMITATIONS = [
    "AI model scores are uncalibrated raw sigmoid outputs unless explicit post-hoc calibration is verified on the target clinical cohort.",
    "A low or unflagged model score does not rule out disease or radiographic abnormality.",
    "Model performance may degrade on portable, rotated, pediatric, lateral, or low-quality radiographs.",
    "External validation across diverse clinical sites is required before any clinical deployment.",
]
