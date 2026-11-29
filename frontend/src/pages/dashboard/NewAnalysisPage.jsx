import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  UploadCloud,
  FileImage,
  X,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
  Cpu,
  CheckCircle2,
} from 'lucide-react';
import api, { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';
import { MedicalDisclaimerBanner } from '../../components/CommonUI';

const MAX_BYTES = 25 * 1024 * 1024;
const ALLOWED_EXTS = ['.jpg', '.jpeg', '.png', '.dcm'];

export default function NewAnalysisPage() {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const fileInputRef = useRef(null);
  const abortRef = useRef(null);

  const [dragActive, setDragActive] = useState(false);
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [isDicom, setIsDicom] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);
  const [clinicalNotes, setClinicalNotes] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [stage, setStage] = useState('idle'); // idle | uploading | analyzing | error
  const [errorMsg, setErrorMsg] = useState('');
  const [errorCode, setErrorCode] = useState('');
  const [uploadedScanId, setUploadedScanId] = useState(null);

  const validateClientFile = (candidate) => {
    if (!candidate) return 'No file selected.';
    const lower = candidate.name.toLowerCase();
    const hasAllowedExt = ALLOWED_EXTS.some((ext) => lower.endsWith(ext));
    if (!hasAllowedExt) {
      return 'Unsupported file format. Please upload JPG, JPEG, PNG, or DICOM (.dcm).';
    }
    if (candidate.size === 0) return 'The selected file is empty.';
    if (candidate.size > MAX_BYTES) {
      return 'File size exceeds the 25 MB maximum limit.';
    }
    return null;
  };

  const handleSelectFile = (candidate) => {
    setErrorMsg('');
    setErrorCode('');
    const err = validateClientFile(candidate);
    if (err) {
      setErrorMsg(err);
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const dicom = candidate.name.toLowerCase().endsWith('.dcm');
    setIsDicom(dicom);
    setFile(candidate);
    setUploadedScanId(null);
    setUploadProgress(0);
    setStage('idle');
    setPreviewUrl(dicom ? '' : URL.createObjectURL(candidate));
  };

  const handleRemoveFile = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl('');
    setIsDicom(false);
    setUploadProgress(0);
    setStage('idle');
    setErrorMsg('');
    setErrorCode('');
    setUploadedScanId(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleCancelUpload = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
      setStage('idle');
      setUploadProgress(0);
      addToast('Upload cancelled.', 'info');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setErrorCode('');

    if (!file) {
      setErrorMsg('Please select a chest X-ray image or DICOM file.');
      return;
    }
    if (!consentChecked) {
      setErrorMsg('Please confirm permission to upload this medical image.');
      return;
    }

    let scanId = uploadedScanId;

    try {
      if (!scanId) {
        setStage('uploading');
        setUploadProgress(0);
        const formData = new FormData();
        formData.append('image', file);
        formData.append('patientUploadConsent', 'true');
        if (clinicalNotes.trim()) formData.append('clinicalNotes', clinicalNotes.trim());

        const controller = new AbortController();
        abortRef.current = controller;

        const uploadRes = await api.post('/scans/upload', formData, {
          signal: controller.signal,
          onUploadProgress: (evt) => {
            if (evt.total) {
              setUploadProgress(Math.round((evt.loaded * 100) / evt.total));
            }
          },
        });
        abortRef.current = null;
        scanId = uploadRes.data.data.scan._id;
        setUploadedScanId(scanId);
      }

      setStage('analyzing');
      await api.post(`/scans/${scanId}/analyze`);
      addToast('AI analysis completed successfully.', 'success');
      navigate(`/dashboard/scans/${scanId}`);
    } catch (err) {
      abortRef.current = null;
      if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') {
        return;
      }
      const code = err?.response?.data?.error?.code || '';
      const msg = getApiErrorMessage(err, 'Analysis failed.');
      setStage('error');
      setErrorCode(code);
      setErrorMsg(msg);
      addToast(msg, 'error');
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-primary">New Chest X-ray Analysis</h1>
        <p className="text-sm text-muted mt-1">
          Upload a frontal chest radiograph (JPG, JPEG, PNG, or DICOM .dcm) for AI-assisted inspection.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            if (e.dataTransfer.files?.[0]) handleSelectFile(e.dataTransfer.files[0]);
          }}
          className={`card-medical p-8 border-2 border-dashed transition ${
            dragActive ? 'border-secondary bg-blue-50/40' : 'border-slate-300'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.dcm,image/jpeg,image/png,application/dicom"
            className="hidden"
            onChange={(e) => e.target.files?.[0] && handleSelectFile(e.target.files[0])}
            data-testid="xray-file-input"
          />

          {!file ? (
            <div className="text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-blue-50 text-secondary flex items-center justify-center mx-auto">
                <UploadCloud className="w-7 h-7" />
              </div>
              <div>
                <p className="text-base font-semibold text-ink">
                  Drag and drop your chest X-ray here
                </p>
                <p className="text-xs text-muted mt-1">
                  Supported formats: JPG, JPEG, PNG, DICOM (.dcm) • Max size: 25 MB
                </p>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="btn-secondary"
              >
                Browse Files
              </button>
            </div>
          ) : (
            <div className="flex flex-col md:flex-row gap-6 items-center">
              <div className="w-48 h-48 rounded-2xl bg-slate-900 overflow-hidden flex items-center justify-center shrink-0 border border-slate-200">
                {isDicom ? (
                  <div className="text-center p-4 text-slate-200">
                    <FileImage className="w-10 h-10 mx-auto text-accent mb-2" />
                    <span className="text-xs font-semibold block">DICOM Radiograph</span>
                    <span className="text-[11px] text-slate-400">Decoded server-side via pydicom</span>
                  </div>
                ) : (
                  <img src={previewUrl} alt="Chest X-ray preview" className="w-full h-full object-contain" />
                )}
              </div>

              <div className="flex-1 w-full space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-ink text-sm break-all">{file.name}</p>
                    <p className="text-xs text-muted mt-0.5">
                      {(file.size / (1024 * 1024)).toFixed(2)} MB • {isDicom ? 'DICOM' : file.type || 'Image'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={stage === 'uploading' || stage === 'analyzing'}
                      className="btn-secondary px-3 py-1.5 text-xs"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Replace
                    </button>
                    <button
                      type="button"
                      onClick={handleRemoveFile}
                      disabled={stage === 'uploading' || stage === 'analyzing'}
                      className="btn-secondary px-3 py-1.5 text-xs text-rose-600"
                    >
                      <X className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  </div>
                </div>

                {stage === 'uploading' && (
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs font-medium text-ink">
                      <span>Uploading securely...</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full bg-secondary transition-all"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleCancelUpload}
                      className="text-xs text-rose-600 font-semibold hover:underline"
                    >
                      Cancel Upload
                    </button>
                  </div>
                )}

                {stage === 'analyzing' && (
                  <div className="rounded-xl bg-blue-50 border border-blue-200 p-3 flex items-center gap-3 text-sm text-blue-900">
                    <Cpu className="w-5 h-5 animate-pulse text-secondary shrink-0" />
                    <span>Running PyTorch DenseNet121 inference &amp; Grad-CAM explainability...</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Clinical notes & Privacy / Consent */}
        <div className="card-medical p-6 space-y-5">
          <div>
            <label htmlFor="clinicalNotes" className="block text-sm font-medium text-ink mb-1.5">
              Optional Context Notes (non-diagnostic, e.g. PA view / symptom duration)
            </label>
            <textarea
              id="clinicalNotes"
              rows={2}
              maxLength={1000}
              value={clinicalNotes}
              onChange={(e) => setClinicalNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-secondary focus:outline-none"
              placeholder="Optional study notes..."
            />
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-secondary shrink-0 mt-0.5" />
            <div className="text-xs text-muted leading-relaxed">
              <p className="font-semibold text-ink">Image Privacy Notice</p>
              <p className="mt-0.5">
                Uploaded radiographs are stored in private non-public storage accessible only to your account,
                authorized assigned clinicians, and system administrators. Avoid uploading unnecessary personal
                identifiers in raster filenames.
              </p>
            </div>
          </div>

          <label className="flex items-start gap-2.5 cursor-pointer text-sm">
            <input
              type="checkbox"
              checked={consentChecked}
              onChange={(e) => setConsentChecked(e.target.checked)}
              className="mt-1 rounded border-slate-300 text-secondary"
            />
            <span className="text-ink">
              I confirm that I have permission to upload this medical image and understand this tool provides
              AI decision-support only, not a confirmed diagnosis.
            </span>
          </label>
        </div>

        {errorMsg && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 space-y-2">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-bold text-amber-950">
                  {errorCode === 'MODEL_NOT_CONFIGURED'
                    ? 'AI Model Not Configured (No Fabricated Predictions Returned)'
                    : 'Analysis Could Not Complete'}
                </p>
                <p className="text-amber-900 mt-1">{errorMsg}</p>
              </div>
            </div>
            {uploadedScanId && (
              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => navigate(`/dashboard/scans/${uploadedScanId}`)}
                  className="btn-secondary text-xs"
                >
                  View Saved Scan Record
                </button>
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-end gap-3">
          <button
            type="submit"
            disabled={!file || !consentChecked || stage === 'uploading' || stage === 'analyzing'}
            className="btn-primary px-6 py-3"
          >
            <CheckCircle2 className="w-4 h-4" />
            {stage === 'uploading'
              ? 'Uploading...'
              : stage === 'analyzing'
              ? 'Analyzing...'
              : 'Upload & Run AI Analysis'}
          </button>
        </div>
      </form>

      <MedicalDisclaimerBanner compact />
    </div>
  );
}
