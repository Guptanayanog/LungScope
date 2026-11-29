import React from 'react';
import { Link } from 'react-router-dom';
import { HelpCircle, FileImage, ShieldAlert } from 'lucide-react';
import { MedicalDisclaimerBanner } from '../../components/CommonUI';

export default function HelpSupportPage() {
  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-primary">Help &amp; Support</h1>
        <p className="text-sm text-muted mt-0.5">Guidance on uploading chest X-rays and interpreting results.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="card-medical p-6 space-y-3">
          <FileImage className="w-6 h-6 text-secondary" />
          <h2 className="text-base font-bold text-ink">Image Upload Guidelines</h2>
          <ul className="text-sm text-muted space-y-2">
            <li>• Supported formats: JPG, JPEG, PNG, and DICOM (.dcm).</li>
            <li>• Minimum dimensions: 128×128 pixels (224×224 or higher recommended).</li>
            <li>• Frontal PA or AP chest radiographs are expected by DenseNet121.</li>
            <li>• Non-grayscale photographs or corrupted files will be flagged or rejected.</li>
          </ul>
        </div>
        <div className="card-medical p-6 space-y-3">
          <HelpCircle className="w-6 h-6 text-secondary" />
          <h2 className="text-base font-bold text-ink">Understanding Scores &amp; Heatmaps</h2>
          <ul className="text-sm text-muted space-y-2">
            <li>• Model scores range from 0.00 to 1.00 and are not confirmed diagnoses.</li>
            <li>• Grad-CAM overlays highlight image regions that influenced the model score.</li>
            <li>• An unflagged finding never guarantees absence of disease.</li>
            <li>• Always consult a qualified physician for medical interpretation.</li>
          </ul>
        </div>
      </div>

      <div className="card-medical p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-secondary shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-bold text-ink">Need Technical or Research Support?</p>
            <p className="text-xs text-muted mt-0.5">Contact our platform team for integration or verification inquiries.</p>
          </div>
        </div>
        <Link to="/contact" className="btn-primary shrink-0">
          Contact Support
        </Link>
      </div>

      <MedicalDisclaimerBanner />
    </div>
  );
}
