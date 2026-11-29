import React from 'react';
import { Cpu, ShieldCheck, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { MedicalDisclaimerBanner } from '../../components/CommonUI';

export default function AboutPage() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-12">
      <div className="space-y-4">
        <span className="inline-flex rounded-full bg-blue-50 text-secondary px-3 py-1 text-xs font-semibold">
          About LungScope AI
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-primary">
          Transparent AI Decision Support for Chest Radiography
        </h1>
        <p className="text-base text-muted leading-relaxed">
          LungScope AI is a medical imaging research and decision-support platform designed to help users,
          researchers, and verified clinicians inspect chest X-rays alongside deep learning predictions and
          Grad-CAM visual explanations.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="card-medical p-6 space-y-3">
          <ShieldCheck className="w-6 h-6 text-secondary" />
          <h2 className="text-xl font-bold text-ink">Our Mission</h2>
          <p className="text-sm text-muted leading-relaxed">
            Provide a rigorous, safety-first reference architecture for chest radiograph AI that pairs
            explainability, role-separated clinical review, and clear communication of uncertainty rather than
            black-box claims.
          </p>
        </div>
        <div className="card-medical p-6 space-y-3">
          <Cpu className="w-6 h-6 text-secondary" />
          <h2 className="text-xl font-bold text-ink">AI Methodology</h2>
          <p className="text-sm text-muted leading-relaxed">
            Built around a multi-label DenseNet121 backbone trained on public research benchmarks such as NIH
            ChestX-ray14 or CheXpert using patient-level dataset splits to prevent leakage, evaluated with AUROC,
            sensitivity, specificity, and calibration metrics.
          </p>
        </div>
      </div>

      <div className="card-medical p-8 space-y-4">
        <h2 className="text-xl font-bold text-ink flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-amber-600" />
          Medical Limitations &amp; Responsible AI
        </h2>
        <ul className="space-y-3 text-sm text-muted">
          {[
            'Model scores are raw sigmoid outputs and are not calibrated probabilities unless validated on the target population.',
            'ImageNet weights alone are never assumed to diagnose thoracic pathology; trained chest X-ray weights are explicitly required.',
            'An unflagged finding or normal model score never rules out disease.',
            'Grad-CAM heatmaps are explanatory approximations of model attention, not clinically verified lesion segmentations.',
            'Authorized physician reviews remain strictly separated from AI outputs and require administrator credential verification.',
          ].map((point) => (
            <li key={point} className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-secondary shrink-0 mt-0.5" />
              <span>{point}</span>
            </li>
          ))}
        </ul>
      </div>

      <MedicalDisclaimerBanner />
    </div>
  );
}
