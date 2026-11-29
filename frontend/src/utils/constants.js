export const SUPPORTED_FINDINGS = [
  { name: 'Atelectasis', category: 'Parenchymal' },
  { name: 'Cardiomegaly', category: 'Cardiac' },
  { name: 'Consolidation', category: 'Parenchymal' },
  { name: 'Edema', category: 'Vascular / Interstitial' },
  { name: 'Pleural Effusion', category: 'Pleural' },
  { name: 'Pneumonia-related findings', category: 'Infectious Pattern' },
  { name: 'Pneumothorax', category: 'Pleural' },
  { name: 'Lung Opacity', category: 'Parenchymal' },
  { name: 'Infiltration', category: 'Parenchymal' },
  { name: 'Mass', category: 'Lesion' },
  { name: 'Nodule', category: 'Lesion' },
  { name: 'Fibrosis', category: 'Interstitial' },
  { name: 'Pleural Thickening', category: 'Pleural' },
  { name: 'Hernia', category: 'Diaphragmatic' },
];

export const MEDICAL_DISCLAIMER_TEXT =
  'This AI-assisted analysis is intended for research and decision support. It does not establish a medical diagnosis and must not replace interpretation by a qualified healthcare professional.';

export const STATUS_BADGES = {
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  analyzing: 'bg-blue-50 text-blue-700 border-blue-200',
  uploaded: 'bg-slate-100 text-slate-700 border-slate-200',
  failed: 'bg-rose-50 text-rose-700 border-rose-200',
  model_not_configured: 'bg-amber-50 text-amber-800 border-amber-200',
};

export const STATUS_LABELS = {
  completed: 'Completed',
  analyzing: 'Analyzing',
  uploaded: 'Uploaded',
  failed: 'Failed',
  model_not_configured: 'Model Not Configured',
};
